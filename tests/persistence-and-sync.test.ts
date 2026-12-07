import { describe, expect, it, vi } from 'vitest';
import { InventoryManager } from '../src/inventory';
import { NotebookManager } from '../src/notebook';

/** Helper per creare una sessione di gioco popolata e restituire gli snapshot salvati. */
function buildPopulatedSessionSnapshots() {
  const inventory = new InventoryManager();
  const notebook = new NotebookManager(inventory);

  // Indizio 1: raccolto, esaminato, presentato a vane, valutato pista_valida
  inventory.collectItem('pv_01_registro_strappato');
  inventory.examineItem('pv_01_registro_strappato');
  inventory.presentItem('pv_01_registro_strappato', 'vane');
  notebook.recordInterrogationReaction(
    'pv_01_registro_strappato',
    'vane',
    'Vane si irrigidisce e nega ogni addebito.'
  );
  notebook.setEvaluation('pv_01_registro_strappato', 'pista_valida');
  notebook.setPersonalNote(
    'pv_01_registro_strappato',
    'Incrociare con il turno di guardia.'
  );
  notebook.markAsRead('pv_01_registro_strappato');

  // Indizio 2: raccolto, esaminato, marcato smentito
  inventory.collectItem('dp_01_bussola_rotta');
  inventory.examineItem('dp_01_bussola_rotta');
  notebook.setEvaluation('dp_01_bussola_rotta', 'smentito');

  // Indizio 3: solo raccolto (da_esaminare)
  inventory.collectItem('pv_03_tavola_doppio_fondo');

  // Oggetto di utilità: presente in inventario, assente dal taccuino
  inventory.collectItem('ut_01_torcia_uv');

  // Collegamento deduttivo tra indizio 1 e indizio 3
  const linkRes = notebook.addDeductionLink(
    'pv_01_registro_strappato',
    'pv_03_tavola_doppio_fondo',
    'conferma',
    'Attracco notturno compatibile con le casse di Tazio.'
  );
  expect(linkRes.ok).toBe(true);

  return {
    inventoryJson: inventory.toJSON(),
    notebookJson: notebook.toJSON(),
    inventorySnapshot: inventory.serialize(),
    notebookSnapshot: notebook.serialize(),
  };
}

describe('Save/Load, riallineamento indipendente dall’ordine, reset() e dispose()', () => {
  it('ripristina integralmente lo stato con caricamento standard (inventory -> notebook)', () => {
    const saved = buildPopulatedSessionSnapshots();

    const restoredInventory = new InventoryManager();
    const restoredNotebook = new NotebookManager(restoredInventory);

    // Ordine 1: prima inventario, poi taccuino
    restoredInventory.fromJSON(saved.inventoryJson);
    restoredNotebook.fromJSON(saved.notebookJson);

    expect(restoredInventory.getCollectedItems()).toHaveLength(4);
    expect(restoredNotebook.getAllEntries()).toHaveLength(3);
    expect(restoredNotebook.getAllLinks()).toHaveLength(1);

    const entry1 = restoredNotebook.getEntry('pv_01_registro_strappato');
    expect(entry1?.stato_indizio).toBe('presentato');
    expect(entry1?.sospettato_collegato).toBe('vane');
    expect(entry1?.valutazione_krow).toBe('pista_valida');
    expect(entry1?.nota_personale).toBe('Incrociare con il turno di guardia.');
    expect(entry1?.letto).toBe(true);
    expect(entry1?.reazioni_interrogatorio.vane?.reazione).toBe(
      'Vane si irrigidisce e nega ogni addebito.'
    );

    const entry2 = restoredNotebook.getEntry('dp_01_bussola_rotta');
    expect(entry2?.valutazione_krow).toBe('smentito');

    const entry3 = restoredNotebook.getEntry('pv_03_tavola_doppio_fondo');
    expect(entry3?.stato_indizio).toBe('da_esaminare');
    expect(entry3?.sospettato_collegato).toBeNull();
  });

  it('ripristina integralmente lo stato anche con caricamento inverso (notebook -> inventory)', () => {
    const saved = buildPopulatedSessionSnapshots();

    const restoredInventory = new InventoryManager();
    const restoredNotebook = new NotebookManager(restoredInventory);

    // Ordine 2 (inverso): prima taccuino mentre l'inventario è ancora vuoto, poi inventario
    restoredNotebook.deserialize(saved.notebookSnapshot);
    expect(restoredNotebook.getAllEntries()).toHaveLength(0);

    restoredInventory.deserialize(saved.inventorySnapshot);

    // Dopo inventory:synced ('loaded'), pendingLoadedSnapshot ripristina tutto
    expect(restoredNotebook.getAllEntries()).toHaveLength(3);
    expect(restoredNotebook.getAllLinks()).toHaveLength(1);

    const entry1 = restoredNotebook.getEntry('pv_01_registro_strappato');
    expect(entry1?.stato_indizio).toBe('presentato');
    expect(entry1?.valutazione_krow).toBe('pista_valida');
    expect(entry1?.nota_personale).toBe('Incrociare con il turno di guardia.');
    expect(entry1?.letto).toBe(true);
    expect(entry1?.reazioni_interrogatorio.vane?.reazione).toBe(
      'Vane si irrigidisce e nega ogni addebito.'
    );

    expect(restoredNotebook.getEntry('dp_01_bussola_rotta')?.valutazione_krow).toBe(
      'smentito'
    );
    expect(restoredNotebook.getAllLinks()[0]?.tipo).toBe('conferma');
  });

  it('pota voci e collegamenti orfani se lo snapshot inventario riporta un indizio a nascosto', () => {
    const saved = buildPopulatedSessionSnapshots();

    // Simuliamo uno snapshot inventario in cui pv_03 è tornato nascosto
    const modifiedInvSnapshot = {
      ...saved.inventorySnapshot,
      items: {
        ...saved.inventorySnapshot.items,
        pv_03_tavola_doppio_fondo: {
          stato: 'nascosto' as const,
          esaminato: false,
          presentato_a: [],
          ordine_raccolta: null,
        },
      },
    };

    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);

    inventory.deserialize(modifiedInvSnapshot);
    notebook.deserialize(saved.notebookSnapshot);

    // pv_03 rimosso dalle voci e il link pv_01 <-> pv_03 potato automaticamente
    expect(notebook.getEntry('pv_03_tavola_doppio_fondo')).toBeUndefined();
    expect(notebook.getAllEntries()).toHaveLength(2);
    expect(notebook.getAllLinks()).toHaveLength(0);
  });

  it('azzera completamente inventario e taccuino su inventory.reset()', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);

    const onSynced = vi.fn();
    notebook.on('notebook:synced', onSynced);

    inventory.collectItem('pv_01_registro_strappato');
    inventory.collectItem('pv_03_tavola_doppio_fondo');
    notebook.addDeductionLink(
      'pv_01_registro_strappato',
      'pv_03_tavola_doppio_fondo',
      'correlato'
    );

    expect(notebook.getAllEntries()).toHaveLength(2);
    expect(notebook.getAllLinks()).toHaveLength(1);

    inventory.reset();

    expect(inventory.getCollectedItems()).toHaveLength(0);
    expect(inventory.getStats().per_stato.nascosto).toBe(28);
    expect(notebook.getAllEntries()).toHaveLength(0);
    expect(notebook.getAllLinks()).toHaveLength(0);
    expect(onSynced).toHaveBeenCalledWith({ reason: 'reset' });
  });

  it('scollega i listener su dispose() impedendo ulteriori aggiornamenti dal manager inventario', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);

    const onAdded = vi.fn();
    notebook.on('notebook:entryAdded', onAdded);

    inventory.collectItem('pv_01_registro_strappato');
    expect(notebook.getAllEntries()).toHaveLength(1);
    expect(onAdded).toHaveBeenCalledTimes(1);

    notebook.dispose();

    // Dopo dispose(), le nuove azioni sull'inventario non devono più toccare il taccuino
    inventory.collectItem('pv_02_fiala_veleno');
    inventory.examineItem('pv_01_registro_strappato');

    expect(notebook.getAllEntries()).toHaveLength(1);
    expect(notebook.getEntry('pv_02_fiala_veleno')).toBeUndefined();
    expect(notebook.getEntry('pv_01_registro_strappato')?.esaminato).toBe(
      false
    );
    expect(onAdded).toHaveBeenCalledTimes(1);
  });

  it('rifiuta JSON corrotti o malformati in InventoryManager.fromJSON senza alterare lo stato corrente', () => {
    const inventory = new InventoryManager();
    inventory.collectItem('pv_01_registro_strappato');
    inventory.examineItem('pv_01_registro_strappato');

    // Sintassi JSON non valida
    expect(() => inventory.fromJSON('{ json troncato')).toThrow(SyntaxError);

    // Versione non supportata
    expect(() =>
      inventory.fromJSON(JSON.stringify({ version: 2, nextOrderCounter: 1, items: {} }))
    ).toThrow(/versione di salvataggio non supportata/i);

    // Campo items null o array
    expect(() =>
      inventory.fromJSON(JSON.stringify({ version: 1, nextOrderCounter: 1, items: null }))
    ).toThrow(/non valido/i);
    expect(() =>
      inventory.fromJSON(JSON.stringify({ version: 1, nextOrderCounter: 1, items: [] }))
    ).toThrow(/non valido/i);

    // Stato oggetto corrotto: deve fallire in modo atomico preservando pv_01
    expect(() =>
      inventory.fromJSON(
        JSON.stringify({
          version: 1,
          nextOrderCounter: 3,
          items: {
            pv_01_registro_strappato: {
              stato: 'nascosto',
              esaminato: false,
              presentato_a: [],
              ordine_raccolta: null,
            },
            pv_02_fiala_veleno: {
              stato: 'stato_inesistente',
              esaminato: false,
              presentato_a: [],
              ordine_raccolta: 1,
            },
          },
        })
      )
    ).toThrow(/Stato non valido/i);

    // Lo stato in memoria prima dell'errore deve essere rimasto intatto
    expect(inventory.getItem('pv_01_registro_strappato')?.stato).toBe('esaminato');
    expect(inventory.getCollectedItems()).toHaveLength(1);
  });

  it('rifiuta JSON corrotti o malformati in NotebookManager.fromJSON senza alterare lo stato corrente', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);

    inventory.collectItem('pv_01_registro_strappato');
    notebook.setEvaluation('pv_01_registro_strappato', 'pista_valida');

    // Sintassi JSON non valida
    expect(() => notebook.fromJSON('non è un json')).toThrow(SyntaxError);

    // Versione non supportata
    expect(() =>
      notebook.fromJSON(JSON.stringify({ version: 99, entries: {}, links: [] }))
    ).toThrow(/versione di salvataggio non supportata/i);

    // Struttura entries/links malformata
    expect(() =>
      notebook.fromJSON(JSON.stringify({ version: 1, entries: null, links: [] }))
    ).toThrow(/non valido/i);
    expect(() =>
      notebook.fromJSON(JSON.stringify({ version: 1, entries: [], links: [] }))
    ).toThrow(/non valido/i);
    expect(() =>
      notebook.fromJSON(JSON.stringify({ version: 1, entries: {}, links: 'bad' }))
    ).toThrow(/non valido/i);

    // Valutazione Krow non valida
    expect(() =>
      notebook.fromJSON(
        JSON.stringify({
          version: 1,
          entries: {
            pv_01_registro_strappato: {
              valutazione_krow: 'colpevole_certo',
              reazioni_interrogatorio: {},
              nota_personale: '',
              letto: false,
            },
          },
          links: [],
        })
      )
    ).toThrow(/Valutazione Krow non valida/i);

    // Stato precedente preservato
    expect(
      notebook.getEntry('pv_01_registro_strappato')?.valutazione_krow
    ).toBe('pista_valida');
  });

  it('sanifica sospettati fuori cast e link duplicati/auto-referenziali in un salvataggio alterato', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);

    inventory.fromJSON(
      JSON.stringify({
        version: 1,
        nextOrderCounter: 3,
        items: {
          pv_01_registro_strappato: {
            stato: 'presentato',
            esaminato: true,
            presentato_a: ['vane', 'elena_valli', 'krow', 'vane'],
            ordine_raccolta: 1,
          },
          pv_03_tavola_doppio_fondo: {
            stato: 'raccolto',
            esaminato: false,
            presentato_a: [],
            ordine_raccolta: 2,
          },
        },
      })
    );

    notebook.fromJSON(
      JSON.stringify({
        version: 1,
        entries: {
          pv_01_registro_strappato: {
            valutazione_krow: 'pista_valida',
            reazioni_interrogatorio: {
              vane: {
                suspectId: 'vane',
                reazione: 'Nega tutto.',
                numero_presentazioni: 2,
              },
              elena_valli: {
                suspectId: 'elena_valli',
                reazione: 'Vecchio segnaposto da scartare.',
                numero_presentazioni: 1,
              },
            },
            nota_personale: 'OK',
            letto: true,
          },
        },
        links: [
          {
            id: 'link_1',
            fromItemId: 'pv_01_registro_strappato',
            toItemId: 'pv_01_registro_strappato', // self-link da scartare
            tipo: 'conferma',
            nota: '',
          },
          {
            id: 'link_2',
            fromItemId: 'pv_01_registro_strappato',
            toItemId: 'pv_03_tavola_doppio_fondo',
            tipo: 'conferma',
            nota: 'Valido',
          },
          {
            id: 'link_3',
            fromItemId: 'pv_03_tavola_doppio_fondo',
            toItemId: 'pv_01_registro_strappato', // duplicato simmetrico da scartare
            tipo: 'conferma',
            nota: 'Duplicato',
          },
        ],
      })
    );

    expect(inventory.getItem('pv_01_registro_strappato')?.presentato_a).toEqual([
      'vane',
    ]);
    const entry = notebook.getEntry('pv_01_registro_strappato');
    expect(Object.keys(entry?.reazioni_interrogatorio ?? {})).toEqual(['vane']);
    expect(notebook.getAllLinks()).toHaveLength(1);
    expect(notebook.getAllLinks()[0]?.id).toBe('link_2');
  });
});
