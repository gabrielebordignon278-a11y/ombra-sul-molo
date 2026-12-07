/**
 * ============================================================================
 * OMBRA SUL MOLO — Renderer Canvas 2D pixel-art con Depth Sorting (Y-Sort)
 * ============================================================================
 * Impone `ctx.imageSmoothingEnabled = false` e arrotondamento pixel su ogni
 * drawCall per preservare la nitidezza della pixel art.
 */

import type { RenderEntity, TavernaSceneConfig } from './types';

/** Disegna uno sfondo procedurale pulito solo se `taverna_bg.jpg` non è reperibile. */
function drawFallbackBackground(
  ctx: CanvasRenderingContext2D,
  config: TavernaSceneConfig
): void {
  ctx.fillStyle = '#1f1b18';
  ctx.fillRect(0, 0, config.width, config.height);

  // Pavimento isometrico di fallback
  ctx.beginPath();
  config.walkableArea.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
  ctx.fillStyle = '#3c2a1e';
  ctx.fill();
  ctx.strokeStyle = '#6c4f37';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#d99b43';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(
    'Taverna di Brando — Fallback (inserisci public/assets/taverna/taverna_bg.jpg)',
    24,
    36
  );
}

/** Disegna una silhouette pixel-art di fallback se lo spritesheet non è carico. */
function drawFallbackSprite(
  ctx: CanvasRenderingContext2D,
  entity: RenderEntity
): void {
  const w = Math.round(entity.fallbackWidth);
  const h = Math.round(entity.fallbackHeight);
  const left = Math.round(entity.x - w / 2);
  const top = Math.round(entity.footY - h + entity.bobOffsetY);

  ctx.fillStyle = '#141210';
  ctx.fillRect(left - 2, top - 2, w + 4, h + 4);

  ctx.fillStyle = entity.fallbackColor;
  ctx.fillRect(left, top, w, h);

  ctx.fillStyle = '#1d1b1a';
  ctx.fillRect(left + 6, top + 6, w - 12, 18);
}

/** Disegna l'ombra di contatto sotto i piedi per ancorare il personaggio al pavimento. */
function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  entity: RenderEntity
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 8, 6, 0.42)';
  ctx.beginPath();
  ctx.ellipse(
    Math.round(entity.x),
    Math.round(entity.footY),
    Math.round(entity.footBox.halfWidth * 1.15),
    Math.round(entity.footBox.halfHeight * 1.15),
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();
}

/**
 * Renderizza un intero frame della Taverna:
 * 1. Sfondo (`taverna_bg.jpg` con `imageSmoothingEnabled = false`)
 * 2. Ordinamento di tutte le entità per `footY` crescente (Depth Sorting)
 * 3. Ombra a terra + sprite ritagliato e trasparente di ciascuna entità
 */
export function renderTavernaFrame(
  ctx: CanvasRenderingContext2D,
  config: TavernaSceneConfig,
  background: HTMLImageElement | null,
  entities: readonly RenderEntity[]
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, config.width, config.height);

  if (background) {
    ctx.drawImage(background, 0, 0, config.width, config.height);
  } else {
    drawFallbackBackground(ctx, config);
  }

  // Depth sorting in base alla quota dei piedi (`footY`)
  const sorted = [...entities].sort((a, b) => a.footY - b.footY);

  for (const entity of sorted) {
    drawGroundShadow(ctx, entity);

    if (entity.frame) {
      const drawW = Math.round(entity.frame.width * entity.scale);
      const drawH = Math.round(entity.frame.height * entity.scale);
      const drawX = Math.round(entity.x - drawW / 2);
      const drawY = Math.round(entity.footY - drawH + entity.bobOffsetY);

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(entity.frame.canvas, drawX, drawY, drawW, drawH);
    } else {
      drawFallbackSprite(ctx, entity);
    }
  }
}
