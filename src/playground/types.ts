/**
 * ============================================================================
 * OMBRA SUL MOLO — Tipi del Playground 2.5D della Taverna di Brando
 * ============================================================================
 * Modulo completamente isolato dai package core (`domain`, `inventory`,
 * `notebook`, `caseResolver`).
 */

/** Le 8 direzioni isometriche presenti negli spritesheet di Krow e Brando. */
export type Direction8 = 's' | 'se' | 'e' | 'ne' | 'n' | 'nw' | 'w' | 'sw';

/** Punto 2D nello spazio coordinate del canvas (1024 x 571). */
export interface Point2D {
  readonly x: number;
  readonly y: number;
}

/** Poligono chiuso 2D usato per l'area calpestabile e gli ostacoli isometrici. */
export type Polygon2D = readonly Point2D[];

/** Rettangolo di ritaglio di un singolo frame dentro uno spritesheet. */
export interface SpriteFrameRect {
  readonly sx: number;
  readonly sy: number;
  readonly sw: number;
  readonly sh: number;
}

/** Box ai piedi usato sia per collisioni sia per visualizzazione debug. */
export interface FootBoxSize {
  readonly halfWidth: number;
  readonly halfHeight: number;
}

/** Ostacolo nominato nella scena (bancone, tavoli, stufa, ecc.). */
export interface SceneObstacle {
  readonly id: string;
  readonly label: string;
  readonly polygon: Polygon2D;
}

/** Configurazione di uno spritesheet direzionale a 8 direzioni (idle + walk). */
export interface CharacterSheetConfig {
  readonly src: string;
  readonly bgTolerance: number;
  readonly scale: number;
  readonly idle: Readonly<Record<Direction8, SpriteFrameRect>>;
  readonly walk: Readonly<Record<Direction8, SpriteFrameRect>>;
}

/** Configurazione di un NPC animato statico sulla scena (es. Brando di test). */
export interface TavernNpcConfig {
  readonly id: string;
  readonly label: string;
  readonly src: string;
  readonly bgTolerance: number;
  readonly scale: number;
  readonly position: Point2D;
  readonly footBox: FootBoxSize;
  readonly frames: readonly SpriteFrameRect[];
  readonly frameDurationSec: number;
}

/** Configurazione completa della scena playground della Taverna. */
export interface TavernaSceneConfig {
  readonly width: number;
  readonly height: number;
  readonly backgroundSrc: string;
  readonly spawn: Point2D;
  readonly initialDirection: Direction8;
  readonly walkSpeedPxPerSec: number;
  readonly walkStepDurationSec: number;
  readonly playerFootBox: FootBoxSize;
  readonly walkableArea: Polygon2D;
  readonly obstacles: readonly SceneObstacle[];
  readonly krowSheet: CharacterSheetConfig;
  readonly brandoNpc: TavernNpcConfig;
}

/** Frame pre-estratto con sfondo rimosso su canvas offscreen. */
export interface PreparedSpriteFrame {
  readonly canvas: HTMLCanvasElement;
  readonly width: number;
  readonly height: number;
}

/** Entità renderizzabile ordinata per profondità (`footY`) a ogni frame. */
export interface RenderEntity {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly footY: number;
  readonly footBox: FootBoxSize;
  readonly scale: number;
  readonly bobOffsetY: number;
  readonly frame: PreparedSpriteFrame | null;
  readonly fallbackColor: string;
  readonly fallbackHeight: number;
  readonly fallbackWidth: number;
}
