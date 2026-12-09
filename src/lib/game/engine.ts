import { CONTROL_HINTS } from '@/lib/presets';
import { proceduralBgm, soundSynth } from './audio';
import { ROGUELITE_CARDS } from './cards';
import type {
  Afterimage, Boss, Enemy, FloatingText, GameSpec, GhostFrame, HudState, Item, Particle,
  Platform, Player, Projectile, RogueCard, SpriteSet, Upgrades
} from './types';

export interface EngineCallbacks {
  onHud?: (hud: HudState) => void;
  onLevelUp?: (cards: RogueCard[]) => void;
  onGameOver?: (score: number, ghost: GhostFrame[]) => void;
  onPlatformAdded?: (p: Platform) => void;
  onEditorMode?: (on: boolean) => void;
}

interface Rect { x: number; y: number; w: number; h: number }

const PHASE_LABELS: Record<number, string> = {
  1: 'FASE 1 · ALBA',
  2: 'FASE 2 · ECLIPSE',
  3: 'FASE 3 · FRENESÍ'
};

function rectsOverlap(a: Rect, b: Rect) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function newPlayer(x: number, y: number, grounded: boolean): Player {
  return { x, y, vx: 0, vy: 0, w: 42, h: 46, grounded, facing: 1, attackTimer: 0, invulnTimer: 0, dashTimer: 0, dashCooldown: 0 };
}

/**
 * Motor jugable 60 FPS (plataformas, survivor 360°, runner y boss arena) con roguelite,
 * combo, hitstop, dash, editor visual [E], ghost replay y audio procedural.
 * Port del motor de nanoarcade_3_neon_instant_game_maker.html sin acceso al DOM:
 * la UI de React se entera por callbacks.
 */
export class GameEngine {
  spec: GameSpec;
  sprites: SpriteSet = { heroIdle: [], heroRun: [], heroJump: [], heroAttack: [], vfxFrames: [], enemyFrames: [], itemCanvas: null };
  cb: EngineCallbacks;

  keys: Record<string, boolean> = {};
  editorMode = false;
  /** false = bloquea la tecla [E] y el editor visual (sala pública) */
  editable = true;
  editorBrush: 'platform' | 'trampoline' = 'platform';
  private editorDrag: { x: number; y: number; curX: number; curY: number } | null = null;
  private bestGhostFrames: GhostFrame[] = [];

  // Estado de partida
  score = 0;
  bestScore = 0;
  private xp = 0;
  private xpToNext = 300;
  private level = 1;
  private phase = 1;
  private paused = false;
  private upgrades: Upgrades = { tripleShot: false, orbitalOrbs: 0, giantSlash: false, magnetRange: 0 };
  private combo = 1;
  private comboTimer = 0;
  private hp = 3;
  private maxHp = 3;
  private over = false;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private animTime = 0;
  private spawnTimer = 0;
  private autoShootTimer = 0;
  private ghostRecordTimer = 0;
  private currentGhostFrames: GhostFrame[] = [];
  private player: Player = newPlayer(160, 240, false);
  private afterimages: Afterimage[] = [];
  private floatingTexts: FloatingText[] = [];
  private boss: Boss | null = null;
  private platforms: Platform[] = [];
  private enemies: Enemy[] = [];
  private items: Item[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];

  private canvas: HTMLCanvasElement | null = null;
  private raf = 0;
  private lastTs = 0;
  private lastHudKey = '';
  private detach: (() => void) | null = null;

  constructor(spec: GameSpec, cb: EngineCallbacks = {}) {
    this.spec = spec;
    this.cb = cb;
    proceduralBgm.setSeedFromPrompt(spec.prompt);
    this.resetMatch();
  }

  // ---------------------------------------------------------------- ciclo de vida

  attach(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    const typing = () => {
      const tag = document.activeElement?.tagName;
      return tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT';
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (typing()) return;
      this.keys[e.code] = true;
      const isJump = e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp';
      if (isJump && this.spec.template !== 'survivor') {
        e.preventDefault();
        this.jump();
      } else if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'KeyJ' || e.code === 'KeyZ') this.attack();
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK') this.dash();
      if (e.code === 'KeyE' && this.editable) this.setEditorMode(!this.editorMode);
    };
    const onKeyUp = (e: KeyboardEvent) => { this.keys[e.code] = false; };

    const localPos = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: Math.round(e.clientX - r.left), y: Math.round(e.clientY - r.top) };
    };
    const onMouseDown = (e: MouseEvent) => {
      if (this.editorMode) {
        const { x, y } = localPos(e);
        this.editorDrag = { x, y, curX: x + 90, curY: y + 16 };
        return;
      }
      if (this.spec.template === 'runner') this.jump();
      else this.attack();
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!this.editorMode || !this.editorDrag) return;
      const { x, y } = localPos(e);
      this.editorDrag.curX = x;
      this.editorDrag.curY = y;
    };
    const onMouseUp = () => {
      if (!this.editorMode || !this.editorDrag) return;
      const ds = this.editorDrag;
      const plat: Platform = {
        x: Math.min(ds.x, ds.curX),
        y: Math.min(ds.y, ds.curY),
        w: Math.max(48, Math.abs(ds.curX - ds.x)),
        h: 16,
        kind: this.editorBrush === 'trampoline' ? 'trampoline' : 'solid'
      };
      this.platforms.push(plat);
      this.editorDrag = null;
      this.cb.onPlatformAdded?.(plat);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    this.detach = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    this.lastTs = 0;
    const loop = (ts: number) => {
      this.frame(ts);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.detach?.();
    this.detach = null;
    this.canvas = null;
  }

  // ---------------------------------------------------------------- configuración

  setSpec(spec: GameSpec, opts: { reset?: boolean } = {}) {
    const promptChanged = spec.prompt !== this.spec.prompt;
    this.spec = spec;
    if (promptChanged) proceduralBgm.setSeedFromPrompt(spec.prompt);
    if (opts.reset) this.resetMatch();
  }

  setSprites(sprites: SpriteSet) { this.sprites = sprites; }
  setGhost(frames: GhostFrame[]) { this.bestGhostFrames = frames; }
  setBestScore(v: number) { this.bestScore = Math.max(this.bestScore, v); this.emitHud(true); }

  setEditorMode(on: boolean) {
    this.editorMode = on;
    if (!on) this.editorDrag = null;
    this.cb.onEditorMode?.(on);
  }
  setEditorBrush(b: 'platform' | 'trampoline') { this.editorBrush = b; }
  setKey(code: string, down: boolean) { this.keys[code] = down; }

  get controlsHint() { return CONTROL_HINTS[this.spec.template]; }

  // ---------------------------------------------------------------- partida

  resetMatch() {
    if (this.currentGhostFrames.length > 10 && this.score >= this.bestScore) {
      this.bestGhostFrames = [...this.currentGhostFrames];
    }
    this.score = 0;
    this.xp = 0;
    this.xpToNext = 300;
    this.level = 1;
    this.phase = 1;
    this.paused = false;
    this.upgrades = { tripleShot: false, orbitalOrbs: 0, giantSlash: false, magnetRange: 0 };
    this.combo = 1;
    this.comboTimer = 0;
    this.maxHp = 3;
    this.hp = this.maxHp;
    this.over = false;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.spawnTimer = 0.4;
    this.autoShootTimer = 0;
    this.ghostRecordTimer = 0;
    this.animTime = 0;
    this.currentGhostFrames = [];
    this.enemies = [];
    this.items = [];
    this.projectiles = [];
    this.particles = [];
    this.afterimages = [];
    this.floatingTexts = [];
    this.boss = null;

    const tpl = this.spec.template;
    const custom = (this.spec.customPlatforms || []).map(cp => ({ ...cp }));
    if (tpl === 'platformer') {
      this.player = newPlayer(140, 240, false);
      this.platforms = [
        { x: 0, y: 330, w: 960, h: 70, kind: 'solid' },
        { x: 150, y: 245, w: 170, h: 16, kind: 'solid' },
        { x: 430, y: 205, w: 190, h: 16, kind: 'solid' },
        { x: 670, y: 260, w: 170, h: 16, kind: 'solid' },
        ...custom
      ];
    } else if (tpl === 'runner') {
      this.player = newPlayer(130, 270, true);
      this.platforms = [{ x: 0, y: 330, w: 960, h: 70, kind: 'solid' }, ...custom];
    } else if (tpl === 'boss_arena') {
      this.player = newPlayer(160, 270, true);
      this.platforms = [
        { x: 0, y: 330, w: 960, h: 70, kind: 'solid' },
        { x: 120, y: 235, w: 150, h: 14, kind: 'solid' },
        { x: 540, y: 235, w: 150, h: 14, kind: 'solid' },
        ...custom
      ];
      this.boss = { x: 580, y: 210, vx: -90, vy: 0, w: 112, h: 118, hp: 18, maxHp: 18, phaseTimer: 0, hitCooldown: 0 };
    } else {
      this.player = newPlayer(420, 190, true);
      this.platforms = [...custom];
    }
    this.emitHud(true);
  }

  jump() {
    if (this.over || this.paused || this.editorMode || this.spec.template === 'survivor') return;
    const p = this.player;
    if (p.grounded) {
      p.vy = -this.spec.physics.jumpForce;
      p.grounded = false;
      soundSynth.playJump();
      this.spawnParticles(p.x + 21, p.y + 44, this.spec.theme.accent, 6);
    }
  }

  dash() {
    const p = this.player;
    if (this.over || this.paused || this.editorMode || p.dashCooldown > 0) return;
    p.dashTimer = 0.16;
    p.dashCooldown = 0.65;
    p.invulnTimer = Math.max(p.invulnTimer, 0.22);
    soundSynth.playDash();
    this.spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.5, '#22d3ee', 8);
  }

  attack() {
    if (this.over || this.paused || this.editorMode) return;
    const p = this.player;
    p.attackTimer = 0.18;
    soundSynth.playSlash();
    if (this.spec.template === 'survivor') {
      const ang = p.facing > 0 ? 0 : Math.PI;
      this.projectiles.push({ x: p.x + 21, y: p.y + 22, vx: Math.cos(ang) * 460, vy: Math.sin(ang) * 460, life: 1.1 });
    }
  }

  pickCard(id: string) {
    const card = ROGUELITE_CARDS.find(c => c.id === id);
    if (card) {
      card.apply({
        upgrades: this.upgrades,
        heal: () => { this.maxHp += 1; this.hp = this.maxHp; }
      });
    }
    this.paused = false;
    this.spawnParticles(this.player.x + 21, this.player.y + 23, '#38bdf8', 18);
    this.emitHud(true);
  }

  private openLevelUpDraft() {
    this.paused = true;
    soundSynth.playPowerup();
    const pool = [...ROGUELITE_CARDS].sort(() => Math.random() - 0.5).slice(0, 3);
    this.cb.onLevelUp?.(pool.map(({ id, title, desc, tag }) => ({ id, title, desc, tag })));
  }

  private gainExperience(amount: number) {
    this.xp += amount;
    if (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = Math.round(this.xpToNext * 1.35);
      this.openLevelUpDraft();
    }
  }

  private spawnParticles(x: number, y: number, color: string, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 190;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        life: 0.35 + Math.random() * 0.25,
        color
      });
    }
  }

  private addFloatingScore(x: number, y: number, text: string, color = '#fde047') {
    this.floatingTexts.push({ x, y, text, color, life: 0.85 });
  }

  private registerComboHit(basePoints: number, x: number, y: number, color = '#fde047') {
    this.combo = this.comboTimer > 0 ? Math.min(8, this.combo + 1) : 1;
    this.comboTimer = 2.4;
    const gained = basePoints * this.combo;
    this.score += gained;
    this.gainExperience(basePoints);
    soundSynth.playCoin(this.combo);
    this.addFloatingScore(x, y, this.combo > 1 ? `+${gained} (×${this.combo})` : `+${gained}`, color);

    const newPhase = this.score >= 2500 ? 3 : this.score >= 1000 ? 2 : 1;
    if (newPhase !== this.phase) {
      this.phase = newPhase;
      this.addFloatingScore(this.player.x + 20, this.player.y - 24, `¡${PHASE_LABELS[newPhase]}!`, '#c084fc');
    }
  }

  private hurtPlayer(invuln: number, shake: number) {
    this.hp -= 1;
    this.player.invulnTimer = invuln;
    this.shakeTimer = shake;
    soundSynth.playHurt();
    if (this.hp <= 0) this.endMatch();
  }

  private endMatch() {
    this.over = true;
    this.emitHud(true);
    this.cb.onGameOver?.(this.score, this.currentGhostFrames.slice(-600));
  }

  // ---------------------------------------------------------------- HUD

  getHud(): HudState {
    return {
      hp: Math.max(0, this.hp),
      maxHp: this.maxHp,
      score: this.score,
      best: this.bestScore,
      level: this.level,
      xpPct: Math.min(100, Math.round((this.xp / this.xpToNext) * 100)),
      phaseLabel: PHASE_LABELS[this.phase],
      combo: this.combo > 1 && this.comboTimer > 0 ? this.combo : 1,
      dashReady: this.player.dashCooldown <= 0
    };
  }

  private emitHud(force = false) {
    if (!this.cb.onHud) return;
    const h = this.getHud();
    const key = `${h.hp}|${h.maxHp}|${h.score}|${h.best}|${h.level}|${h.xpPct}|${h.phaseLabel}|${h.combo}|${h.dashReady}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.cb.onHud(h);
  }

  // ---------------------------------------------------------------- bucle

  private frame(ts: number) {
    const canvas = this.canvas;
    if (!canvas) return;
    if (!this.lastTs) this.lastTs = ts;
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;

    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      if (canvas.width !== Math.round(rect.width) || canvas.height !== Math.round(rect.height)) {
        canvas.width = Math.round(rect.width);
        canvas.height = Math.round(rect.height);
      }
      this.update(dt, canvas.width, canvas.height);
      this.render(canvas);
      this.emitHud();
    }
  }

  update(dt: number, canvasW: number, canvasH: number) {
    if (this.over || this.paused || this.editorMode) return;

    proceduralBgm.update(dt, this.hp === 1 || this.phase >= 3);
    this.animTime += dt;
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    const p = this.player;
    const phys = this.spec.physics;
    const tpl = this.spec.template;
    const theme = this.spec.theme;

    this.ghostRecordTimer += dt;
    if (this.ghostRecordTimer >= 0.08) {
      this.ghostRecordTimer = 0;
      this.currentGhostFrames.push({ x: Math.round(p.x), y: Math.round(p.y), facing: p.facing });
    }

    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.combo = 1;
    }
    if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      this.afterimages.push({ x: p.x, y: p.y, facing: p.facing, life: 0.22 });
    }
    this.afterimages.forEach(ai => { ai.life -= dt; });
    this.afterimages = this.afterimages.filter(ai => ai.life > 0);
    this.floatingTexts.forEach(ft => { ft.y -= 34 * dt; ft.life -= dt; });
    this.floatingTexts = this.floatingTexts.filter(ft => ft.life > 0);

    const k = this.keys;
    const left = k['ArrowLeft'] || k['KeyA'];
    const right = k['ArrowRight'] || k['KeyD'];
    const up = k['ArrowUp'] || k['KeyW'];
    const down = k['ArrowDown'] || k['KeyS'];
    const dashMult = p.dashTimer > 0 ? 2.45 : 1.0;

    const landOnPlatforms = (prevBottom: number, particles: boolean) => {
      this.platforms.forEach(plat => {
        if (p.vy >= 0 && prevBottom <= plat.y + 10 && p.y + p.h >= plat.y && p.x + p.w > plat.x && p.x < plat.x + plat.w) {
          p.y = plat.y - p.h;
          if (plat.kind === 'trampoline') {
            p.vy = -phys.jumpForce * 1.48;
            p.grounded = false;
            soundSynth.playJump();
            if (particles) this.spawnParticles(p.x + p.w * 0.5, plat.y, '#34d399', 10);
          } else {
            p.vy = 0;
            p.grounded = true;
          }
        }
      });
    };

    if (tpl === 'platformer' || tpl === 'boss_arena') {
      p.vx = ((right ? 1 : 0) - (left ? 1 : 0)) * phys.moveSpeed * dashMult;
      if (p.dashTimer > 0 && p.vx === 0) p.vx = p.facing * phys.moveSpeed * dashMult;
      if (p.vx !== 0) p.facing = p.vx > 0 ? 1 : -1;
      p.vy += phys.gravity * dt;

      const prevBottom = p.y + p.h;
      p.x = Math.max(10, Math.min(canvasW - p.w - 10, p.x + p.vx * dt));
      p.y += p.vy * dt;
      p.grounded = false;
      landOnPlatforms(prevBottom, true);
    } else if (tpl === 'runner') {
      p.facing = 1;
      p.vy += phys.gravity * dt;
      const prevBottom = p.y + p.h;
      p.y += p.vy * dt;
      p.grounded = false;
      landOnPlatforms(prevBottom, false);
      this.score += Math.round(dt * 45);
    } else {
      let mx = (right ? 1 : 0) - (left ? 1 : 0);
      const my = (down ? 1 : 0) - (up ? 1 : 0);
      if (mx === 0 && my === 0 && p.dashTimer > 0) mx = p.facing;
      const len = Math.hypot(mx, my) || 1;
      p.vx = (mx / len) * phys.moveSpeed * dashMult;
      p.vy = (my / len) * phys.moveSpeed * dashMult;
      if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
      p.x = Math.max(12, Math.min(canvasW - p.w - 12, p.x + p.vx * dt));
      p.y = Math.max(12, Math.min(canvasH - p.h - 12, p.y + p.vy * dt));

      this.autoShootTimer -= dt;
      if (this.autoShootTimer <= 0 && (this.enemies.length > 0 || this.upgrades.tripleShot)) {
        this.autoShootTimer = this.upgrades.tripleShot ? 0.36 : 0.45;
        let baseAng = p.facing > 0 ? 0 : Math.PI;
        if (this.enemies.length > 0) {
          let nearest = this.enemies[0];
          let bestDist = Infinity;
          this.enemies.forEach(en => {
            const d = Math.hypot(en.x - p.x, en.y - p.y);
            if (d < bestDist) { bestDist = d; nearest = en; }
          });
          baseAng = Math.atan2(nearest.y - p.y, nearest.x - p.x);
        }
        const angles = this.upgrades.tripleShot ? [baseAng - 0.24, baseAng, baseAng + 0.24] : [baseAng];
        angles.forEach(ang => {
          this.projectiles.push({ x: p.x + p.w * 0.5, y: p.y + p.h * 0.5, vx: Math.cos(ang) * 440, vy: Math.sin(ang) * 440, life: 1.2 });
        });
      }
    }

    if (tpl !== 'survivor' && this.upgrades.tripleShot) {
      this.autoShootTimer -= dt;
      if (this.autoShootTimer <= 0) {
        this.autoShootTimer = 0.52;
        const baseAng = p.facing > 0 ? 0 : Math.PI;
        [-0.2, 0, 0.2].forEach(off => {
          const ang = baseAng + off;
          this.projectiles.push({ x: p.x + p.w * 0.5, y: p.y + p.h * 0.5, vx: Math.cos(ang) * 460, vy: Math.sin(ang) * 460, life: 1.0 });
        });
      }
    }

    // Oleadas de enemigos e ítems
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const phaseMult = this.phase === 3 ? 0.65 : this.phase === 2 ? 0.82 : 1.0;
      this.spawnTimer = phys.spawnInterval * phaseMult;
      if (tpl === 'platformer') {
        const fromRight = Math.random() > 0.35;
        const isFlyer = this.phase >= 2 && Math.random() > 0.6;
        this.enemies.push({
          x: fromRight ? canvasW + 20 : -30,
          y: isFlyer ? 195 + Math.random() * 60 : 294,
          vx: (fromRight ? -1 : 1) * (95 + Math.random() * 65) * (isFlyer ? 1.25 : 1),
          vy: 0, w: 36, h: 36
        });
        if (Math.random() > 0.35) {
          this.items.push({ x: 140 + Math.random() * (canvasW - 280), y: 150 + Math.random() * 140, w: 26, h: 26 });
        }
      } else if (tpl === 'runner') {
        this.enemies.push({ x: canvasW + 20, y: 294, vx: -phys.moveSpeed * 1.15, vy: 0, w: 36, h: 36 });
        if (Math.random() > 0.3) {
          this.items.push({ x: canvasW + 120, y: 195 + Math.random() * 75, w: 26, h: 26 });
        }
      } else if (tpl === 'boss_arena') {
        if (Math.random() > 0.45) {
          this.items.push({ x: 110 + Math.random() * (canvasW - 220), y: 170 + Math.random() * 110, w: 26, h: 26 });
        }
      } else {
        const side = Math.floor(Math.random() * 4);
        const ex = side === 0 ? -24 : side === 1 ? canvasW + 24 : Math.random() * canvasW;
        const ey = side === 2 ? -24 : side === 3 ? canvasH + 24 : Math.random() * canvasH;
        this.enemies.push({ x: ex, y: ey, vx: 0, vy: 0, w: 34, h: 34 });
      }
    }

    // Proyectiles
    this.projectiles.forEach(pr => { pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt; });
    this.projectiles = this.projectiles.filter(pr => pr.life > 0);

    // Caja del corte Smear
    const reach = this.upgrades.giantSlash ? 96 : 58;
    const slashBox: Rect | null = p.attackTimer > 0 ? {
      x: p.facing > 0 ? p.x + p.w * 0.5 : p.x - (reach - 16),
      y: p.y - (this.upgrades.giantSlash ? 18 : 6),
      w: reach,
      h: p.h + (this.upgrades.giantSlash ? 28 : 12)
    } : null;

    // Orbes orbitales
    const orbitalPoints: { x: number; y: number }[] = [];
    for (let oi = 0; oi < this.upgrades.orbitalOrbs; oi++) {
      const ang = this.animTime * 4.5 + (oi / this.upgrades.orbitalOrbs) * Math.PI * 2;
      orbitalPoints.push({ x: p.x + p.w * 0.5 + Math.cos(ang) * 46, y: p.y + p.h * 0.5 + Math.sin(ang) * 46 });
    }

    // Coloso de Boss Arena
    if (tpl === 'boss_arena' && this.boss) {
      const b = this.boss;
      b.phaseTimer += dt;
      if (b.hitCooldown > 0) b.hitCooldown = Math.max(0, b.hitCooldown - dt);
      b.x += b.vx * dt;
      if (b.x < 80) { b.x = 80; b.vx = Math.abs(b.vx); }
      if (b.x + b.w > canvasW - 80) { b.x = canvasW - 80 - b.w; b.vx = -Math.abs(b.vx); }
      b.y = 212 + Math.sin(b.phaseTimer * 3.2) * 14;

      if (slashBox && b.hitCooldown <= 0 && rectsOverlap(slashBox, b)) {
        b.hp -= this.upgrades.giantSlash ? 2 : 1;
        b.hitCooldown = 0.24;
        this.hitstopTimer = phys.hitstopMs / 1000;
        this.shakeTimer = 0.14;
        this.registerComboHit(150, b.x + b.w * 0.5, b.y, '#fbbf24');
        this.spawnParticles(b.x + b.w * 0.5, b.y + b.h * 0.5, '#fbbf24', 16);
        if (b.hp <= 0) {
          b.maxHp += 8;
          b.hp = b.maxHp;
          b.vx *= 1.18;
          this.registerComboHit(500, b.x + b.w * 0.5, b.y - 16, '#34d399');
        }
      }

      if (rectsOverlap(p, b) && p.invulnTimer <= 0) this.hurtPlayer(1.05, 0.18);
    }

    // Enemigos y colisiones
    this.enemies.forEach(en => {
      if (tpl === 'survivor') {
        const ang = Math.atan2(p.y - en.y, p.x - en.x);
        en.x += Math.cos(ang) * 95 * dt;
        en.y += Math.sin(ang) * 95 * dt;
      } else {
        en.x += en.vx * dt;
      }

      if (slashBox && rectsOverlap(slashBox, en)) {
        en.dead = true;
        this.hitstopTimer = phys.hitstopMs / 1000;
        this.shakeTimer = 0.12;
        this.registerComboHit(100, en.x + 12, en.y - 6, theme.accent);
        this.spawnParticles(en.x + 18, en.y + 18, theme.enemyPrimary, 12);
      }

      this.projectiles.forEach(pr => {
        if (!en.dead && Math.hypot(pr.x - (en.x + 18), pr.y - (en.y + 18)) < 24) {
          en.dead = true;
          pr.life = 0;
          this.hitstopTimer = phys.hitstopMs / 1000;
          this.registerComboHit(80, en.x + 12, en.y - 6, theme.accent);
          this.spawnParticles(en.x + 18, en.y + 18, theme.accent, 10);
        }
      });

      orbitalPoints.forEach(op => {
        if (!en.dead && Math.hypot(op.x - (en.x + 18), op.y - (en.y + 18)) < 26) {
          en.dead = true;
          this.hitstopTimer = phys.hitstopMs / 1000;
          this.registerComboHit(90, en.x + 12, en.y - 6, '#38bdf8');
          this.spawnParticles(en.x + 18, en.y + 18, '#38bdf8', 10);
        }
      });

      if (!en.dead && rectsOverlap(p, en) && p.invulnTimer <= 0) {
        en.dead = true;
        this.combo = 1;
        this.spawnParticles(p.x + 21, p.y + 23, '#f43f5e', 14);
        this.hurtPlayer(1.0, 0.16);
      }
    });
    this.enemies = this.enemies.filter(en => !en.dead && en.x > -80 && en.x < canvasW + 80);

    // Ítems
    this.items.forEach(it => {
      if (tpl === 'runner') it.x -= phys.moveSpeed * 1.15 * dt;
      if (this.upgrades.magnetRange > 0) {
        const dist = Math.hypot((p.x + p.w * 0.5) - (it.x + 13), (p.y + p.h * 0.5) - (it.y + 13));
        if (dist < this.upgrades.magnetRange && dist > 1) {
          it.x += (((p.x + p.w * 0.5) - (it.x + 13)) / dist) * 290 * dt;
          it.y += (((p.y + p.h * 0.5) - (it.y + 13)) / dist) * 290 * dt;
        }
      }
      if (rectsOverlap(p, it)) {
        it.collected = true;
        this.registerComboHit(50, it.x + 10, it.y - 6, theme.itemPrimary);
        this.spawnParticles(it.x + 12, it.y + 12, theme.itemPrimary, 8);
      }
    });
    this.items = this.items.filter(it => !it.collected && it.x > -50);

    // Partículas
    this.particles.forEach(pt => { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; });
    this.particles = this.particles.filter(pt => pt.life > 0);

    if (this.score > this.bestScore) this.bestScore = this.score;
  }

  // ---------------------------------------------------------------- render

  render(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const th = this.spec.theme;
    const p = this.player;
    const spr = this.sprites;

    ctx.save();
    ctx.imageSmoothingEnabled = this.spec.artStyle !== 'pixel16';
    if (this.shakeTimer > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);

    // Fondo atmosférico
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, this.phase === 3 ? '#26091b' : this.phase === 2 ? '#160d2e' : th.skyTop);
    grad.addColorStop(1, this.phase === 3 ? '#4c0519' : th.skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const hasBg = !!spr.bgCanvas;
    const px = this.player ? this.player.x : canvas.width / 2;
    const layer = (img: HTMLCanvasElement, k: number) => {
      const off = -((px - canvas.width / 2) * k);
      ctx.drawImage(img, off, 0, canvas.width, canvas.height);
      ctx.drawImage(img, off - canvas.width, 0, canvas.width, canvas.height);
      ctx.drawImage(img, off + canvas.width, 0, canvas.width, canvas.height);
    };
    if (spr.bgCanvas) {
      layer(spr.bgCanvas, 0.04);
      if (this.phase >= 2) { ctx.fillStyle = this.phase === 3 ? 'rgba(76,5,25,0.35)' : 'rgba(22,13,46,0.3)'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    }

    if (spr.midBgCanvas) layer(spr.midBgCanvas, 0.12);

    if (!hasBg) {
    // Parallax 2.5D
    ctx.fillStyle = this.phase === 2 ? 'rgba(251, 191, 36, 0.22)' : 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.arc(canvas.width * 0.78, 78, this.phase === 2 ? 34 : 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let m = 0; m < 7; m++) {
      const mx = ((m * 165 - this.animTime * 14) % (canvas.width + 165) + (canvas.width + 165)) % (canvas.width + 165) - 80;
      ctx.beginPath();
      ctx.moveTo(mx, canvas.height - 60);
      ctx.lineTo(mx + 75, canvas.height - 155 - (m % 3) * 24);
      ctx.lineTo(mx + 150, canvas.height - 60);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 73 - this.animTime * 25) % canvas.width + canvas.width) % canvas.width;
      const sy = (i * 41) % (canvas.height - 90);
      ctx.fillRect(sx, sy, 2, 2);
    }
    }

    // Plataformas y trampolines
    this.platforms.forEach((plat, idx) => {
      const isTramp = plat.kind === 'trampoline';
      if (spr.platCanvas && !isTramp) {
        ctx.save();
        ctx.beginPath(); ctx.rect(plat.x, plat.y, plat.w, plat.h); ctx.clip();
        const tw = Math.max(48, Math.min(plat.h, 32) * 4);
        const th2 = plat.h < 32 ? 32 : plat.h;
        for (let tx = plat.x; tx < plat.x + plat.w; tx += tw) ctx.drawImage(spr.platCanvas, tx, plat.y, tw, th2);
        ctx.restore();
        return;
      }
      ctx.fillStyle = isTramp ? '#065f46' : th.ground;
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
      ctx.fillStyle = isTramp ? '#34d399' : th.accent;
      ctx.fillRect(plat.x, plat.y, plat.w, idx === 0 ? 4 : 3);
    });

    // Vista previa de arrastre del editor [E]
    if (this.editorMode && this.editorDrag) {
      const ds = this.editorDrag;
      ctx.save();
      ctx.strokeStyle = this.editorBrush === 'trampoline' ? '#34d399' : '#fbbf24';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2;
      ctx.strokeRect(ds.x, ds.y, ds.curX - ds.x, Math.max(14, ds.curY - ds.y));
      ctx.restore();
    }

    // Ítems
    this.items.forEach(it => {
      const bob = Math.sin(this.animTime * 5 + it.x) * 4;
      if (spr.itemCanvas) ctx.drawImage(spr.itemCanvas, it.x - 6, it.y - 6 + bob, 38, 38);
    });

    // Enemigos
    const enemyFrame = spr.enemyFrames[Math.floor(this.animTime * 6) % Math.max(1, spr.enemyFrames.length)];
    if (enemyFrame) this.enemies.forEach(en => ctx.drawImage(enemyFrame, en.x - 8, en.y - 8, 52, 52));

    // Coloso
    const bossImg = spr.bossCanvas || enemyFrame;
    if (this.boss && bossImg) {
      const b = this.boss;
      ctx.drawImage(bossImg, b.x - 10, b.y - 10, b.w + 20, b.h + 20);
      const barW = 240;
      const bx = (canvas.width - barW) * 0.5;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(bx, 14, barW, 12);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(bx + 2, 16, (barW - 4) * Math.max(0, b.hp / b.maxHp), 8);
    }

    // Proyectiles
    ctx.fillStyle = th.accent;
    const vfxSet = spr.vfxFrames;
    const vfxFrame = vfxSet.length ? vfxSet[Math.floor(this.animTime * 9) % vfxSet.length] : null;
    this.projectiles.forEach(pr => {
      if (vfxFrame) {
        const sz = 26;
        ctx.drawImage(vfxFrame, pr.x - sz * 0.5, pr.y - sz * 0.5, sz, sz);
      } else {
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Héroe: la hoja se elige por estado (Ataque > Salto > Correr > Quieto)
    const moving = Math.abs(p.vx) > 10 || Math.abs(p.vy) > 10 || this.spec.template === 'runner';
    let heroSet = spr.heroIdle;
    if (p.attackTimer > 0 && spr.heroAttack.length) heroSet = spr.heroAttack;
    else if (!p.grounded && this.spec.template !== 'survivor' && spr.heroJump.length) heroSet = spr.heroJump;
    else if (moving && spr.heroRun.length) heroSet = spr.heroRun;
    if (!heroSet.length) heroSet = spr.heroRun.length ? spr.heroRun : spr.heroIdle;
    const frameRate = heroSet === spr.heroIdle ? 5 : 10;
    const heroSprite = heroSet.length ? heroSet[Math.floor(this.animTime * frameRate) % heroSet.length] : undefined;

    // Ghost replay de la mejor partida
    if (heroSprite && this.bestGhostFrames.length > 0 && !this.over) {
      const gIdx = Math.floor(this.animTime / 0.08) % this.bestGhostFrames.length;
      const gf = this.bestGhostFrames[gIdx];
      if (gf) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.translate(gf.x + p.w * 0.5, gf.y + p.h * 0.5);
        ctx.scale(gf.facing, 1);
        ctx.drawImage(heroSprite, -32, -34, 64, 64);
        ctx.restore();
      }
    }

    // Estela fantasma del dash
    if (heroSprite) {
      this.afterimages.forEach(ai => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ai.life * 2.2);
        ctx.translate(ai.x + p.w * 0.5, ai.y + p.h * 0.5);
        ctx.scale(ai.facing, 1);
        ctx.drawImage(heroSprite, -32, -34, 64, 64);
        ctx.restore();
      });
    }

    if (heroSprite && !(p.invulnTimer > 0 && Math.floor(this.animTime * 20) % 2 === 0)) {
      const big = this.upgrades.giantSlash && p.attackTimer > 0;
      ctx.save();
      ctx.translate(p.x + p.w * 0.5, p.y + p.h * 0.5);
      ctx.scale(p.facing * (big ? 1.35 : 1), big ? 1.25 : 1);
      ctx.drawImage(heroSprite, -32, -34, 64, 64);
      ctx.restore();
    }

    // Barrido VFX del ataque
    if (p.attackTimer > 0 && spr.vfxFrames.length) {
      const reach = this.upgrades.giantSlash ? 68 : 42;
      const vf = spr.vfxFrames[Math.floor(this.animTime * 14) % spr.vfxFrames.length];
      const vx = p.facing > 0 ? p.x + p.w - 4 : p.x - reach + 4;
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.drawImage(vf, vx, p.y - 4, reach + 8, p.h + 8);
      ctx.restore();
    }

    // Esferas orbitales
    for (let oi = 0; oi < this.upgrades.orbitalOrbs; oi++) {
      const ang = this.animTime * 4.5 + (oi / this.upgrades.orbitalOrbs) * Math.PI * 2;
      const ox = p.x + p.w * 0.5 + Math.cos(ang) * 46;
      const oy = p.y + p.h * 0.5 + Math.sin(ang) * 46;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(ox, oy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Partículas
    this.particles.forEach(pt => {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life * 2);
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    });
    ctx.globalAlpha = 1;

    // Textos flotantes
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    this.floatingTexts.forEach(ft => {
      ctx.globalAlpha = Math.min(1, ft.life * 1.4);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    });
    ctx.globalAlpha = 1;

    ctx.restore();
  }
}
