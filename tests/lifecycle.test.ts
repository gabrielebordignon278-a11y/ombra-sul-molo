import { describe, expect, it, vi } from 'vitest';
import { InventoryManager } from '../src/inventory';
import { NotebookManager } from '../src/notebook';

describe('Ciclo di vita degli oggetti, anti-spoiler e gestione utilità', () => {
  it('mantiene il regime anti-spoiler alla raccolta e sblocca i dettagli solo all’esame', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);

    const onAdded = vi.fn();
    const onUpdated = vi.fn();
    notebook.on('notebook:entryAdded', onAdded);
    notebook.on('notebook:entryUpdated', onUpdated);

    // 1. Raccolta di una prova_vera
    const collectRes = inventory.collectItem('pv_01_registro_strappato');
    expect(collectRes.ok).toBe(true);
    if (collectRes.ok) {
      expect(collectRes.changed).toBe(true);
      expect(collectRes.item.stato).toBe('raccolto');
      expect(collectRes.item.esaminato).toBe(false);
    }

    // Vista giocatore: nessun leak di categoria (prova_vera vs depistaggio)
    const playerViewBefore = inventory.getPlayerView('pv_01_registro_strappato');
    expect(playerViewBefore).toBeDefined();
    expect(playerViewBefore?.tipo_visibile).toBe('indizio');
    expect('categoria' in (playerViewBefore ?? {})).toBe(false);
    expect(playerViewBefore?.sospettato_collegato_visibile).toBeNull();
    expect(playerViewBefore?.indizio_taccuino_visibile).toBeNull();
    expect(playerViewBefore?.descrizione_visibile).toBe(
      inventory.getItem('pv_01_registro_strappato')?.descrizione_breve
    );

    // Taccuino: voce creata in stato da_esaminare senza sospettato né appunto
    const entryBefore = notebook.getEntry('pv_01_registro_strappato');
    expect(entryBefore).toBeDefined();
    expect(entryBefore?.stato_indizio).toBe('da_esaminare');
    expect(entryBefore?.esaminato).toBe(false);
    expect(entryBefore?.sospettato_collegato).toBeNull();
    expect(entryBefore?.appunto_esame).toBeNull();
    expect(entryBefore?.valutazione_krow).toBe('da_valutare');
    expect(entryBefore?.letto).toBe(false);
    expect(onAdded).toHaveBeenCalledTimes(1);

    // Anche un depistaggio appare identicamente come 'indizio'
    inventory.collectItem('dp_01_bussola_rotta');
    const decoyView = inventory.getPlayerView('dp_01_bussola_rotta');
    expect(decoyView?.tipo_visibile).toBe('indizio');
    expect('categoria' in (decoyView ?? {})).toBe(false);

    // 2. Esame dell'indizio: sblocca descrizione_esame, appunto e sospettato
    const examineRes = inventory.examineItem('pv_01_registro_strappato');
    expect(examineRes.ok).toBe(true);
    if (examineRes.ok) {
      expect(examineRes.changed).toBe(true);
      expect(examineRes.item.stato).toBe('esaminato');
      expect(examineRes.item.esaminato).toBe(true);
    }

    const playerViewAfter = inventory.getPlayerView('pv_01_registro_strappato');
    expect(playerViewAfter?.tipo_visibile).toBe('indizio');
    expect(playerViewAfter?.sospettato_collegato_visibile).toBe('vane');
    expect(playerViewAfter?.indizio_taccuino_visibile).toBeTruthy();
    expect(playerViewAfter?.descrizione_visibile).toBe(
      inventory.getItem('pv_01_registro_strappato')?.descrizione_esame
    );

    const entryAfter = notebook.getEntry('pv_01_registro_strappato');
    expect(entryAfter?.stato_indizio).toBe('esaminato');
    expect(entryAfter?.esaminato).toBe(true);
    expect(entryAfter?.sospettato_collegato).toBe('vane');
    expect(entryAfter?.appunto_esame).toBe(
      playerViewAfter?.indizio_taccuino_visibile
    );
    expect(onUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'examined' })
    );
  });

  it('gestisce il caso limite raccolto -> presentato -> esaminato senza far regredire lo stato', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);

    const stateChanges: Array<{ from: string; to: string }> = [];
    inventory.on('item:stateChanged', ({ previousState, newState }) => {
      stateChanges.push({ from: previousState, to: newState });
    });

    // 1. Raccolta
    inventory.collectItem('pv_02_fiala_veleno');

    // 2. Presentazione diretta prima dell'esame
    const firstPresent = inventory.presentItem('pv_02_fiala_veleno', 'viviana');
    expect(firstPresent.ok).toBe(true);
    if (firstPresent.ok) {
      expect(firstPresent.item.stato).toBe('presentato');
      expect(firstPresent.item.esaminato).toBe(false);
      expect(firstPresent.item.presentato_a).toEqual(['viviana']);
    }

    // Presentazione a un secondo sospettato: lista senza duplicati
    inventory.presentItem('pv_02_fiala_veleno', 'brando');
    inventory.presentItem('pv_02_fiala_veleno', 'viviana');
    expect(inventory.getItem('pv_02_fiala_veleno')?.presentato_a).toEqual([
      'viviana',
      'brando',
    ]);
    expect(
      notebook.getEntry('pv_02_fiala_veleno')?.reazioni_interrogatorio.viviana
        ?.numero_presentazioni
    ).toBe(2);
    expect(
      notebook.getEntry('pv_02_fiala_veleno')?.reazioni_interrogatorio.brando
        ?.numero_presentazioni
    ).toBe(1);

    // 3. Esame successivo: sblocca note e sospettato MA stato resta 'presentato'
    const lateExamine = inventory.examineItem('pv_02_fiala_veleno');
    expect(lateExamine.ok).toBe(true);
    if (lateExamine.ok) {
      expect(lateExamine.changed).toBe(true);
      expect(lateExamine.item.stato).toBe('presentato');
      expect(lateExamine.item.esaminato).toBe(true);
    }

    const entry = notebook.getEntry('pv_02_fiala_veleno');
    expect(entry?.stato_indizio).toBe('presentato');
    expect(entry?.esaminato).toBe(true);
    expect(entry?.sospettato_collegato).toBe('viviana');
    expect(entry?.appunto_esame).toBeTruthy();

    // Nessuna regressione presentato -> esaminato negli eventi di stato
    expect(stateChanges).toEqual([
      { from: 'nascosto', to: 'raccolto' },
      { from: 'raccolto', to: 'presentato' },
    ]);
  });

  it('blocca operazioni illegali su oggetti nascosti o inesistenti', () => {
    const inventory = new InventoryManager();

    const hiddenExam = inventory.examineItem('pv_01_registro_strappato');
    expect(hiddenExam.ok).toBe(false);
    if (!hiddenExam.ok) {
      expect(hiddenExam.reason).toBe('ITEM_HIDDEN');
    }

    const hiddenPresent = inventory.presentItem(
      'pv_01_registro_strappato',
      'vane'
    );
    expect(hiddenPresent.ok).toBe(false);
    if (!hiddenPresent.ok) {
      expect(hiddenPresent.reason).toBe('ITEM_HIDDEN');
    }

    const missing = inventory.collectItem('id_inesistente');
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.reason).toBe('ITEM_NOT_FOUND');
    }
  });

  it('ignora completamente gli oggetti utilita nel Taccuino di Krow', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);

    const onAdded = vi.fn();
    const onUpdated = vi.fn();
    notebook.on('notebook:entryAdded', onAdded);
    notebook.on('notebook:entryUpdated', onUpdated);

    inventory.collectItem('ut_01_torcia_uv');
    inventory.examineItem('ut_01_torcia_uv');
    inventory.presentItem('ut_01_torcia_uv', 'brando');

    expect(inventory.hasItem('ut_01_torcia_uv')).toBe(true);
    expect(inventory.isExamined('ut_01_torcia_uv')).toBe(true);
    expect(inventory.getPlayerView('ut_01_torcia_uv')?.tipo_visibile).toBe(
      'utilita'
    );
    expect(inventory.getNotebookClueViews()).toHaveLength(0);

    // Il Taccuino non deve aver creato alcuna scheda né emesso eventi
    expect(notebook.getEntry('ut_01_torcia_uv')).toBeUndefined();
    expect(notebook.getAllEntries()).toHaveLength(0);
    expect(onAdded).not.toHaveBeenCalled();
    expect(onUpdated).not.toHaveBeenCalled();

    // Opzione restrittiva: impedisce la presentazione di oggetti utilità
    const strictInventory = new InventoryManager({
      allowUtilityPresentation: false,
    });
    strictInventory.collectItem('ut_02_piede_di_porco');
    const blocked = strictInventory.presentItem('ut_02_piede_di_porco', 'vane');
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.reason).toBe('UTILITY_NOT_PRESENTABLE');
    }
  });
});
