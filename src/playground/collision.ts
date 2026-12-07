/**
 * ============================================================================
 * OMBRA SUL MOLO — Collisioni 2.5D sul foot-box e sliding isometrico
 * ============================================================================
 * Gestisce il contenimento nell'area calpestabile e l'esclusione dagli
 * ostacoli testando i 5 punti del foot-box (centro + 4 angoli ai piedi).
 */

import type {
  FootBoxSize,
  Point2D,
  Polygon2D,
  SceneObstacle,
} from './types';

/** Test classico ray-casting per verificare se un punto cade dentro un poligono 2D. */
export function isPointInPolygon(point: Point2D, polygon: Polygon2D): boolean {
  const count = polygon.length;
  if (count < 3) return false;

  let inside = false;
  for (let i = 0, j = count - 1; i < count; j = i++) {
    const pi = polygon[i];
    const pj = polygon[j];
    if (!pi || !pj) continue;

    const crossesY = pi.y > point.y !== pj.y > point.y;
    if (!crossesY) continue;

    const intersectX =
      ((pj.x - pi.x) * (point.y - pi.y)) / (pj.y - pi.y) + pi.x;
    if (point.x < intersectX) {
      inside = !inside;
    }
  }

  return inside;
}

/** Verifica se l'intero foot-box centrato in `(x, y)` è in posizione valida. */
export function canStandAt(
  x: number,
  y: number,
  footBox: FootBoxSize,
  walkableArea: Polygon2D,
  obstacles: readonly SceneObstacle[]
): boolean {
  const samples: readonly Point2D[] = [
    { x, y },
    { x: x - footBox.halfWidth, y: y - footBox.halfHeight },
    { x: x + footBox.halfWidth, y: y - footBox.halfHeight },
    { x: x - footBox.halfWidth, y: y + footBox.halfHeight },
    { x: x + footBox.halfWidth, y: y + footBox.halfHeight },
  ];

  for (const pt of samples) {
    if (!isPointInPolygon(pt, walkableArea)) {
      return false;
    }
    for (const obstacle of obstacles) {
      if (isPointInPolygon(pt, obstacle.polygon)) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Risolve uno spostamento `(dx, dy)` con scivolamento morbido:
 * 1. Movimento diretto `(x + dx, y + dy)`
 * 2. Scivolamento separato su asse X e poi asse Y
 * 3. Scivolamento morbido lungo pareti diagonali isometriche (~2:1) se bloccato
 */
export function resolveMovement(
  current: Point2D,
  dx: number,
  dy: number,
  footBox: FootBoxSize,
  walkableArea: Polygon2D,
  obstacles: readonly SceneObstacle[]
): Point2D {
  if (dx === 0 && dy === 0) return current;

  if (
    canStandAt(
      current.x + dx,
      current.y + dy,
      footBox,
      walkableArea,
      obstacles
    )
  ) {
    return { x: current.x + dx, y: current.y + dy };
  }

  let nextX = current.x;
  let nextY = current.y;

  if (
    dx !== 0 &&
    canStandAt(current.x + dx, current.y, footBox, walkableArea, obstacles)
  ) {
    nextX = current.x + dx;
  }

  if (
    dy !== 0 &&
    canStandAt(nextX, current.y + dy, footBox, walkableArea, obstacles)
  ) {
    nextY = current.y + dy;
  }

  if (nextX !== current.x || nextY !== current.y) {
    return { x: nextX, y: nextY };
  }

  // Fallback scivolamento su bordi diagonali isometrici (rapporto ~2:1)
  const step = Math.hypot(dx, dy);
  const isoProbes: readonly Point2D[] =
    Math.abs(dy) >= Math.abs(dx)
      ? [
          { x: current.x + step * 0.7, y: current.y + Math.sign(dy) * step * 0.35 },
          { x: current.x - step * 0.7, y: current.y + Math.sign(dy) * step * 0.35 },
        ]
      : [
          { x: current.x + Math.sign(dx) * step * 0.7, y: current.y + step * 0.35 },
          { x: current.x + Math.sign(dx) * step * 0.7, y: current.y - step * 0.35 },
        ];

  for (const probe of isoProbes) {
    if (canStandAt(probe.x, probe.y, footBox, walkableArea, obstacles)) {
      return probe;
    }
  }

  return current;
}
