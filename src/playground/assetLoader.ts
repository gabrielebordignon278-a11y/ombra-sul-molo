/**
 * ============================================================================
 * OMBRA SUL MOLO — Asset Loader & Chroma-Key Flood-Fill da bordo
 * ============================================================================
 * Carica sfondo e spritesheet in modo tollerante (con fallback procedurale
 * se un file manca). Per gli spritesheet JPEG a sfondo scuro uniforme, rimuove
 * il background mediante BFS partendo solo dai bordi della cella: in questo
 * modo il contorno nero della pixel art arresta il flood-fill senza bucare
 * le piume scure di Krow.
 */

import type {
  CharacterSheetConfig,
  Direction8,
  PreparedSpriteFrame,
  SpriteFrameRect,
  TavernaSceneConfig,
  TavernNpcConfig,
} from './types';

export interface LoadedCharacterFrames {
  readonly idle: Readonly<Record<Direction8, PreparedSpriteFrame>>;
  readonly walk: Readonly<Record<Direction8, PreparedSpriteFrame>>;
}

export interface LoadedTavernaAssets {
  readonly background: HTMLImageElement | null;
  readonly krow: LoadedCharacterFrames | null;
  readonly brandoFrames: readonly PreparedSpriteFrame[];
}

const DIRECTIONS_8: readonly Direction8[] = [
  's',
  'se',
  'e',
  'ne',
  'n',
  'nw',
  'w',
  'sw',
];

/** Carica un'immagine restituendo `null` in caso di errore (per attivare il fallback). */
function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Estrae una singola cella dallo spritesheet su un canvas offscreen e rende
 * trasparente lo sfondo esterno tramite BFS 4-connesso dai bordi.
 */
function extractTransparentFrame(
  sheet: HTMLImageElement,
  rect: SpriteFrameRect,
  bgTolerance: number
): PreparedSpriteFrame {
  const pad = 2;
  const w = rect.sw + pad * 2;
  const h = rect.sh + pad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { canvas, width: w, height: h };
  }

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    sheet,
    rect.sx,
    rect.sy,
    rect.sw,
    rect.sh,
    pad,
    pad,
    rect.sw,
    rect.sh
  );

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Campiona il colore di sfondo dall'angolo interno della cella ritagliata
  const sampleOffset = (pad * w + pad) * 4;
  const bgR = data[sampleOffset] ?? 41;
  const bgG = data[sampleOffset + 1] ?? 40;
  const bgB = data[sampleOffset + 2] ?? 38;

  const totalPixels = w * h;
  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const isBgPixel = (idx: number): boolean => {
    const off = idx * 4;
    const a = data[off + 3] ?? 0;
    if (a === 0) return true;
    const dr = Math.abs((data[off] ?? 0) - bgR);
    const dg = Math.abs((data[off + 1] ?? 0) - bgG);
    const db = Math.abs((data[off + 2] ?? 0) - bgB);
    return dr + dg + db <= bgTolerance;
  };

  const enqueue = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const idx = y * w + x;
    if (visited[idx] === 1) return;
    if (!isBgPixel(idx)) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };

  // Semina la BFS lungo tutto il perimetro della cella
  for (let x = 0; x < w; x++) {
    enqueue(x, 0);
    enqueue(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueue(0, y);
    enqueue(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++]!;
    data[idx * 4 + 3] = 0;

    const x = idx % w;
    const y = (idx - x) / w;

    enqueue(x + 1, y);
    enqueue(x - 1, y);
    enqueue(x, y + 1);
    enqueue(x, y - 1);
  }

  ctx.putImageData(imageData, 0, 0);
  return { canvas, width: w, height: h };
}

function sliceCharacterSheet(
  sheet: HTMLImageElement,
  config: CharacterSheetConfig
): LoadedCharacterFrames {
  const idle = {} as Record<Direction8, PreparedSpriteFrame>;
  const walk = {} as Record<Direction8, PreparedSpriteFrame>;

  for (const dir of DIRECTIONS_8) {
    idle[dir] = extractTransparentFrame(
      sheet,
      config.idle[dir],
      config.bgTolerance
    );
    walk[dir] = extractTransparentFrame(
      sheet,
      config.walk[dir],
      config.bgTolerance
    );
  }

  return { idle, walk };
}

function sliceNpcFrames(
  sheet: HTMLImageElement,
  config: TavernNpcConfig
): PreparedSpriteFrame[] {
  return config.frames.map((rect) =>
    extractTransparentFrame(sheet, rect, config.bgTolerance)
  );
}

/** Carica in parallelo lo sfondo della Taverna e gli spritesheet preparati. */
export async function loadTavernaAssets(
  config: TavernaSceneConfig
): Promise<LoadedTavernaAssets> {
  const [background, krowImg, brandoImg] = await Promise.all([
    loadImageSafe(config.backgroundSrc),
    loadImageSafe(config.krowSheet.src),
    loadImageSafe(config.brandoNpc.src),
  ]);

  return {
    background,
    krow: krowImg ? sliceCharacterSheet(krowImg, config.krowSheet) : null,
    brandoFrames: brandoImg ? sliceNpcFrames(brandoImg, config.brandoNpc) : [],
  };
}
