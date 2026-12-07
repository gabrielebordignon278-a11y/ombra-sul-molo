/**
 * ============================================================================
 * OMBRA SUL MOLO — Catalogo statico dei 28 oggetti (cast ufficiale)
 * ============================================================================
 * Distribuzione del catalogo:
 * - 10 `prova_vera`   (collegate ai personaggi coinvolti nella trama)
 * - 10 `depistaggio`  (piste false distribuite sul cast ufficiale)
 * -  8 `utilita`      (strumenti di indagine ed esplorazione di Krow)
 *
 * Tutti i sospettati usano gli ID canonici di `src/domain/characters.ts`
 * (`vane`, `viviana`, `brando`, `bulldog`, `arsenio`, `tazio`, `olga`,
 * `tobia`, `silas`, `bram`, `edoardo`, `gedeone`, `grugno`).
 */

import { isSuspectId } from '../domain/characters';
import type { ItemDefinition } from './types';

/** Numero atteso di oggetti nel catalogo di "Ombra sul Molo". */
export const EXPECTED_CATALOG_SIZE = 28;

/**
 * Elenco immutabile e canonico dei 28 oggetti.
 * Usato come sorgente di verità statica da `InventoryManager`.
 */
export const ITEM_CATALOG = [
  // ==========================================================================
  // PROVE VERE (10)
  // ==========================================================================
  {
    id: 'pv_01_registro_strappato',
    nome: 'Registro di carico strappato',
    categoria: 'prova_vera',
    luogo_iniziale: 'capitaneria',
    sospettato_collegato: 'vane',
    descrizione_breve:
      'Un registro portuale con due pagine strappate di netto vicino alla rilegatura.',
    descrizione_esame:
      'Sulla pagina sottostante è rimasta impressa la firma del Comandante Vane: un attracco non dichiarato autorizzato alle 01:40.',
    indizio_taccuino:
      'Il Comandante Vane ha strappato dal registro di Capitaneria un attracco segreto autorizzato alle 01:40.',
  },
  {
    id: 'pv_02_fiala_veleno',
    nome: 'Fiala con residuo verde smeraldo',
    categoria: 'prova_vera',
    luogo_iniziale: 'magazzino_merci',
    sospettato_collegato: 'viviana',
    descrizione_breve:
      'Una fialetta di vetro scuro rotolata sotto un bancale di casse sigillate.',
    descrizione_esame:
      'Il tappo reca un’incisione a spirale usata dalla rete di contrabbando di Viviana ("La Vipera") per contrassegnare i lotti riservati.',
    indizio_taccuino:
      'Nel Magazzino n. 4 è transitato un lotto marchiato personalmente da Viviana ("La Vipera") nella notte del delitto.',
  },
  {
    id: 'pv_03_tavola_doppio_fondo',
    nome: 'Tavola numerata da doppio fondo',
    categoria: 'prova_vera',
    luogo_iniziale: 'cantiere_navale',
    sospettato_collegato: 'tazio',
    descrizione_breve:
      'Un pannello di legno stagionato con incastri a coda di rondine quasi invisibili.',
    descrizione_esame:
      'La punzonatura interna "T-14" è il marchio di bottega di Tazio ("Il Castoro"): combacia con le casse svuotate al molo.',
    indizio_taccuino:
      'Tazio ("Il Castoro") ha fabbricato casse con doppio fondo identiche a quelle sparite dal molo stanotte.',
  },
  {
    id: 'pv_04_pala_terriccio',
    nome: 'Badile sporco di calce fresca',
    categoria: 'prova_vera',
    luogo_iniziale: 'chiesa_cimitero',
    sospettato_collegato: 'arsenio',
    descrizione_breve:
      'Un badile corto nascosto dietro il muretto di cinta del camposanto.',
    descrizione_esame:
      'La lama è incrostata di malta fresca e sabbia salmastra: Arsenio ("Lo Sciacallo") ha sigillato un nascondiglio nel cimitero poche ore fa.',
    indizio_taccuino:
      'Arsenio ("Lo Sciacallo") ha usato una tomba del cimitero come deposito per la merce proveniente dal molo.',
  },
  {
    id: 'pv_05_ricevuta_taverna',
    nome: 'Conto strappato del retrobottega',
    categoria: 'prova_vera',
    luogo_iniziale: 'taverna_brando',
    sospettato_collegato: 'brando',
    descrizione_breve:
      'Un foglietto unto recuperato dietro la botte principale della Taverna di Brando.',
    descrizione_esame:
      'Riporta tre consumazioni e un passaggio dal cortile sul retro annotati alle 01:55, quando Brando giura di aver già chiuso i battenti.',
    indizio_taccuino:
      'Brando ha mentito sull’orario di chiusura: alle 01:55 nel retrobottega della taverna si è svolto un incontro riservato.',
  },
  {
    id: 'pv_06_cinghia_borchiata',
    nome: 'Frammento di cinghia borchiata',
    categoria: 'prova_vera',
    luogo_iniziale: 'molo_principale',
    sospettato_collegato: 'bulldog',
    descrizione_breve:
      'Uno spezzone di cuoio spesso con una borchia d’ottone impigliato nella bitta n. 3.',
    descrizione_esame:
      'Lo strappo è recentissimo e appartiene alla bandoliera da ronda de Il Bulldog ("Il Guardiano"), che sostiene di non essere passato dal molo.',
    indizio_taccuino:
      'Il Bulldog era sulla banchina della bitta n. 3 durante la colluttazione, smentendo il proprio alibi di ronda.',
  },
  {
    id: 'pv_07_sigillo_cera',
    nome: 'Sigillo nobiliare spezzato',
    categoria: 'prova_vera',
    luogo_iniziale: 'piazza_alta',
    sospettato_collegato: 'olga',
    descrizione_breve:
      'Due metà di un sigillo di ceralacca cremisi raccolte vicino al cancello di Piazza Alta.',
    descrizione_esame:
      'Lo stemma felino è quello di Olga ("La Contessa"); sul retro è rimasto attaccato un frammento di carta doganale con la data di stanotte.',
    indizio_taccuino:
      'Olga ("La Contessa") ha apposto il proprio sigillo su un documento doganale legato al carico di stanotte.',
  },
  {
    id: 'pv_08_chiave_cripta',
    nome: 'Chiave in ferro battuto della cripta',
    categoria: 'prova_vera',
    luogo_iniziale: 'chiesa_cimitero',
    sospettato_collegato: 'tobia',
    descrizione_breve:
      'Una chiave lunga ancora sporca d’olio per serrature posata sull’inginocchiatoio.',
    descrizione_esame:
      'È stata oliata di fresco per non cigolare: Tobia, il gufo sagrestano, ha preparato l’accesso silenzioso al cimitero per qualcuno.',
    indizio_taccuino:
      'Tobia ha lubrificato di proposito la serratura del cimitero per consentire un passaggio notturno senza rumore.',
  },
  {
    id: 'pv_09_scheggia_scafo',
    nome: 'Scheggia di fasciame verniciato',
    categoria: 'prova_vera',
    luogo_iniziale: 'cantiere_navale',
    sospettato_collegato: 'silas',
    descrizione_breve:
      'Un frammento di fasciame strappato con vernice antivegetativa ancora lucida.',
    descrizione_esame:
      'La piallatura frettolosa e i segni di stucco fresco mostrano che Silas ("Il Maestro d’Ascia") ha cercato di coprire un urto contro il molo.',
    indizio_taccuino:
      'Silas ha riparato in fretta lo scafo di una barca danneggiata contro la banchina durante la notte.',
  },
  {
    id: 'pv_10_grimaldello_forgiato',
    nome: 'Grimaldello appena temprato',
    categoria: 'prova_vera',
    luogo_iniziale: 'cantiere_navale',
    sospettato_collegato: 'bram',
    descrizione_breve:
      'Un ferro piegato su misura, ancora scuro di olio di tempra, nascosto vicino alla forgia.',
    descrizione_esame:
      'La punta corrisponde esattamente al chiavistello forzato del Magazzino n. 4 e reca le martellate regolari di Bram ("Il Fabbro").',
    indizio_taccuino:
      'Bram ("Il Fabbro") ha forgiato l’attrezzo su misura usato per aprire il Magazzino n. 4 senza lasciare segni evidenti.',
  },

  // ==========================================================================
  // DEPISTAGGI (10)
  // ==========================================================================
  {
    id: 'dp_01_bussola_rotta',
    nome: 'Bussola incrinata con iniziali "C.V."',
    categoria: 'depistaggio',
    luogo_iniziale: 'molo_principale',
    sospettato_collegato: 'vane',
    descrizione_breve:
      'Una bussola tascabile d’ottone incastrata tra le assi umide della banchina.',
    descrizione_esame:
      'La cassa è ossidata in profondità e piena di sabbia secca: il Comandante Vane l’aveva persa durante una mareggiata settimane fa.',
    indizio_taccuino:
      'La bussola del Comandante Vane sul molo è ossidata da settimane: probabilmente non ha nulla a che fare con stanotte.',
  },
  {
    id: 'dp_02_sciarpa_seta',
    nome: 'Sciarpa di seta verde smeraldo',
    categoria: 'depistaggio',
    luogo_iniziale: 'taverna_brando',
    sospettato_collegato: 'viviana',
    descrizione_breve:
      'Una sciarpa raffinata dimenticata sotto un tavolo d’angolo nella taverna.',
    descrizione_esame:
      'È coperta da un sottile strato di polvere e odora di profumo ormai svanito: Viviana non entra in quel tavolo da giorni.',
    indizio_taccuino:
      'La sciarpa di Viviana alla Taverna di Brando sembra dimenticata da giorni e non dimostra la sua presenza stanotte.',
  },
  {
    id: 'dp_03_trucioli_abete',
    nome: 'Sacchetto di trucioli d’abete',
    categoria: 'depistaggio',
    luogo_iniziale: 'magazzino_merci',
    sospettato_collegato: 'tazio',
    descrizione_breve:
      'Un mucchietto di trucioli chiari sparsi accanto alle casse di pesce.',
    descrizione_esame:
      'È semplice abete da imballaggio economico, del tutto diverso dal rovere stagionato usato da Tazio per i doppi fondi.',
    indizio_taccuino:
      'I trucioli nel Magazzino n. 4 sono comune abete da imballaggio e non provengono dalle casse speciali di Tazio.',
  },
  {
    id: 'dp_04_medaglione_ossidato',
    nome: 'Medaglione funebre ossidato',
    categoria: 'depistaggio',
    luogo_iniziale: 'chiesa_cimitero',
    sospettato_collegato: 'arsenio',
    descrizione_breve:
      'Un vecchio medaglione d’argento scivolato tra le radici di un cipresso.',
    descrizione_esame:
      'La catenina è corrosa dal terreno da mesi: appartiene a un vecchio furto di Arsenio, privo di legami con l’indagine attuale.',
    indizio_taccuino:
      'Il medaglione trovato nel cimitero risale a un vecchio furto di Arsenio di mesi fa, estraneo ai fatti del molo.',
  },
  {
    id: 'dp_05_bottiglia_torbata',
    nome: 'Bottiglia di liquore senza etichetta',
    categoria: 'depistaggio',
    luogo_iniziale: 'taverna_brando',
    sospettato_collegato: 'brando',
    descrizione_breve:
      'Una bottiglia scura occultata in una cassa vuota dietro il bancone di Brando.',
    descrizione_esame:
      'È un distillato artigianale privo di residui sospetti o sedativi: Brando lo nasconde solo ai controlli fiscali.',
    indizio_taccuino:
      'La bottiglia nascosta alla Taverna di Brando contiene solo liquore artigianale non tassato, nessuna traccia di veleno.',
  },
  {
    id: 'dp_06_guanto_cuoio',
    nome: 'Guanto pesante da vigilante',
    categoria: 'depistaggio',
    luogo_iniziale: 'magazzino_merci',
    sospettato_collegato: 'bulldog',
    descrizione_breve:
      'Un guanto robusto macchiato di rosso scuro vicino alla porta scorrevole.',
    descrizione_esame:
      'La macchia è vernice antiruggine secca e la fodera è strappata da tempo: vecchio equipaggiamento dismesso da Il Bulldog.',
    indizio_taccuino:
      'Il guanto de Il Bulldog nel magazzino è sporco di vecchia vernice antiruggine, non di sangue.',
  },
  {
    id: 'dp_07_biglietto_teatro',
    nome: 'Biglietto strappato di un’opera',
    categoria: 'depistaggio',
    luogo_iniziale: 'piazza_alta',
    sospettato_collegato: 'olga',
    descrizione_breve:
      'Un biglietto d’ingresso per la terraferma trovato nel cestino davanti alla villa di Olga.',
    descrizione_esame:
      'Porta la data di uno spettacolo annullato il mese scorso: non è affatto un piano di fuga di Olga ("La Contessa").',
    indizio_taccuino:
      'Il biglietto per la terraferma di Olga riguarda uno spettacolo annullato un mese fa, non una partenza imminente.',
  },
  {
    id: 'dp_08_bozza_articolo',
    nome: 'Pagina strappata di cronaca',
    categoria: 'depistaggio',
    luogo_iniziale: 'piazza_alta',
    sospettato_collegato: 'edoardo',
    descrizione_breve:
      'Un foglio fitto di appunti a matita firmati con la sigla di Edoardo ("Il Camaleonte").',
    descrizione_esame:
      'Riguarda una vecchia inchiesta sulle licenze del mercato ittico, già pubblicata settimane fa prima del delitto.',
    indizio_taccuino:
      'Gli appunti di Edoardo ("Il Camaleonte") a Piazza Alta sono la bozza di un vecchio articolo già andato in stampa.',
  },
  {
    id: 'dp_09_toppa_coppola',
    nome: 'Toppa di lana grigia',
    categoria: 'depistaggio',
    luogo_iniziale: 'molo_principale',
    sospettato_collegato: 'gedeone',
    descrizione_breve:
      'Un ritaglio di stoffa rattoppata impigliato in una cassetta da pesca sulla banchina.',
    descrizione_esame:
      'È incrostata di salsedine secca da giorni: Gedeone ("Il Mendicante") l’ha persa durante la burrasca di inizio settimana.',
    indizio_taccuino:
      'La toppa della coppola di Gedeone sul molo è lì da giorni e non colloca il mendicante sulla scena stanotte.',
  },
  {
    id: 'dp_10_verbale_archiviato',
    nome: 'Copia di verbale archiviato',
    categoria: 'depistaggio',
    luogo_iniziale: 'capitaneria',
    sospettato_collegato: 'grugno',
    descrizione_breve:
      'Un modulo di sequestro firmato dall’Ispettore Grugno infilato sotto una pila di carte.',
    descrizione_esame:
      'Il timbro di archiviazione risale allo scorso inverno: un vecchio caso chiuso senza alcun collegamento con l’attuale traffico.',
    indizio_taccuino:
      'Il verbale firmato dall’Ispettore Grugno in Capitaneria si riferisce a un’indagine chiusa lo scorso inverno.',
  },

  // ==========================================================================
  // UTILITÀ (8) — Strumenti di esplorazione e indagine di Krow
  // ==========================================================================
  {
    id: 'ut_01_torcia_uv',
    nome: 'Torcia a luce UV',
    categoria: 'utilita',
    luogo_iniziale: 'molo_principale',
    sospettato_collegato: null,
    descrizione_breve:
      'Una torcia portatile a ultravioletti recuperata dalla borsa da campo di Krow.',
    descrizione_esame:
      'Batteria carica al 90%. Permette di individuare tracce invisibili, inchiostri alterati e residui chimici nelle zone buie.',
    indizio_taccuino: null,
  },
  {
    id: 'ut_02_piede_di_porco',
    nome: 'Piede di porco corto',
    categoria: 'utilita',
    luogo_iniziale: 'cantiere_navale',
    sospettato_collegato: null,
    descrizione_breve:
      'Una leva in acciaio forgiato lasciata accanto a una cassa inchiodata.',
    descrizione_esame:
      'Robusto e maneggevole: utile per aprire casse doganali sigillate o assi allentate sul molo.',
    indizio_taccuino: null,
  },
  {
    id: 'ut_03_chiave_magazzino',
    nome: 'Chiave del portello laterale',
    categoria: 'utilita',
    luogo_iniziale: 'capitaneria',
    sospettato_collegato: null,
    descrizione_breve:
      'Una chiave di ferro con targhetta metallica "MAG. 4 — SERVIZIO".',
    descrizione_esame:
      'Apre l’accesso secondario del Magazzino Merci n. 4, evitando il portone principale sorvegliato.',
    indizio_taccuino: null,
  },
  {
    id: 'ut_04_kit_calco',
    nome: 'Kit per calchi in gesso rapido',
    categoria: 'utilita',
    luogo_iniziale: 'molo_principale',
    sospettato_collegato: null,
    descrizione_breve:
      'Una valigetta impermeabile con polvere di gesso, spatola e fissativo.',
    descrizione_esame:
      'Consente a Krow di rilevare impronte nel fango della banchina o del cimitero prima che la pioggia le cancelli.',
    indizio_taccuino: null,
  },
  {
    id: 'ut_05_tenaglia',
    nome: 'Tenaglia taglia-catene',
    categoria: 'utilita',
    luogo_iniziale: 'magazzino_merci',
    sospettato_collegato: null,
    descrizione_breve:
      'Una pesante tronchese industriale con impugnature in gomma usurata.',
    descrizione_esame:
      'Le lame sono abbastanza affilate da recidere catene leggere e lucchetti arrugginiti del cantiere.',
    indizio_taccuino: null,
  },
  {
    id: 'ut_06_lanterna_olio',
    nome: 'Lanterna a olio schermata',
    categoria: 'utilita',
    luogo_iniziale: 'chiesa_cimitero',
    sospettato_collegato: null,
    descrizione_breve:
      'Una lanterna da sagrestia con sportellino orientabile per dirigere il fascio.',
    descrizione_esame:
      'Permette di esplorare la cripta e i vicoli nella nebbia fitta senza attirare l’attenzione da lontano.',
    indizio_taccuino: null,
  },
  {
    id: 'ut_07_lente_ingrandimento',
    nome: 'Lente da orologiaio',
    categoria: 'utilita',
    luogo_iniziale: 'taverna_brando',
    sospettato_collegato: null,
    descrizione_breve:
      'Un monocolo d’ottone con lente ad alto ingrandimento.',
    descrizione_esame:
      'Perfetta per esaminare micro-incisioni, sigilli di ceralacca e punzonature del legno raccolte sulla scena.',
    indizio_taccuino: null,
  },
  {
    id: 'ut_08_fiammiferi_antivento',
    nome: 'Scatola di fiammiferi antivento',
    categoria: 'utilita',
    luogo_iniziale: 'piazza_alta',
    sospettato_collegato: null,
    descrizione_breve:
      'Fiammiferi cerati da marinaio resistenti alla brezza umida del porto.',
    descrizione_esame:
      'Utili per accendere la lanterna a olio o illuminare brevemente nicchie prive di corrente.',
    indizio_taccuino: null,
  },
] as const satisfies readonly ItemDefinition[];

/** Tipo unione letterale di tutti i 28 ID validi del catalogo. */
export type ItemId = (typeof ITEM_CATALOG)[number]['id'];

/**
 * Verifica a runtime l'integrità strutturale del catalogo:
 * - esattamente 28 oggetti (salvo override nei test)
 * - nessun ID duplicato
 * - coerenza tra `categoria` e `sospettato_collegato`
 */
export function validateItemCatalog(
  catalog: readonly ItemDefinition[] = ITEM_CATALOG,
  expectedCount: number = EXPECTED_CATALOG_SIZE
): void {
  if (catalog.length !== expectedCount) {
    throw new Error(
      `Catalogo non valido: attesi ${expectedCount} oggetti, trovati ${catalog.length}.`
    );
  }

  const seenIds = new Set<string>();
  for (const item of catalog) {
    const { id, categoria } = item;
    const linkedSuspect: unknown = item.sospettato_collegato;

    if (seenIds.has(id)) {
      throw new Error(`ID duplicato nel catalogo oggetti: "${id}".`);
    }
    seenIds.add(id);

    if (categoria === 'utilita' && linkedSuspect !== null) {
      throw new Error(
        `L'oggetto utilità "${id}" non può avere un sospettato collegato.`
      );
    }

    if (categoria !== 'utilita' && !isSuspectId(linkedSuspect)) {
      throw new Error(
        `L'indizio "${id}" (${categoria}) deve avere un sospettato collegato valido.`
      );
    }
  }
}
