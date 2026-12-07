/**
 * ============================================================================
 * OMBRA SUL MOLO — Input tastiera (WASD / Frecce) e mappatura 8 direzioni
 * ============================================================================
 */

import type { Direction8 } from './types';

export interface MovementVector {
  readonly x: number;
  readonly y: number;
  readonly isMoving: boolean;
  readonly direction: Direction8 | null;
}

export interface InputCallbacks {
  readonly onToggleDebug?: () => void;
  readonly onToggleBrando?: () => void;
}

const PREVENT_SCROLL_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

/** Converte un vettore direzionale discreto `(rawX, rawY)` nella direzione 8-way. */
export function vectorToDirection8(rawX: number, rawY: number): Direction8 | null {
  if (rawX === 0 && rawY === 0) return null;
  if (rawX === 0 && rawY > 0) return 's';
  if (rawX > 0 && rawY > 0) return 'se';
  if (rawX > 0 && rawY === 0) return 'e';
  if (rawX > 0 && rawY < 0) return 'ne';
  if (rawX === 0 && rawY < 0) return 'n';
  if (rawX < 0 && rawY < 0) return 'nw';
  if (rawX < 0 && rawY === 0) return 'w';
  return 'sw';
}

/** Gestore tastiera pulito con cleanup automatico su blur della finestra. */
export class KeyboardInput {
  private readonly pressed = new Set<string>();
  private readonly handleKeyDown: (e: KeyboardEvent) => void;
  private readonly handleKeyUp: (e: KeyboardEvent) => void;
  private readonly handleBlur: () => void;

  constructor(callbacks: InputCallbacks = {}) {
    this.handleKeyDown = (event: KeyboardEvent) => {
      if (PREVENT_SCROLL_CODES.has(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        if (event.code === 'KeyC') callbacks.onToggleDebug?.();
        if (event.code === 'KeyB') callbacks.onToggleBrando?.();
      }
      this.pressed.add(event.code);
    };

    this.handleKeyUp = (event: KeyboardEvent) => {
      this.pressed.delete(event.code);
    };

    this.handleBlur = () => {
      this.pressed.clear();
    };

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  /** Restituisce il vettore di movimento normalizzato e la direzione 8-way corrente. */
  public getMovement(): MovementVector {
    const up = this.pressed.has('KeyW') || this.pressed.has('ArrowUp');
    const down = this.pressed.has('KeyS') || this.pressed.has('ArrowDown');
    const left = this.pressed.has('KeyA') || this.pressed.has('ArrowLeft');
    const right = this.pressed.has('KeyD') || this.pressed.has('ArrowRight');

    const rawX = (right ? 1 : 0) - (left ? 1 : 0);
    const rawY = (down ? 1 : 0) - (up ? 1 : 0);

    if (rawX === 0 && rawY === 0) {
      return { x: 0, y: 0, isMoving: false, direction: null };
    }

    const length = Math.hypot(rawX, rawY);
    return {
      x: rawX / length,
      y: rawY / length,
      isMoving: true,
      direction: vectorToDirection8(rawX, rawY),
    };
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.pressed.clear();
  }
}
