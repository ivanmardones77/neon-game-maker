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
  /** Silueta del héroe procedural */
  heroArchetype?: HeroArchetype;
  /** Semilla de variación de sprites (enemigo, regeneración aleatoria) */
  spriteSeed?: number;
}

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
  heroFrames: HTMLCanvasElement[];
  enemyFrames: HTMLCanvasElement[];
  itemCanvas: HTMLCanvasElement | null;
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
