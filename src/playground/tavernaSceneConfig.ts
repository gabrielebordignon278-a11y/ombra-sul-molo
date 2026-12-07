/**
 * ============================================================================
 * OMBRA SUL MOLO — Configurazione della scena "Taverna di Brando" (1024x571)
 * ============================================================================
 * Le coordinate dei frame di `krow_sheet.jpg` e `brando_sheet.jpg` sono state
 * misurate esattamente sugli asset in `public/assets/taverna/`.
 *
 * I poligoni di collisione possono essere rifiniti in tempo reale attivando
 * l'overlay di debug con il tasto [C] (mostra aree e coordinate del mouse).
 */

import type { TavernaSceneConfig } from './types';

export const TAVERNA_SCENE_CONFIG: TavernaSceneConfig = {
  width: 1024,
  height: 571,
  backgroundSrc: '/assets/taverna/taverna_bg.jpg',

  // Krow parte nella corsia illuminata tra il bancone e il tavolo centrale
  spawn: { x: 432, y: 392 },
  initialDirection: 'se',
  walkSpeedPxPerSec: 155,
  walkStepDurationSec: 0.16,
  playerFootBox: {
    halfWidth: 16,
    halfHeight: 7,
  },

  // Perimetro del pavimento calpestabile (stanza isometrica 1024x571)
  walkableArea: [
    { x: 245, y: 424 }, // estremità sinistra davanti agli sgabelli del bancone
    { x: 430, y: 318 }, // fine bancone verso la stufa
    { x: 486, y: 288 }, // davanti alla stufa a legna
    { x: 548, y: 262 }, // base della scala in legno
    { x: 604, y: 286 }, // spigolo alto-destro
    { x: 830, y: 382 }, // ingresso davanti alla porta e tappetino
    { x: 512, y: 544 }, // angolo inferiore del pavimento
    { x: 342, y: 468 }, // lato botti in basso a sinistra
  ],

  // Ostacoli principali sul pavimento (solo l'impronta a terra, così Krow
  // può camminare dietro gli schienali/piani dei tavoli)
  obstacles: [
    {
      id: 'tavolo_centrale',
      label: 'Tavolo carte centrale',
      polygon: [
        { x: 492, y: 342 },
        { x: 562, y: 314 },
        { x: 616, y: 350 },
        { x: 548, y: 390 },
      ],
    },
    {
      id: 'tavolo_primo_piano',
      label: 'Tavolo basso-sinistra',
      polygon: [
        { x: 420, y: 454 },
        { x: 504, y: 422 },
        { x: 568, y: 460 },
        { x: 488, y: 500 },
      ],
    },
    {
      id: 'tavolo_bulldog',
      label: 'Tavolo Il Bulldog',
      polygon: [
        { x: 618, y: 400 },
        { x: 694, y: 368 },
        { x: 758, y: 406 },
        { x: 682, y: 448 },
      ],
    },
    {
      id: 'tavolo_alto_destra',
      label: 'Tavolo finestre',
      polygon: [
        { x: 616, y: 286 },
        { x: 686, y: 266 },
        { x: 756, y: 306 },
        { x: 684, y: 338 },
      ],
    },
  ],

  // Spritesheet 8 direzioni di Krow (misurato su 1024x571, bg ~(41,40,38))
  krowSheet: {
    src: '/assets/taverna/krow_sheet.jpg',
    bgTolerance: 30,
    scale: 0.78,
    idle: {
      s: { sx: 43, sy: 77, sw: 86, sh: 130 },
      se: { sx: 153, sy: 77, sw: 99, sh: 130 },
      e: { sx: 275, sy: 77, sw: 101, sh: 130 },
      ne: { sx: 401, sy: 77, sw: 91, sh: 130 },
      n: { sx: 531, sy: 77, sw: 80, sh: 130 },
      nw: { sx: 653, sy: 77, sw: 90, sh: 130 },
      w: { sx: 768, sy: 77, sw: 104, sh: 130 },
      sw: { sx: 892, sy: 77, sw: 101, sh: 130 },
    },
    walk: {
      s: { sx: 34, sy: 239, sw: 101, sh: 128 },
      se: { sx: 156, sy: 239, sw: 102, sh: 128 },
      e: { sx: 279, sy: 239, sw: 101, sh: 128 },
      ne: { sx: 401, sy: 239, sw: 101, sh: 128 },
      n: { sx: 531, sy: 239, sw: 80, sh: 128 },
      nw: { sx: 647, sy: 239, sw: 99, sh: 128 },
      w: { sx: 769, sy: 239, sw: 98, sh: 128 },
      sw: { sx: 888, sy: 239, sw: 102, sh: 128 },
    },
  },

  // NPC Brando animato sulla corsia per testare subito il depth sorting (Y-sort)
  // Attivabile/disattivabile con il tasto [B].
  brandoNpc: {
    id: 'brando_npc',
    label: 'Brando (test depth sorting)',
    src: '/assets/taverna/brando_sheet.jpg',
    bgTolerance: 30,
    scale: 0.78,
    position: { x: 586, y: 418 },
    footBox: {
      halfWidth: 18,
      halfHeight: 8,
    },
    // Alterna due pose dalla riga "ACTION & BARTENDING" (pulisce boccale / porge birra)
    frames: [
      { sx: 51, sy: 408, sw: 86, sh: 130 },
      { sx: 177, sy: 408, sw: 122, sh: 130 },
    ],
    frameDurationSec: 0.75,
  },
};
