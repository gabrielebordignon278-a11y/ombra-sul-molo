import { describe, expect, it } from 'vitest';
import {
  CHARACTER_CATALOG,
  CHARACTER_IDS,
  isSuspectId,
  SUSPECT_IDS,
} from '../src/domain/characters';
import {
  EXPECTED_CATALOG_SIZE,
  InventoryManager,
  isClueItem,
  isUtilityItem,
  ITEM_CATALOG,
  LOCATION_LABELS,
  validateItemCatalog,
  type ItemDefinition,
} from '../src/inventory';

describe('Cast ufficiale e Catalogo dei 28 oggetti', () => {
  it('definisce esattamente 14 personaggi con krow protagonista escluso da SuspectId', () => {
    expect(CHARACTER_IDS).toHaveLength(14);
    expect(SUSPECT_IDS).toHaveLength(13);

    expect(CHARACTER_CATALOG.krow.isProtagonist).toBe(true);
    expect(SUSPECT_IDS).not.toContain('krow');
    expect(isSuspectId('krow')).toBe(false);

    // Verifica presenza dei personaggi chiave del cast ufficiale
    expect(isSuspectId('vane')).toBe(true);
    expect(isSuspectId('viviana')).toBe(true);
    expect(isSuspectId('brando')).toBe(true);
    expect(isSuspectId('bulldog')).toBe(true);
    expect(isSuspectId('arsenio')).toBe(true);
    expect(isSuspectId('tazio')).toBe(true);
    expect(isSuspectId('elena_valli')).toBe(false);
  });

  it('contiene esattamente 28 oggetti suddivisi in 10 prova_vera, 10 depistaggio e 8 utilita', () => {
    expect(ITEM_CATALOG).toHaveLength(EXPECTED_CATALOG_SIZE);
    expect(EXPECTED_CATALOG_SIZE).toBe(28);
    expect(() => validateItemCatalog()).not.toThrow();

    const inventory = new InventoryManager();
    const stats = inventory.getStats();

    expect(stats.totale).toBe(28);
    expect(stats.per_categoria.prova_vera).toBe(10);
    expect(stats.per_categoria.depistaggio).toBe(10);
    expect(stats.per_categoria.utilita).toBe(8);
    expect(stats.per_stato.nascosto).toBe(28);
  });

  it('garantisce ID univoci, luoghi validi e sospettati allineati al cast ufficiale', () => {
    const seenIds = new Set<string>();
    const validLocations = new Set(Object.keys(LOCATION_LABELS));

    for (const item of ITEM_CATALOG) {
      expect(seenIds.has(item.id)).toBe(false);
      seenIds.add(item.id);

      expect(validLocations.has(item.luogo_iniziale)).toBe(true);
      expect(item.nome.trim().length).toBeGreaterThan(0);
      expect(item.descrizione_breve.trim().length).toBeGreaterThan(0);
      expect(item.descrizione_esame.trim().length).toBeGreaterThan(0);

      if (isClueItem(item)) {
        expect(isSuspectId(item.sospettato_collegato)).toBe(true);
        expect(item.sospettato_collegato).not.toBe('krow');
        expect(item.indizio_taccuino.trim().length).toBeGreaterThan(0);
      } else {
        expect(isUtilityItem(item)).toBe(true);
        expect(item.sospettato_collegato).toBeNull();
        expect(item.indizio_taccuino).toBeNull();
      }
    }

    // Verifica esplicita dell'allineamento su Comandante Vane
    const registro = ITEM_CATALOG.find(
      (i) => i.id === 'pv_01_registro_strappato'
    );
    expect(registro?.categoria).toBe('prova_vera');
    expect(registro?.sospettato_collegato).toBe('vane');
  });

  it('rifiuta cataloghi non validi in validateItemCatalog()', () => {
    const sample = ITEM_CATALOG[0];

    expect(() => validateItemCatalog([sample], 28)).toThrow(
      /attesi 28 oggetti/i
    );

    const duplicated: ItemDefinition[] = [sample, sample];
    expect(() => validateItemCatalog(duplicated, 2)).toThrow(/ID duplicato/i);
  });
});
