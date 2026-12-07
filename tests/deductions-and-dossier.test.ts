import { describe, expect, it, vi } from 'vitest';
import { SUSPECT_IDS } from '../src/domain/characters';
import { InventoryManager } from '../src/inventory';
import { NotebookManager } from '../src/notebook';

describe('Deduzioni, annotazioni di Krow e Dossier sospettati', () => {
  it('gestisce DeductionLink con controllo anti-duplicati anche simmetrico (A <-> B)', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);

    const onLinkAdded = vi.fn();
    const onLinkRemoved = vi.fn();
    notebook.on('notebook:linkAdded', onLinkAdded);
    notebook.on('notebook:linkRemoved', onLinkRemoved);

    inventory.collectItem('pv_01_registro_strappato');
    inventory.collectItem('pv_03_tavola_doppio_fondo');

    // Auto-collegamento vietato
    const selfLink = notebook.addDeductionLink(
      'pv_01_registro_strappato',
      'pv_01_registro_strappato',
      'conferma'
    );
    expect(selfLink.ok).toBe(false);
    if (!selfLink.ok) {
      expect(selfLink.reason).toBe('SELF_LINK_NOT_ALLOWED');
    }

    // Collegamento verso un indizio non ancora scoperto vietato
    const missingTarget = notebook.addDeductionLink(
      'pv_01_registro_strappato',
      'pv_02_fiala_veleno',
      'correlato'
    );
    expect(missingTarget.ok).toBe(false);
    if (!missingTarget.ok) {
      expect(missingTarget.reason).toBe('ENTRY_NOT_FOUND');
    }

    // Creazione valida A -> B
    const created = notebook.addDeductionLink(
      'pv_01_registro_strappato',
      'pv_03_tavola_doppio_fondo',
      'conferma',
      'L’attracco segreto coincide con la consegna delle casse modificate.'
    );
    expect(created.ok).toBe(true);
    expect(onLinkAdded).toHaveBeenCalledTimes(1);

    // Duplicato diretto A -> B rifiutato
    const directDup = notebook.addDeductionLink(
      'pv_01_registro_strappato',
      'pv_03_tavola_doppio_fondo',
      'conferma'
    );
    expect(directDup.ok).toBe(false);
    if (!directDup.ok) {
      expect(directDup.reason).toBe('DUPLICATE_LINK');
    }

    // Duplicato simmetrico B -> A dello stesso tipo rifiutato
    const reverseDup = notebook.addDeductionLink(
      'pv_03_tavola_doppio_fondo',
      'pv_01_registro_strappato',
      'conferma'
    );
    expect(reverseDup.ok).toBe(false);
    if (!reverseDup.ok) {
      expect(reverseDup.reason).toBe('DUPLICATE_LINK');
    }

    // Tipo diverso sulla stessa coppia consentito
    const differentType = notebook.addDeductionLink(
      'pv_03_tavola_doppio_fondo',
      'pv_01_registro_strappato',
      'correlato'
    );
    expect(differentType.ok).toBe(true);
    expect(notebook.getLinksForItem('pv_01_registro_strappato')).toHaveLength(2);
    expect(notebook.getAllLinks()).toHaveLength(2);

    // Rimozione di un collegamento esistente e controllo su ID inesistente
    if (created.ok) {
      const removed = notebook.removeDeductionLink(created.data.id);
      expect(removed.ok).toBe(true);
      expect(onLinkRemoved).toHaveBeenCalledTimes(1);
      expect(notebook.getAllLinks()).toHaveLength(1);
    }

    const missingRemove = notebook.removeDeductionLink('link_999');
    expect(missingRemove.ok).toBe(false);
    if (!missingRemove.ok) {
      expect(missingRemove.reason).toBe('LINK_NOT_FOUND');
    }
  });

  it('aggiorna valutazioni, note personali, stato letto e reazioni di interrogatorio', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);

    inventory.collectItem('pv_01_registro_strappato');
    inventory.examineItem('pv_01_registro_strappato');
    inventory.presentItem('pv_01_registro_strappato', 'vane');

    // Voce inizialmente non letta
    expect(notebook.getUnreadEntries()).toHaveLength(1);
    const readRes = notebook.markAsRead('pv_01_registro_strappato');
    expect(readRes.ok).toBe(true);
    if (readRes.ok) {
      expect(readRes.changed).toBe(true);
      expect(readRes.data.letto).toBe(true);
    }
    expect(notebook.getUnreadEntries()).toHaveLength(0);

    // Idempotenza di markAsRead
    const readAgain = notebook.markAsRead('pv_01_registro_strappato');
    expect(readAgain.ok).toBe(true);
    if (readAgain.ok) {
      expect(readAgain.changed).toBe(false);
    }

    // Valutazione soggettiva e nota personale
    const evalRes = notebook.setEvaluation(
      'pv_01_registro_strappato',
      'pista_valida'
    );
    expect(evalRes.ok).toBe(true);
    expect(notebook.getEntriesByEvaluation('pista_valida')).toHaveLength(1);

    const noteRes = notebook.setPersonalNote(
      'pv_01_registro_strappato',
      'Verificare turno di guardia del Bulldog alle 01:40.'
    );
    expect(noteRes.ok).toBe(true);
    if (noteRes.ok) {
      expect(noteRes.data.nota_personale).toContain('Bulldog');
    }

    // Registrazione reazione dialogica: riporta letto = false per notificare la UI
    const reactionRes = notebook.recordInterrogationReaction(
      'pv_01_registro_strappato',
      'vane',
      'Vane nega di aver mai autorizzato attracchi notturni.'
    );
    expect(reactionRes.ok).toBe(true);
    if (reactionRes.ok) {
      expect(reactionRes.changed).toBe(true);
      expect(reactionRes.data.letto).toBe(false);
      expect(
        reactionRes.data.reazioni_interrogatorio.vane?.reazione
      ).toContain('Vane nega');
      expect(
        reactionRes.data.reazioni_interrogatorio.vane?.numero_presentazioni
      ).toBe(1);
    }
  });

  it('calcola correttamente getSuspectDossier() e getAllSuspectDossiers() rispettando l’anti-spoiler', () => {
    const inventory = new InventoryManager();
    const notebook = new NotebookManager(inventory);

    // Due indizi collegati a Comandante Vane: uno esaminato (pista_valida), uno esaminato (smentito)
    // e un terzo ancora non esaminato (non deve comparire in indizi_collegati finché non esaminato)
    inventory.collectItem('pv_01_registro_strappato');
    inventory.collectItem('dp_01_bussola_rotta');
    inventory.collectItem('pv_05_ricevuta_taverna'); // collegato a brando, non ancora esaminato

    // Prima dell'esame, il dossier di Vane non mostra ancora gli indizi collegati
    const dossierBeforeExam = notebook.getSuspectDossier('vane');
    expect(dossierBeforeExam.profile.id).toBe('vane');
    expect(dossierBeforeExam.profile.specie).toBe('Pellicano');
    expect(dossierBeforeExam.indizi_collegati).toHaveLength(0);

    // Dopo l'esame di entrambi gli indizi di Vane
    inventory.examineItem('pv_01_registro_strappato');
    inventory.examineItem('dp_01_bussola_rotta');

    notebook.setEvaluation('pv_01_registro_strappato', 'pista_valida');
    notebook.setEvaluation('dp_01_bussola_rotta', 'smentito');

    // Presentiamo pv_01 a Vane e registriamo la reazione
    inventory.presentItem('pv_01_registro_strappato', 'vane');
    notebook.recordInterrogationReaction(
      'pv_01_registro_strappato',
      'vane',
      'Vane cambia argomento appena vede la pagina strappata.'
    );

    const dossierVane = notebook.getSuspectDossier('vane');
    expect(dossierVane.indizi_collegati).toHaveLength(2);
    expect(dossierVane.piste_valide).toBe(1);
    expect(dossierVane.piste_smentite).toBe(1);
    expect(dossierVane.piste_da_valutare).toBe(0);
    expect(dossierVane.indizi_presentati).toHaveLength(1);
    expect(dossierVane.reazioni_raccolte).toHaveLength(1);
    expect(dossierVane.reazioni_raccolte[0]?.itemId).toBe(
      'pv_01_registro_strappato'
    );

    // Brando ha un indizio raccolto ma NON esaminato: ancora 0 indizi collegati
    expect(notebook.getSuspectDossier('brando').indizi_collegati).toHaveLength(
      0
    );

    // Dossier completi per tutti i 13 NPC del cast
    const allDossiers = notebook.getAllSuspectDossiers();
    expect(allDossiers).toHaveLength(SUSPECT_IDS.length);
    expect(allDossiers).toHaveLength(13);

    // Statistiche aggregate del Taccuino
    const stats = notebook.getStats();
    expect(stats.totale_voci).toBe(3);
    expect(stats.per_valutazione.pista_valida).toBe(1);
    expect(stats.per_valutazione.smentito).toBe(1);
    expect(stats.per_valutazione.da_valutare).toBe(1);
    expect(stats.sospettati_con_indizi).toBe(1); // solo 'vane' ha indizi esaminati
  });
});
