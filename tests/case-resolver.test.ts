import { describe, expect, it } from 'vitest';
import {
  CaseResolver,
  DEFAULT_CASE_TRUTH,
  type CaseTruthConfig,
} from '../src/caseResolver';
import { InventoryManager } from '../src/inventory';
import { NotebookManager } from '../src/notebook';

describe('CaseResolver — Accusa Finale e valutazione sui 4 pilastri', () => {
  it('espone solo prontezza anti-spoiler con canAttemptAccusation() senza rivelare la verità', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);
    const resolver = new CaseResolver(inventory, notebook);

    expect(resolver.canAttemptAccusation()).toEqual({
      ready: false,
      indizi_raccolti: 0,
      indizi_esaminati: 0,
      minimo_richiesto: 1,
    });

    // Raccogliere un oggetto utilità non abilita l'accusa
    inventory.collectItem('ut_01_torcia_uv');
    expect(resolver.canAttemptAccusation().ready).toBe(false);

    // Raccogliere un indizio (anche un depistaggio) rende possibile tentare l'accusa
    inventory.collectItem('dp_02_sciarpa_seta');
    expect(resolver.canAttemptAccusation()).toEqual({
      ready: true,
      indizi_raccolti: 1,
      indizi_esaminati: 0,
      minimo_richiesto: 1,
    });

    inventory.examineItem('dp_02_sciarpa_seta');
    expect(resolver.canAttemptAccusation().indizi_esaminati).toBe(1);
  });

  it('rifiuta payload non validi o anti-imbroglio e opera sempre in sola lettura', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);
    const resolver = new CaseResolver(inventory, notebook);

    inventory.collectItem('ut_01_torcia_uv');
    inventory.collectItem('pv_02_fiala_veleno');

    const invBefore = inventory.toJSON();
    const nbBefore = notebook.toJSON();

    // Nessuna prova allegata
    const noEvidence = resolver.resolveAccusation({
      accusato_principale: 'viviana',
      indizi_a_carico: [],
    });
    expect(noEvidence.ok).toBe(false);
    if (!noEvidence.ok) expect(noEvidence.reason).toBe('NO_EVIDENCE_PROVIDED');

    // Oggetto inesistente
    const missingItem = resolver.resolveAccusation({
      accusato_principale: 'viviana',
      indizi_a_carico: ['oggetto_inesistente'],
    });
    expect(missingItem.ok).toBe(false);
    if (!missingItem.ok) expect(missingItem.reason).toBe('ITEM_NOT_FOUND');

    // Oggetto ancora nascosto
    const hiddenItem = resolver.resolveAccusation({
      accusato_principale: 'viviana',
      indizi_a_carico: ['pv_01_registro_strappato'],
    });
    expect(hiddenItem.ok).toBe(false);
    if (!hiddenItem.ok) expect(hiddenItem.reason).toBe('ITEM_NOT_COLLECTED');

    // Oggetto utilità non ammissibile come prova
    const utilityItem = resolver.resolveAccusation({
      accusato_principale: 'viviana',
      indizi_a_carico: ['ut_01_torcia_uv'],
    });
    expect(utilityItem.ok).toBe(false);
    if (!utilityItem.ok) {
      expect(utilityItem.reason).toBe('UTILITY_NOT_ADMISSIBLE');
    }

    // Complice uguale al colpevole principale
    const sameAccomplice = resolver.resolveAccusation({
      accusato_principale: 'viviana',
      complici_accusati: ['viviana'],
      indizi_a_carico: ['pv_02_fiala_veleno'],
    });
    expect(sameAccomplice.ok).toBe(false);
    if (!sameAccomplice.ok) {
      expect(sameAccomplice.reason).toBe('ACCOMPLICE_SAME_AS_PRINCIPAL');
    }

    // Link deduttivo esplicito inesistente
    const missingLink = resolver.resolveAccusation({
      accusato_principale: 'viviana',
      indizi_a_carico: ['pv_02_fiala_veleno'],
      collegamenti_usati: ['link_inesistente'],
    });
    expect(missingLink.ok).toBe(false);
    if (!missingLink.ok) expect(missingLink.reason).toBe('LINK_NOT_FOUND');

    // Inventario e Taccuino devono essere rimasti completamente inalterati
    expect(inventory.toJSON()).toBe(invBefore);
    expect(notebook.toJSON()).toBe(nbBefore);
  });

  it('assegna "caso_chiuso_perfetto" con prove chiave esaminate, interrogatori, deduzioni e depistaggio smentito', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);
    const resolver = new CaseResolver(inventory, notebook);

    // Le 4 prove chiave (viviana, vane, tazio, arsenio)
    const keyClues = [
      { id: 'pv_02_fiala_veleno', suspect: 'viviana' as const },
      { id: 'pv_01_registro_strappato', suspect: 'vane' as const },
      { id: 'pv_03_tavola_doppio_fondo', suspect: 'tazio' as const },
      { id: 'pv_04_pala_terriccio', suspect: 'arsenio' as const },
    ];

    for (const { id, suspect } of keyClues) {
      inventory.collectItem(id);
      inventory.examineItem(id);
      inventory.presentItem(id, suspect);
      notebook.setEvaluation(id, 'pista_valida');
    }

    // Un depistaggio scoperto, esaminato, smentito e lasciato fuori dall'accusa
    inventory.collectItem('dp_02_sciarpa_seta');
    inventory.examineItem('dp_02_sciarpa_seta');
    notebook.setEvaluation('dp_02_sciarpa_seta', 'smentito');

    // Collegamenti deduttivi solidi tra le prove chiave
    notebook.addDeductionLink(
      'pv_02_fiala_veleno',
      'pv_01_registro_strappato',
      'conferma'
    );
    notebook.addDeductionLink(
      'pv_01_registro_strappato',
      'pv_03_tavola_doppio_fondo',
      'conferma'
    );
    notebook.addDeductionLink(
      'pv_03_tavola_doppio_fondo',
      'pv_04_pala_terriccio',
      'correlato'
    );

    const invBefore = inventory.toJSON();
    const nbBefore = notebook.toJSON();

    const res = resolver.resolveAccusation({
      accusato_principale: 'viviana',
      complici_accusati: ['vane', 'tazio', 'arsenio'],
      indizi_a_carico: keyClues.map((c) => c.id),
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const { report } = res;
    expect(report.verdetto).toBe('caso_chiuso_perfetto');
    expect(report.colpevole_corretto).toBe(true);
    expect(report.punteggio_totale).toBe(100);
    expect(report.breakdown).toEqual({
      prove: 55,
      interrogatori: 20,
      deduzioni: 15,
      rigore_investigativo: 10,
      punteggio_grezzo: 100,
      punteggio_totale: 100,
    });
    expect(report.prove_chiave_coperte).toHaveLength(4);
    expect(report.prove_chiave_mancanti).toHaveLength(0);
    expect(report.depistaggi_usati).toHaveLength(0);
    expect(report.depistaggi_smentiti).toEqual(['dp_02_sciarpa_seta']);
    expect(report.prove_con_interrogatorio).toHaveLength(4);
    expect(report.deduzioni_valide).toHaveLength(3);
    expect(report.deduzioni_fallaci).toHaveLength(0);
    expect(report.complici_smascherati).toEqual(['vane', 'tazio', 'arsenio']);
    expect(report.complici_sfuggiti).toHaveLength(0);
    expect(report.complici_errati).toHaveLength(0);

    // Conferma esecuzione in sola lettura
    expect(inventory.toJSON()).toBe(invBefore);
    expect(notebook.toJSON()).toBe(nbBefore);
  });

  it('assegna "colpevole_ma_fragile" se mancano prove chiave, una chiave non è esaminata o c’è un depistaggio', () => {
    // Scenario A: tutte e 4 le prove chiave presenti, ma una NON esaminata
    const invA = new InventoryManager();
    const nbA = new NotebookManager(invA);
    const resolverA = new CaseResolver(invA, nbA);

    invA.collectItem('pv_02_fiala_veleno');
    invA.examineItem('pv_02_fiala_veleno');
    invA.presentItem('pv_02_fiala_veleno', 'viviana');

    invA.collectItem('pv_01_registro_strappato');
    invA.examineItem('pv_01_registro_strappato');
    invA.presentItem('pv_01_registro_strappato', 'vane');

    invA.collectItem('pv_03_tavola_doppio_fondo');
    invA.examineItem('pv_03_tavola_doppio_fondo');
    invA.presentItem('pv_03_tavola_doppio_fondo', 'tazio');

    // Quarta prova chiave raccolta ma NON esaminata
    invA.collectItem('pv_04_pala_terriccio');

    const resA = resolverA.resolveAccusation({
      accusato_principale: 'viviana',
      indizi_a_carico: [
        'pv_02_fiala_veleno',
        'pv_01_registro_strappato',
        'pv_03_tavola_doppio_fondo',
        'pv_04_pala_terriccio',
      ],
    });

    expect(resA.ok).toBe(true);
    if (resA.ok) {
      expect(resA.report.verdetto).toBe('colpevole_ma_fragile');
      expect(resA.report.prove_chiave_mancanti).toHaveLength(0);
      expect(
        resA.report.osservazioni.some((o) => o.includes('non è stata esaminata'))
      ).toBe(true);
    }

    // Scenario B: 3 prove chiave esaminate + 1 depistaggio incluso
    const invB = new InventoryManager();
    const nbB = new NotebookManager(invB);
    const resolverB = new CaseResolver(invB, nbB);

    for (const [id, suspect] of [
      ['pv_02_fiala_veleno', 'viviana'],
      ['pv_01_registro_strappato', 'vane'],
      ['pv_03_tavola_doppio_fondo', 'tazio'],
    ] as const) {
      invB.collectItem(id);
      invB.examineItem(id);
      invB.presentItem(id, suspect);
      nbB.setEvaluation(id, 'pista_valida');
    }
    invB.collectItem('dp_02_sciarpa_seta');
    invB.examineItem('dp_02_sciarpa_seta');

    const resB = resolverB.resolveAccusation({
      accusato_principale: 'viviana',
      indizi_a_carico: [
        'pv_02_fiala_veleno',
        'pv_01_registro_strappato',
        'pv_03_tavola_doppio_fondo',
        'dp_02_sciarpa_seta',
      ],
    });

    expect(resB.ok).toBe(true);
    if (resB.ok) {
      expect(resB.report.verdetto).toBe('colpevole_ma_fragile');
      expect(resB.report.depistaggi_usati).toEqual(['dp_02_sciarpa_seta']);
      expect(resB.report.prove_chiave_mancanti).toEqual([
        'pv_04_pala_terriccio',
      ]);
      expect(resB.report.complici_sfuggiti).toEqual([
        'vane',
        'tazio',
        'arsenio',
      ]);
    }
  });

  it('assegna "accusa_respinta" quando l’accusa al colpevole è troppo debole o inquinata da depistaggi', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);
    const resolver = new CaseResolver(inventory, notebook);

    inventory.collectItem('pv_02_fiala_veleno'); // non esaminata (+6)
    inventory.collectItem('dp_02_sciarpa_seta'); // depistaggio (-15)
    inventory.collectItem('dp_01_bussola_rotta'); // depistaggio (-15)

    // Collegamento fallace appoggiato su un depistaggio (-3)
    notebook.addDeductionLink(
      'pv_02_fiala_veleno',
      'dp_02_sciarpa_seta',
      'conferma'
    );

    const res = resolver.resolveAccusation({
      accusato_principale: 'viviana',
      indizi_a_carico: [
        'pv_02_fiala_veleno',
        'dp_02_sciarpa_seta',
        'dp_01_bussola_rotta',
      ],
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.report.verdetto).toBe('accusa_respinta');
    expect(res.report.colpevole_corretto).toBe(true);
    expect(res.report.punteggio_totale).toBe(0);
    expect(res.report.breakdown.punteggio_grezzo).toBeLessThan(0);
    expect(res.report.deduzioni_fallaci).toHaveLength(1);
    expect(res.report.depistaggi_usati).toHaveLength(2);
  });

  it('assegna "errore_giudiziario" quando Krow accusa un innocente', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);
    const resolver = new CaseResolver(inventory, notebook);

    inventory.collectItem('pv_05_ricevuta_taverna');
    inventory.examineItem('pv_05_ricevuta_taverna');
    inventory.presentItem('pv_05_ricevuta_taverna', 'brando');

    const res = resolver.resolveAccusation({
      accusato_principale: 'brando',
      complici_accusati: ['grugno'],
      indizi_a_carico: ['pv_05_ricevuta_taverna'],
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.report.verdetto).toBe('errore_giudiziario');
    expect(res.report.colpevole_corretto).toBe(false);
    expect(res.report.accusato_principale).toBe('brando');
    expect(res.report.vero_colpevole).toBe('viviana');
    expect(res.report.complici_errati).toEqual(['grugno']);
  });

  it('supporta configurazioni CaseTruthConfig personalizzate e valida il costruttore', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);

    const customTruth: CaseTruthConfig = {
      ...DEFAULT_CASE_TRUTH,
      colpevole_principale: 'olga',
      complici_chiave: ['bram'],
      prove_chiave_richieste: ['pv_07_sigillo_cera', 'pv_10_grimaldello_forgiato'],
      soglie: {
        min_punteggio_perfetto: 40,
        min_punteggio_fragile: 20,
      },
    };

    const customResolver = new CaseResolver(inventory, notebook, customTruth);

    inventory.collectItem('pv_07_sigillo_cera');
    inventory.examineItem('pv_07_sigillo_cera');
    inventory.presentItem('pv_07_sigillo_cera', 'olga');

    inventory.collectItem('pv_10_grimaldello_forgiato');
    inventory.examineItem('pv_10_grimaldello_forgiato');
    inventory.presentItem('pv_10_grimaldello_forgiato', 'bram');

    notebook.addDeductionLink(
      'pv_07_sigillo_cera',
      'pv_10_grimaldello_forgiato',
      'conferma'
    );

    const res = customResolver.resolveAccusation({
      accusato_principale: 'olga',
      complici_accusati: ['bram'],
      indizi_a_carico: ['pv_07_sigillo_cera', 'pv_10_grimaldello_forgiato'],
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.report.verdetto).toBe('caso_chiuso_perfetto');
      expect(res.report.vero_colpevole).toBe('olga');
      expect(res.report.complici_smascherati).toEqual(['bram']);
    }

    // Validazione costruttore: colpevole principale duplicato nei complici
    expect(
      () =>
        new CaseResolver(inventory, notebook, {
          ...DEFAULT_CASE_TRUTH,
          colpevole_principale: 'viviana',
          complici_chiave: ['viviana'],
        })
    ).toThrow(/non può comparire anche tra i complici chiave/i);
  });
});
