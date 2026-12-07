/**
 * ============================================================================
 * OMBRA SUL MOLO — Controller di movimento e animazione 8-direzioni di Krow
 * ============================================================================
 */

import type { LoadedCharacterFrames } from './assetLoader';
import { resolveMovement } from './collision';
import type { MovementVector } from './input';
import type {
  Direction8,
  Point2D,
  RenderEntity,
  TavernaSceneConfig,
} from './types';

export interface PlayerSnapshot {
  readonly x: number;
  readonly y: number;
  readonly direction: Direction8;
  readonly isMoving: boolean;
}

export class KrowController {
  private readonly config: TavernaSceneConfig;
  private position: Point2D;
  private direction: Direction8;
  private isMoving = false;
  private animTimer = 0;
  private walkStrideActive = false;

  constructor(config: TavernaSceneConfig) {
    this.config = config;
    this.position = { ...config.spawn };
    this.direction = config.initialDirection;
  }

  /** Aggiorna posizione, collisioni, direzione e ciclo passo di Krow. */
  public update(dtSec: number, movement: MovementVector): void {
    if (movement.direction !== null) {
      this.direction = movement.direction;
    }

    if (!movement.isMoving) {
      this.isMoving = false;
      this.animTimer = 0;
      this.walkStrideActive = false;
      return;
    }

    const dx = movement.x * this.config.walkSpeedPxPerSec * dtSec;
    const dy = movement.y * this.config.walkSpeedPxPerSec * dtSec;

    const nextPos = resolveMovement(
      this.position,
      dx,
      dy,
      this.config.playerFootBox,
      this.config.walkableArea,
      this.config.obstacles
    );

    const actuallyMoved =
      Math.hypot(nextPos.x - this.position.x, nextPos.y - this.position.y) >
      0.01;

    this.position = nextPos;
    this.isMoving = actuallyMoved;

    if (actuallyMoved) {
      this.animTimer += dtSec;
      if (this.animTimer >= this.config.walkStepDurationSec) {
        this.animTimer -= this.config.walkStepDurationSec;
        this.walkStrideActive = !this.walkStrideActive;
      }
    } else {
      this.animTimer = 0;
      this.walkStrideActive = false;
    }
  }

  public getSnapshot(): PlayerSnapshot {
    return {
      x: this.position.x,
      y: this.position.y,
      direction: this.direction,
      isMoving: this.isMoving,
    };
  }

  /** Costruisce l'entità renderizzabile di Krow per il depth sorting su `footY`. */
  public toRenderEntity(frames: LoadedCharacterFrames | null): RenderEntity {
    const activeFrame = frames
      ? this.isMoving && this.walkStrideActive
        ? frames.walk[this.direction]
        : frames.idle[this.direction]
      : null;

    return {
      id: 'krow_player',
      label: `Krow (${this.direction})`,
      x: this.position.x,
      footY: this.position.y,
      footBox: this.config.playerFootBox,
      scale: this.config.krowSheet.scale,
      bobOffsetY: this.isMoving && this.walkStrideActive ? -2 : 0,
      frame: activeFrame,
      fallbackColor: '#7a6f5d',
      fallbackWidth: 44,
      fallbackHeight: 88,
    };
  }
}
