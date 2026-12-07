/**
 * ============================================================================
 * OMBRA SUL MOLO — Entry point del Playground della Taverna di Brando
 * ============================================================================
 * Demo leggera e completamente isolata per testare:
 * - pixel art nitida (`imageSmoothingEnabled = false`)
 * - movimento 8-direzioni di Krow con WASD / Frecce
 * - collisioni sul foot-box con scivolamento morbido
 * - depth sorting per quota piedi (`footY`) con NPC Brando di test
 * - overlay debug attivabile a caldo (`[C]`)
 */

import { loadTavernaAssets, type LoadedTavernaAssets } from './assetLoader';
import { renderDebugOverlay } from './debugOverlay';
import { KeyboardInput } from './input';
import { KrowController } from './playerController';
import { renderTavernaFrame } from './renderer';
import { TAVERNA_SCENE_CONFIG } from './tavernaSceneConfig';
import type { Point2D, RenderEntity } from './types';

async function bootstrapTavernaPlayground(): Promise<void> {
  const canvas = document.getElementById(
    'taverna-canvas'
  ) as HTMLCanvasElement | null;
  const debugBtn = document.getElementById(
    'toggle-debug'
  ) as HTMLButtonElement | null;
  const brandoBtn = document.getElementById(
    'toggle-brando'
  ) as HTMLButtonElement | null;
  const playerReadout = document.getElementById('player-readout');
  const mouseReadout = document.getElementById('mouse-readout');

  if (!canvas) {
    throw new Error('Elemento #taverna-canvas non trovato in playground.html.');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Impossibile inizializzare il contesto Canvas 2D.');
  }

  const config = TAVERNA_SCENE_CONFIG;
  canvas.width = config.width;
  canvas.height = config.height;

  let showDebug = false;
  let showBrandoNpc = true;
  let mousePos: Point2D | null = null;
  let brandoTimer = 0;
  let brandoFrameIndex = 0;

  const syncButtons = (): void => {
    debugBtn?.setAttribute('aria-pressed', String(showDebug));
    brandoBtn?.setAttribute('aria-pressed', String(showBrandoNpc));
  };

  const toggleDebug = (): void => {
    showDebug = !showDebug;
    syncButtons();
  };

  const toggleBrando = (): void => {
    showBrandoNpc = !showBrandoNpc;
    syncButtons();
  };

  debugBtn?.addEventListener('click', toggleDebug);
  brandoBtn?.addEventListener('click', toggleBrando);
  syncButtons();

  // Traccia le coordinate del cursore in spazio canvas (1024x571)
  canvas.addEventListener('mousemove', (event: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = ((event.clientX - rect.left) / rect.width) * config.width;
    const y = ((event.clientY - rect.top) / rect.height) * config.height;
    mousePos = { x, y };
    if (mouseReadout) {
      mouseReadout.textContent = `Mouse canvas: (${Math.round(x)}, ${Math.round(y)})`;
    }
  });

  canvas.addEventListener('mouseleave', () => {
    mousePos = null;
    if (mouseReadout) {
      mouseReadout.textContent =
        'Mouse canvas: — (attiva [C] per mappare vertici)';
    }
  });

  // Click in modalità debug: stampa in console il vertice pronto per tavernaSceneConfig.ts
  canvas.addEventListener('click', () => {
    if (!showDebug || !mousePos) return;
    console.info(
      `{ x: ${Math.round(mousePos.x)}, y: ${Math.round(mousePos.y)} },`
    );
  });

  const input = new KeyboardInput({
    onToggleDebug: toggleDebug,
    onToggleBrando: toggleBrando,
  });
  const krow = new KrowController(config);
  const assets: LoadedTavernaAssets = await loadTavernaAssets(config);

  let lastTimestamp = performance.now();

  const frameLoop = (now: number): void => {
    const dtSec = Math.min((now - lastTimestamp) / 1000, 0.05);
    lastTimestamp = now;

    // 1. Update Krow
    krow.update(dtSec, input.getMovement());

    // 2. Update animazione lenta di Brando NPC di test
    if (assets.brandoFrames.length > 1) {
      brandoTimer += dtSec;
      if (brandoTimer >= config.brandoNpc.frameDurationSec) {
        brandoTimer -= config.brandoNpc.frameDurationSec;
        brandoFrameIndex = (brandoFrameIndex + 1) % assets.brandoFrames.length;
      }
    }

    // 3. Costruisci elenco entità da ordinare per `footY`
    const entities: RenderEntity[] = [krow.toRenderEntity(assets.krow)];

    if (showBrandoNpc) {
      const brandoFrame = assets.brandoFrames[brandoFrameIndex] ?? null;
      entities.push({
        id: config.brandoNpc.id,
        label: config.brandoNpc.label,
        x: config.brandoNpc.position.x,
        footY: config.brandoNpc.position.y,
        footBox: config.brandoNpc.footBox,
        scale: config.brandoNpc.scale,
        bobOffsetY: 0,
        frame: brandoFrame,
        fallbackColor: '#4c7a49',
        fallbackWidth: 46,
        fallbackHeight: 88,
      });
    }

    // 4. Render scena con depth sorting + eventuale overlay debug
    renderTavernaFrame(ctx, config, assets.background, entities);

    if (showDebug) {
      renderDebugOverlay(ctx, config, entities, mousePos);
    }

    // 5. Aggiorna barra di stato
    if (playerReadout) {
      const snap = krow.getSnapshot();
      playerReadout.textContent = `Krow: (${Math.round(snap.x)}, ${Math.round(snap.y)}) | dir: ${snap.direction} | ${snap.isMoving ? 'walk' : 'idle'}`;
    }

    requestAnimationFrame(frameLoop);
  };

  requestAnimationFrame(frameLoop);
}

void bootstrapTavernaPlayground();
