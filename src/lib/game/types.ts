import type { ArtStyle, GamePhysics, GameTheme, Template } from '@/lib/presets';

export type { ArtStyle, GamePhysics, GameTheme, Template };

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'solid' | 'trampoline';
}

export interface GameSpec {
  slug: string;
  title: string;
  prompt: string;
  template: Template;
  artStyle: ArtStyle;
  theme: GameTheme;
  physics: GamePhysics;
  customPlatforms: Platform[];
  /** Hoja horizontal de 4 poses (RGBA PNG data URL) opcional: pintor 16×16, subida o Nano Banana 3 */
  sheetDataUrl?: string | null;
  /** Nombre del creador mostrado en la galería */
  creator?: string;
  /** Hojas por acción (PNG data URL, tira horizontal de celdas 64×64): sustituyen a los sprites procedurales */
  sheets?: SlotSheets;
  /** Silueta del héroe procedural */
  heroArchetype?: HeroArchetype;
  /** Semilla de variación de sprites (enemigo, regeneración aleatoria) */
  spriteSeed?: number;
}

export type SheetSlot = 'heroIdle' | 'heroRun' | 'heroJump' | 'heroAttack' | 'vfx' | 'enemy' | 'item' | 'bg' | 'platform' | 'bgMid' | 'boss';
export type SlotSheets = Partial<Record<SheetSlot, string>>;

export type HeroArchetype = 'samurai' | 'mecha' | 'witch' | 'frog' | 'ghost' | 'pirate';

export interface GhostFrame {
  x: number;
  y: number;
  facing: number;
}

export interface Player {
  x: number; y: number; vx: number; vy: number; w: number; h: number;
  grounded: boolean; facing: number;
  attackTimer: number; invulnTimer: number; dashTimer: number; dashCooldown: number;
}

export interface Entity { x: number; y: number; w: number; h: number; vx?: number; vy?: number }
export interface Enemy extends Entity { vx: number; vy: number; dead?: boolean }
export interface Item extends Entity { collected?: boolean }
export interface Projectile { x: number; y: number; vx: number; vy: number; life: number }
export interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string }
export interface FloatingText { x: number; y: number; text: string; color: string; life: number }
export interface Afterimage { x: number; y: number; facing: number; life: number }
export interface Boss extends Entity { vx: number; vy: number; hp: number; maxHp: number; phaseTimer: number; hitCooldown: number }

export interface Upgrades {
  tripleShot: boolean;
  orbitalOrbs: number;
  giantSlash: boolean;
  magnetRange: number;
}

export interface SpriteSet {
  heroIdle: HTMLCanvasElement[];
  heroRun: HTMLCanvasElement[];
  heroJump: HTMLCanvasElement[];
  heroAttack: HTMLCanvasElement[];
  vfxFrames: HTMLCanvasElement[];
  enemyFrames: HTMLCanvasElement[];
  itemCanvas: HTMLCanvasElement | null;
  /** Fondo del escenario (opcional; si falta se pinta el degradado del tema) */
  bgCanvas?: HTMLCanvasElement | null;
  /** Textura de plataforma/suelo (opcional) */
  platCanvas?: HTMLCanvasElement | null;
  /** Capa media del parallax (con alfa) */
  midBgCanvas?: HTMLCanvasElement | null;
  /** Jefe colosal (Boss Arena); si falta se usa el enemigo */
  bossCanvas?: HTMLCanvasElement | null;
}

export interface HudState {
  hp: number;
  maxHp: number;
  score: number;
  best: number;
  level: number;
  xpPct: number;
  phaseLabel: string;
  combo: number;
  dashReady: boolean;
}

export interface RogueCard {
  id: string;
  title: string;
  desc: string;
  tag: string;
}
