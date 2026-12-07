/**
 * ============================================================================
 * OMBRA SUL MOLO — Overlay di debug per collisioni e Depth Sorting (`[C]`)
 * ============================================================================
 * Disegna:
 * - Poligono dell'area calpestabile (verde)
 * - Poligoni degli ostacoli + etichetta (rosso)
 * - Foot-box e linea orizzontale `footY` di ogni entità (ciano / ambra)
 * - Mirino e coordinate `(x, y)` del mouse per mappare nuovi vertici
 */

import type {
  Point2D,
  Polygon2D,
  RenderEntity,
  TavernaSceneConfig,
} from './types';

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  polygon: Polygon2D,
  fillStyle: string,
  strokeStyle: string
): void {
  if (polygon.length < 3) return;
  ctx.save();
  ctx.beginPath();
  polygon.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Vertici numerati / marcati
  ctx.fillStyle = strokeStyle;
  for (const pt of polygon) {
    ctx.fillRect(Math.round(pt.x - 2), Math.round(pt.y - 2), 5, 5);
  }
  ctx.restore();
}

function getPolygonCenter(polygon: Polygon2D): Point2D {
  if (polygon.length === 0) return { x: 0, y: 0 };
  let sumX = 0;
  let sumY = 0;
  for (const pt of polygon) {
    sumX += pt.x;
    sumY += pt.y;
  }
  return { x: sumX / polygon.length, y: sumY / polygon.length };
}

export function renderDebugOverlay(
  ctx: CanvasRenderingContext2D,
  config: TavernaSceneConfig,
  entities: readonly RenderEntity[],
  mousePos: Point2D | null
): void {
  ctx.save();
  ctx.font = '11px monospace';

  // 1. Area calpestabile (verde)
  drawPolygon(
    ctx,
    config.walkableArea,
    'rgba(46, 204, 113, 0.14)',
    'rgba(46, 204, 113, 0.9)'
  );

  // 2. Ostacoli (rosso)
  for (const obstacle of config.obstacles) {
    drawPolygon(
      ctx,
      obstacle.polygon,
      'rgba(231, 76, 60, 0.24)',
      'rgba(231, 76, 60, 0.95)'
    );
    const center = getPolygonCenter(obstacle.polygon);
    ctx.fillStyle = '#ffd6d0';
    ctx.fillText(
      obstacle.label,
      Math.round(center.x - 36),
      Math.round(center.y + 4)
    );
  }

  // 3. Foot-box e linea di depth sorting (`footY`) per ogni entità
  for (const entity of entities) {
    const isPlayer = entity.id === 'krow_player';
    const stroke = isPlayer ? '#38bdf8' : '#f59e0b';
    const fill = isPlayer
      ? 'rgba(56, 189, 248, 0.28)'
      : 'rgba(245, 158, 11, 0.28)';

    const left = Math.round(entity.x - entity.footBox.halfWidth);
    const top = Math.round(entity.footY - entity.footBox.halfHeight);
    const width = Math.round(entity.footBox.halfWidth * 2);
    const height = Math.round(entity.footBox.halfHeight * 2);

    ctx.fillStyle = fill;
    ctx.fillRect(left, top, width, height);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(left, top, width, height);

    // Linea orizzontale della quota piedi per verificare visivamente il depth sorting
    ctx.beginPath();
    ctx.moveTo(Math.round(entity.x - 30), Math.round(entity.footY));
    ctx.lineTo(Math.round(entity.x + 30), Math.round(entity.footY));
    ctx.stroke();

    ctx.fillStyle = stroke;
    ctx.fillText(
      `${entity.label} | footY=${Math.round(entity.footY)}`,
      left,
      top - 5
    );
  }

  // 4. Mirino mouse sul canvas
  if (mousePos) {
    const mx = Math.round(mousePos.x);
    const my = Math.round(mousePos.y);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx - 8, my);
    ctx.lineTo(mx + 8, my);
    ctx.moveTo(mx, my - 8);
    ctx.lineTo(mx, my + 8);
    ctx.stroke();

    ctx.fillStyle = 'rgba(20, 18, 16, 0.85)';
    ctx.fillRect(mx + 10, my - 18, 76, 16);
    ctx.fillStyle = '#fff5d6';
    ctx.fillText(`(${mx}, ${my})`, mx + 14, my - 6);
  }

  ctx.restore();
}
