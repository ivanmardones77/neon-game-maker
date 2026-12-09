import type { ArtStyle, GameTheme, HeroArchetype, SheetSlot, SlotSheets, SpriteSet } from './types';

export type HeroAction = 'idle' | 'run' | 'jump' | 'attack';

export const SPRITE_SIZE = 64;
const INK = '#090a0f';

export function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Estética tipo cel-shading/tinta: sprites procedurales RGBA 64×64 (0 idle, 1 correr, 2 salto, 3 corte smear). */
function drawRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill?: boolean, stroke?: boolean) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

function applyStylePostEffect(canvas: HTMLCanvasElement, artStyle: ArtStyle, glow: string, frameIdx = 0): HTMLCanvasElement {
  if (artStyle === 'pixel16') {
    // Cuantización real 16-bit Pixel Art
    const low = createCanvas(20, 20);
    const lctx = low.getContext('2d')!;
    lctx.imageSmoothingEnabled = false;
    lctx.drawImage(canvas, 0, 0, 20, 20);

    const out = createCanvas(canvas.width, canvas.height);
    const octx = out.getContext('2d')!;
    octx.imageSmoothingEnabled = false;
    octx.drawImage(low, 0, 0, canvas.width, canvas.height);
    return out;
  }

  if (artStyle === 'sakuga') {
    // Aura energética Sakuga + brillo intenso
    const out = createCanvas(canvas.width, canvas.height);
    const octx = out.getContext('2d')!;
    octx.save();
    octx.shadowColor = glow || '#fde047';
    octx.shadowBlur = 8 + (frameIdx % 2) * 4;
    octx.drawImage(canvas, 0, 0);
    octx.restore();
    return out;
  }

  return canvas;
}

export function drawHeroSpriteFrame(
  frameIdx: number,
  theme: GameTheme,
  artStyle: ArtStyle,
  arch: HeroArchetype = 'samurai',
  action: HeroAction = 'run'
): HTMLCanvasElement {
  const c = createCanvas(64, 64);
  const ctx = c.getContext('2d')!;
  const art = artStyle;
  const is1930s = art === 'rubberhose';
  const isSakuga = art === 'sakuga';

  // Paleta real según el estilo artístico elegido
  const heroPrimary = is1930s ? '#f4f1ea' : theme.heroPrimary;
  const heroSecondary = is1930s ? '#fbbf24' : theme.heroSecondary;
  const inkCol = is1930s ? '#111113' : '#09090b';
  const inkWidth = is1930s ? 3.4 : isSakuga ? 2.4 : 2.7;

  let bounce = 0, sx = 1.0, sy = 1.0, tilt = 0, legSwing = 0, swordAngle = -0.2;
  if (action === 'idle') {
    bounce = frameIdx % 2 === 1 ? -1.5 : 0;
    sx = frameIdx === 1 ? 0.97 : frameIdx === 3 ? 1.03 : 1.0;
    sy = frameIdx === 1 ? 1.03 : frameIdx === 3 ? 0.97 : 1.0;
    swordAngle = -0.15 + (frameIdx % 2) * 0.08;
  } else if (action === 'jump') {
    bounce = frameIdx === 0 ? 2 : frameIdx === 1 ? -5 : frameIdx === 2 ? -7 : -2;
    sx = frameIdx === 0 ? 1.16 : frameIdx === 1 ? 0.85 : 0.94;
    sy = frameIdx === 0 ? 0.84 : frameIdx === 1 ? 1.18 : 1.06;
    tilt = frameIdx === 1 ? -0.12 : frameIdx === 3 ? 0.14 : 0;
    legSwing = frameIdx === 1 ? 7 : frameIdx === 2 ? 9 : -4;
    swordAngle = -0.85;
  } else if (action === 'attack') {
    bounce = frameIdx === 2 ? -2 : 0;
    sx = frameIdx === 1 ? 0.9 : frameIdx === 2 ? 1.22 : 1.04;
    sy = frameIdx === 1 ? 1.1 : frameIdx === 2 ? 0.86 : 0.98;
    tilt = frameIdx === 1 ? -0.22 : frameIdx === 2 ? 0.28 : 0.12;
    legSwing = frameIdx === 2 ? 8 : -3;
    swordAngle = frameIdx === 0 ? -0.3 : frameIdx === 1 ? -1.35 : frameIdx === 2 ? 0.95 : 0.35;
  } else {
    bounce = frameIdx === 1 ? -3 : frameIdx === 2 ? -5 : frameIdx === 3 ? 2 : 0;
    sx = frameIdx === 3 ? 1.15 : frameIdx === 2 ? 0.88 : 1.0;
    sy = frameIdx === 3 ? 0.85 : frameIdx === 2 ? 1.14 : 1.0;
    tilt = 0.08;
    legSwing = frameIdx === 1 ? 7 : frameIdx === 3 ? -7 : 0;
    swordAngle = frameIdx === 2 ? -0.55 : 0.1;
  }

  ctx.save();
  ctx.translate(32, 56 + bounce);
  ctx.rotate(tilt);
  ctx.scale(sx, sy);
  ctx.lineWidth = inkWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkCol;

  // Capa / Bufanda dinámica (en Sakuga es mucho más larga y puntiaguda)
  ctx.fillStyle = heroSecondary;
  ctx.beginPath();
  ctx.moveTo(-6, -26);
  if (isSakuga) {
    ctx.lineTo(-30, -32 + frameIdx * 4);
    ctx.lineTo(-22, -20 + frameIdx * 2);
    ctx.lineTo(-29, -11 + frameIdx * 3);
  } else {
    ctx.quadraticCurveTo(-24, -28 + frameIdx * 3, -26, -14 + frameIdx * 2);
  }
  ctx.lineTo(-8, -16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Piernas (en 1930s son curvas "rubber-hose" con zapatos grandes)
  if (is1930s) {
    ctx.beginPath();
    ctx.moveTo(-7, -14); ctx.quadraticCurveTo(-12 + legSwing, -7, -9 + legSwing, -2);
    ctx.moveTo(7, -14); ctx.quadraticCurveTo(12 - legSwing, -7, 9 - legSwing, -2);
    ctx.stroke();
    ctx.fillStyle = '#f4f1ea';
    drawRoundRect(ctx, -15 + legSwing, -5, 11, 6, 3, true, true);
    drawRoundRect(ctx, 4 - legSwing, -5, 11, 6, 3, true, true);
  } else if (arch !== 'ghost') {
    ctx.fillStyle = heroPrimary;
    drawRoundRect(ctx, -11 + legSwing * 0.5, -14, 8, 14, 3, true, true);
    drawRoundRect(ctx, 3 - legSwing * 0.5, -14, 8, 14, 3, true, true);
  }

  // Silueta del Cuerpo y Cabeza según Arquetipo
    ctx.fillStyle = heroPrimary;

  if (arch === 'mecha') {
    drawRoundRect(ctx, -15, -35, 30, 23, 4, true, true);
    drawRoundRect(ctx, -12, -52, 24, 17, 5, true, true);
    ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(0, -61); ctx.stroke();
    ctx.fillStyle = heroSecondary;
    ctx.beginPath(); ctx.arc(0, -61, 3, 0, Math.PI * 2); ctx.fill();
  } else if (arch === 'witch') {
    drawRoundRect(ctx, -12, -33, 24, 21, 9, true, true);
    ctx.beginPath(); ctx.arc(1, -40, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = heroSecondary;
    ctx.beginPath();
    ctx.moveTo(-17, -47); ctx.lineTo(1, -63); ctx.lineTo(19, -47);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (arch === 'frog') {
    drawRoundRect(ctx, -14, -34, 28, 22, 10, true, true);
    ctx.beginPath(); ctx.arc(1, -41, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = heroSecondary;
    ctx.beginPath();
    ctx.arc(-6, -53, 4.5, 0, Math.PI * 2);
    ctx.arc(8, -53, 4.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  } else if (arch === 'ghost') {
    ctx.beginPath();
    ctx.arc(1, -38, 15, Math.PI, 0);
    ctx.lineTo(16, -6);
    ctx.lineTo(8, -12);
    ctx.lineTo(0, -5);
    ctx.lineTo(-8, -12);
    ctx.lineTo(-15, -6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (arch === 'pirate') {
    drawRoundRect(ctx, -13, -34, 26, 22, 8, true, true);
    ctx.beginPath(); ctx.arc(1, -41, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = inkCol;
    ctx.beginPath();
    ctx.moveTo(-16, -48); ctx.quadraticCurveTo(1, -61, 18, -48);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    // Samurái / Felino
    drawRoundRect(ctx, -13, -34, 26, 22, 8, true, true);
    ctx.beginPath(); ctx.arc(2, -41, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -50); ctx.lineTo(-10, -59); ctx.lineTo(-1, -52);
    ctx.moveTo(11, -50); ctx.lineTo(13, -59); ctx.lineTo(4, -52);
    ctx.fill(); ctx.stroke();
  }

  // Sombra Cel-Shading en Cine 2D
  if (art === 'classic_cine') {
    ctx.fillStyle = 'rgba(9, 9, 11, 0.22)';
    ctx.fillRect(-12, -22, 24, 9);
  }

  // Ojos / Visor según estilo
  if (is1930s) {
    // Ojos vintage Pie-Cut 1930s
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -42, 4.5, 0, Math.PI * 2);
    ctx.arc(9, -42, 4.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#111113';
    ctx.beginPath();
    ctx.moveTo(1, -42); ctx.arc(1, -42, 3.2, 0.3, Math.PI * 1.8);
    ctx.moveTo(10, -42); ctx.arc(10, -42, 3.2, 0.3, Math.PI * 1.8);
    ctx.fill();
  } else {
    ctx.fillStyle = isSakuga ? '#ffffff' : '#fef08a';
    drawRoundRect(ctx, -3, -45, 16, 7, 3.5, true, true);
  }

  // Arma / Espada articulada según pose
  ctx.save();
  ctx.translate(11, -24);
  ctx.rotate(swordAngle);
  ctx.strokeStyle = heroSecondary;
  ctx.lineWidth = isSakuga ? 4.4 : 3.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(18, 0);
  ctx.stroke();
  if (action === 'attack' && frameIdx === 2) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, -1.1, 0.5);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
  return applyStylePostEffect(c, art, theme.heroSecondary, frameIdx);
}

export function drawEnemySpriteFrame(frameIdx: number, theme: GameTheme, artStyle: ArtStyle, seed = 0): HTMLCanvasElement {
  const c = createCanvas(64, 64);
  const ctx = c.getContext('2d')!;
  const is1930s = artStyle === 'rubberhose';
  const enemyPrimary = is1930s ? '#27272a' : theme.enemyPrimary;
  const accent = is1930s ? '#f4f1ea' : theme.accent;
  const spikes = 8 + (seed % 4) * 2;

  ctx.save();
  ctx.translate(32, 34);
  ctx.rotate(frameIdx * (Math.PI / spikes));
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = is1930s ? 3.2 : 2.8;

  ctx.fillStyle = enemyPrimary;
  ctx.beginPath();
  for (let i = 0; i < spikes; i++) {
    const ang = (i / spikes) * Math.PI * 2;
    const r = i % 2 === 0 ? 22 : 13;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#09090b';
  ctx.fillRect(-5, -2, 10, 4);
  ctx.restore();
  return applyStylePostEffect(c, artStyle, theme.heroSecondary, frameIdx);
}

export function drawItemSprite(theme: GameTheme, artStyle: ArtStyle): HTMLCanvasElement {
  const c = createCanvas(64, 64);
  const ctx = c.getContext('2d')!;
  const is1930s = artStyle === 'rubberhose';
  const itemPrimary = is1930s ? '#f4f1ea' : theme.itemPrimary;

  ctx.save();
  ctx.translate(32, 32);
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.6;

  ctx.fillStyle = itemPrimary;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(14, 0);
  ctx.lineTo(0, 18);
  ctx.lineTo(-14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(7, -2);
  ctx.lineTo(0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return applyStylePostEffect(c, artStyle, theme.heroSecondary, 0);
}

/** Proyectil / impacto de energía (4 fotogramas: chispa, expansión, impacto, disipa). */
export function drawVfxFrame(frameIdx: number, theme: GameTheme, artStyle: ArtStyle): HTMLCanvasElement {
  const c = createCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const ctx = c.getContext('2d')!;
  const col = artStyle === 'rubberhose' ? '#f4f1ea' : theme.heroSecondary || '#fde047';
  const core = artStyle === 'rubberhose' ? '#a1a1aa' : theme.accent || '#38bdf8';
  const radii = [10, 17, 23, 14];
  const r = radii[frameIdx % 4];

  ctx.save();
  ctx.translate(32, 32);
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.2;
  ctx.fillStyle = col;
  ctx.beginPath();
  const spikes = 8;
  for (let i = 0; i < spikes * 2; i++) {
    const ang = (i / (spikes * 2)) * Math.PI * 2 + frameIdx * 0.35;
    const rad = i % 2 === 0 ? r : r * 0.48;
    const x = Math.cos(ang) * rad;
    const y = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return applyStylePostEffect(c, artStyle, theme.accent, frameIdx);
}

/** Quita un fondo liso conectado a los bordes (flood-fill desde las esquinas). */
export function removeSolidBgFromCanvas(src: HTMLCanvasElement, tolerance = 42): HTMLCanvasElement {
  const w = src.width, h = src.height;
  const out = createCanvas(w, h);
  const ctx = out.getContext('2d')!;
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
  let r = 0, g = 0, b = 0, cnt = 0;
  corners.forEach(idx => {
    if (d[idx + 3] > 210) { r += d[idx]; g += d[idx + 1]; b += d[idx + 2]; cnt++; }
  });
  if (cnt < 3) return out;
  r /= cnt; g /= cnt; b /= cnt;

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;
  const pushIfMatch = (x: number, y: number) => {
    const pos = y * w + x;
    if (visited[pos]) return;
    const i = pos * 4;
    if (Math.hypot(d[i] - r, d[i + 1] - g, d[i + 2] - b) <= tolerance) { visited[pos] = 1; queue[tail++] = pos; }
  };
  for (let x = 0; x < w; x++) { pushIfMatch(x, 0); pushIfMatch(x, h - 1); }
  for (let y = 0; y < h; y++) { pushIfMatch(0, y); pushIfMatch(w - 1, y); }
  while (head < tail) {
    const pos = queue[head++];
    const px = pos % w, py = (pos / w) | 0;
    d[pos * 4 + 3] = 0;
    if (px > 0) pushIfMatch(px - 1, py);
    if (px < w - 1) pushIfMatch(px + 1, py);
    if (py > 0) pushIfMatch(px, py - 1);
    if (py < h - 1) pushIfMatch(px, py + 1);
  }
  // Quita el halo verde que queda pegado al borde del personaje
  const transparent = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || d[(y * w + x) * 4 + 3] === 0;
  for (let pass = 0; pass < 2; pass++) {
    const kill: number[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (d[i + 3] === 0) continue;
        if (d[i + 1] > d[i] + 28 && d[i + 1] > d[i + 2] + 28 &&
            (transparent(x - 1, y) || transparent(x + 1, y) || transparent(x, y - 1) || transparent(x, y + 1))) kill.push(i);
      }
    }
    kill.forEach(i => { d[i + 3] = 0; });
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

export interface SlotMeta { title: string; short: string; sizeBadge: string; guide: string; promptAction: string }

export const SHEET_SLOT_ORDER: SheetSlot[] = ['heroIdle', 'heroRun', 'heroJump', 'heroAttack', 'vfx', 'enemy', 'item', 'boss', 'bg', 'bgMid', 'platform'];

export const SHEET_SLOT_META: Record<SheetSlot, SlotMeta> = {
  heroIdle: { title: '🧍 Héroe · Quieto / Respirando (Idle)', short: '🧍 Quieto', sizeBadge: '512×128 px (4 cuadros)', guide: '[F1: Pose Base] → [F2: Inhala] → [F3: Ápice] → [F4: Exhala]', promptAction: 'idle breathing combat stance animation cycle, subtle bounce' },
  heroRun: { title: '🏃 Héroe · Andar / Correr (Run)', short: '🏃 Correr', sizeBadge: '512×128 px (4 cuadros)', guide: '[F1: Paso Der.] → [F2: Impulso] → [F3: Paso Izq.] → [F4: Vuelo]', promptAction: 'energetic side-scrolling running cycle animation' },
  heroJump: { title: '🦘 Héroe · Salto y Caída (Jump)', short: '🦘 Salto', sizeBadge: '512×128 px (4 cuadros)', guide: '[F1: Agachado] → [F2: Despegue] → [F3: En el Aire] → [F4: Caída]', promptAction: 'jump animation sequence: crouch anticipation, upward leap, mid-air apex, downward fall' },
  heroAttack: { title: '⚔️ Héroe · Ataque / Golpe (Attack)', short: '⚔️ Ataque', sizeBadge: '512×128 px (4 cuadros)', guide: '[F1: Guardia] → [F2: Carga] → [F3: Corte Smear] → [F4: Recupera]', promptAction: 'dynamic weapon slash attack sequence with anticipation and follow-through' },
  vfx: { title: '💥 VFX · Proyectil / Impacto / Energía', short: '💥 VFX', sizeBadge: '256×64 px (4 cuadros)', guide: '[F1: Chispa] → [F2: Expansión] → [F3: Impacto Max] → [F4: Disipa]', promptAction: 'energy slash projectile and impact burst VFX animation frames' },
  enemy: { title: '👾 Enemigo Principal', short: '👾 Enemigo', sizeBadge: '1 cuadro o tira de 2-8', guide: 'Mirando hacia la izquierda (hacia el jugador) · Fondo transparente', promptAction: 'enemy monster character sprite facing left, menacing silhouette' },
  item: { title: '💎 Orbe / Moneda / Coleccionable', short: '💎 Orbe', sizeBadge: '64×64 px (1 cuadro)', guide: 'Gema, moneda o estrella brillante centrada · Fondo transparente', promptAction: 'glowing collectible energy gem / coin icon sprite' },
  bg: { title: '🌄 Fondo del escenario', short: '🌄 Fondo', sizeBadge: '960×440 px · 16:9', guide: 'Paisaje completo sin personajes · se muestra a pantalla completa', promptAction: 'full 2D side-scrolling game background scenery' },
  bgMid: { title: '🏛️ Parallax capa media', short: '🏛️ Parallax 2', sizeBadge: '960×440 px · con transparencia', guide: 'Columnas, ruinas y arcos en primer plano medio · fondo transparente', promptAction: 'midground architectural pillars, arches and ruins layer' },
  boss: { title: '👑 Jefe Boss colosal', short: '👑 Boss', sizeBadge: '1 imagen grande · Boss Arena', guide: 'Mirando a la izquierda · Fondo transparente', promptAction: 'colossal boss monster sprite facing left, imposing silhouette' },
  platform: { title: '🧱 Textura de plataforma / suelo', short: '🧱 Plataforma', sizeBadge: '256×64 px · se repite en mosaico', guide: 'Bloque horizontal con borde superior luminoso', promptAction: 'seamless horizontal stone/metal platform ledge texture with glowing top trim' }
};

const STYLE_DESC: Record<ArtStyle, string> = {
  rubberhose: '1930s vintage black-and-white rubber-hose cartoon ink style (Cuphead aesthetic)',
  sakuga: 'high-contrast anime sakuga 2D action style with glowing neon energy',
  pixel16: 'crisp 16-bit retro pixel art sprite style',
  classic_cine: 'clean hand-drawn cel-shaded 2D indie game art style'
};

/** Prompt listo para pegar en Gemini / AI Studio (fondo blanco liso para quitarlo después). */
export function buildNanoBananaPromptForSlot(slot: SheetSlot, subject: string, artStyle: ArtStyle): string {
  const meta = SHEET_SLOT_META[slot];
  if (slot === 'bgMid') return `2D side-scrolling game midground layer (${subject || 'ruined gothic pillars and arches'}), ${meta.promptAction}, ${STYLE_DESC[artStyle]}, isolated on a flat solid bright green background (#00B140), zero characters, no text, no watermark.`;
  if (slot === 'boss') return `Single 2D game colossal boss monster sprite of (${subject || 'giant demon lord'}), ${meta.promptAction}, centered, full body, ${STYLE_DESC[artStyle]}, isolated on a flat solid bright green background (#00B140), no text, no watermark.`;
  if (slot === 'bg') return `2D side-scrolling game background scenery (${subject || 'dark fantasy world'}), atmospheric depth, ${STYLE_DESC[artStyle]}, wide landscape, no characters, no UI, no text, no watermark.`;
  if (slot === 'platform') return `2D game platform ground tile texture (${subject || 'stone ledge'}), ${meta.promptAction}, ${STYLE_DESC[artStyle]}, full-frame horizontal strip filling the whole image edge to edge, no characters, no text, no watermark.`;
  const layout = slot === 'enemy' || slot === 'item'
    ? 'Single centered character/item sprite'
    : '4 animation frames arranged in a single horizontal row (left to right), equal cell spacing';
  return `2D game sprite sheet of (${subject || '2D hero warrior character'}), ${meta.promptAction}. ${layout}, consistent proportions and colors, ${STYLE_DESC[artStyle]}, isolated on a flat solid bright green background (#00B140), full body in every frame, no text, no watermark, no ground, no shadows.`;
}

export const SLOT_CELL = 128;

/** Fondo / plataforma: recorte «cover» al tamaño final (sin quitar fondo). */
export function processEnvImage(src: HTMLCanvasElement, slot: 'bg' | 'platform' | 'bgMid'): HTMLCanvasElement {
  const [W, H] = slot === 'platform' ? [256, 64] : [960, 440];
  const out = createCanvas(W, H);
  const k = Math.max(W / src.width, H / src.height);
  const sw = W / k, sh = H / k;
  out.getContext('2d')!.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, W, H);
  return out;
}

export interface SlotProcessOptions {
  /** Escala compartida entre las hojas del héroe (para que no cambie de tamaño entre acciones) */
  heroScale?: number;
}

/** Busca los N bloques de contenido de una tira por huecos de columnas; une los más cercanos o parte los más anchos. */
function findFrameRuns(alpha: Uint8ClampedArray, w: number, h: number, n: number): [number, number][] {
  const dens = new Int32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alpha[y * w + x] > 20) dens[x]++;
  const runs: [number, number][] = [];
  let start = -1;
  for (let x = 0; x < w; x++) {
    const on = dens[x] > 1;
    if (on && start < 0) start = x;
    if (!on && start >= 0) { runs.push([start, x]); start = -1; }
  }
  if (start >= 0) runs.push([start, w]);
  const clean = runs.filter(r => r[1] - r[0] > w * 0.01);
  if (clean.length === 0) return Array.from({ length: n }, (_, i) => [Math.floor((i * w) / n), Math.floor(((i + 1) * w) / n)] as [number, number]);
  while (clean.length > n) {
    let bi = 0, bg = Infinity;
    for (let i = 0; i < clean.length - 1; i++) {
      const g = clean[i + 1][0] - clean[i][1];
      if (g < bg) { bg = g; bi = i; }
    }
    clean[bi] = [clean[bi][0], clean[bi + 1][1]];
    clean.splice(bi + 1, 1);
  }
  while (clean.length < n) {
    let wi = 0, ww = 0;
    clean.forEach((r, i) => { if (r[1] - r[0] > ww) { ww = r[1] - r[0]; wi = i; } });
    const [r0, r1] = clean[wi];
    const lo = r0 + Math.floor((r1 - r0) * 0.3), hi = r0 + Math.floor((r1 - r0) * 0.7);
    let m = lo;
    for (let x = lo; x < hi; x++) if (dens[x] < dens[m]) m = x;
    clean.splice(wi, 1, [r0, m], [m, r1]);
  }
  return clean;
}

/**
 * Imagen generada o subida → fotogramas cuadrados 128×128 con fondo transparente.
 * Separa los fotogramas por huecos reales (la IA no los alinea en cuartos exactos),
 * recorta cada uno y lo encaja alineado al suelo.
 */
export function processSlotImage(
  src: HTMLCanvasElement,
  slot: SheetSlot,
  opts: SlotProcessOptions = {}
): { frames: HTMLCanvasElement[]; heroScale?: number } {
  const cell = slot === 'boss' ? 256 : SLOT_CELL;
  const single = slot === 'item' || slot === 'boss' || (slot === 'enemy' && src.width < src.height * 1.5);
  const ctx0 = src.getContext('2d')!;
  const data = ctx0.getImageData(0, 0, src.width, src.height).data;
  const alpha = new Uint8ClampedArray(src.width * src.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];

  // Tira estrecha (≈cuadrada): una sola imagen
  if (single) {
    const bb = bboxOf(alpha, 0, src.width, src.width, src.height);
    const f = createCanvas(cell, cell);
    if (bb) {
      const s = Math.min((cell * 0.94) / (bb[2] - bb[0]), (cell * 0.94) / (bb[3] - bb[1]));
      const dw = (bb[2] - bb[0]) * s, dh = (bb[3] - bb[1]) * s;
      f.getContext('2d')!.drawImage(src, bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1], (cell - dw) / 2, (cell - dh) / 2, dw, dh);
    }
    if (slot === 'item' || slot === 'boss') return { frames: [f] };
    const hero4 = [0, 1, 2, 3].map(i => {
      const fc = createCanvas(cell, cell);
      const bounce = i === 1 ? -4 : i === 2 ? -8 : i === 3 ? 3 : 0;
      fc.getContext('2d')!.drawImage(f, 0, bounce);
      return fc;
    });
    return { frames: slot === 'enemy' ? hero4 : hero4 };
  }

  const runs = findFrameRuns(alpha, src.width, src.height, 4);
  const boxes = runs.map(([x0, x1]) => bboxOf(alpha, x0, x1, src.width, src.height));
  const isHero = slot === 'heroIdle' || slot === 'heroRun' || slot === 'heroJump' || slot === 'heroAttack';
  const maxH = Math.max(1, ...boxes.map(b => (b ? b[3] - b[1] : 0)));
  const maxD = Math.max(1, ...boxes.map(b => (b ? Math.max(b[2] - b[0], b[3] - b[1]) : 0)));
  const base = isHero ? (cell * 0.92) / maxH : (cell * 0.92) / maxD;
  const scale = isHero && opts.heroScale ? opts.heroScale : base;
  const frames = boxes.map(b => {
    const fc = createCanvas(cell, cell);
    if (!b) return fc;
    const bw = b[2] - b[0], bh = b[3] - b[1];
    const s = Math.min(scale, (cell * 0.96) / bw, (cell * 0.96) / bh);
    const dw = bw * s, dh = bh * s;
    const dy = isHero || slot === 'enemy' ? cell - dh - 3 : (cell - dh) / 2;
    fc.getContext('2d')!.drawImage(src, b[0], b[1], bw, bh, (cell - dw) / 2, dy, dw, dh);
    return fc;
  });
  return { frames, heroScale: isHero ? scale : undefined };
}

function bboxOf(alpha: Uint8ClampedArray, x0: number, x1: number, w: number, h: number): [number, number, number, number] | null {
  let minX = x1, minY = h, maxX = x0, maxY = 0, any = false;
  for (let y = 0; y < h; y++) {
    for (let x = x0; x < x1; x++) {
      if (alpha[y * w + x] > 20) {
        any = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return any ? [minX, minY, maxX + 1, maxY + 1] : null;
}

/** Compatibilidad: devuelve solo los fotogramas. */
export function framesFromImageForSlot(src: HTMLCanvasElement, slot: SheetSlot, opts: SlotProcessOptions = {}): HTMLCanvasElement[] {
  return processSlotImage(src, slot, opts).frames;
}

/** Lee un File de imagen y lo convierte a canvas (con fondo liso eliminado opcionalmente). */
export async function canvasFromFile(file: File, removeBg: boolean): Promise<HTMLCanvasElement> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  const img = await loadImage(dataUrl);
  const c = createCanvas(img.width, img.height);
  c.getContext('2d')!.drawImage(img, 0, 0);
  return removeBg ? removeSolidBgFromCanvas(c, 70) : c;
}

/** Tira horizontal PNG con los fotogramas de una ranura. */
export function stripDataUrl(frames: HTMLCanvasElement[]): string {
  return sheetFromFrames(frames).toDataURL('image/png');
}

/** Sprites 100 % locales (0 ms, sin API). */
export function buildSpritesLocal(
  theme: GameTheme,
  artStyle: ArtStyle,
  arch: HeroArchetype = 'samurai',
  seed = 0
): SpriteSet {
  const hero = (action: HeroAction) => [0, 1, 2, 3].map(i => drawHeroSpriteFrame(i, theme, artStyle, arch, action));
  return {
    heroIdle: hero('idle'),
    heroRun: hero('run'),
    heroJump: hero('jump'),
    heroAttack: hero('attack'),
    vfxFrames: [0, 1, 2, 3].map(i => drawVfxFrame(i, theme, artStyle)),
    enemyFrames: [0, 1].map(i => drawEnemySpriteFrame(i, theme, artStyle, seed)),
    itemCanvas: drawItemSprite(theme, artStyle)
  };
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo cargar la imagen'));
    img.src = src;
  });
}

/** Trocea una tira horizontal en canvas 64×64 (n = ancho/alto, p. ej. 256×64 → 4 poses; imagen cuadrada → 1). */
export function framesFromSheet(img: CanvasImageSource & { width: number; height: number }, count?: number): HTMLCanvasElement[] {
  const n = count ?? Math.max(1, Math.min(8, Math.round(img.width / img.height)));
  const fw = img.width / n;
  const cell = count ? SPRITE_SIZE : Math.max(SPRITE_SIZE, Math.round(img.height));
  return Array.from({ length: n }, (_, i) => {
    const c = createCanvas(cell, cell);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = cell <= SPRITE_SIZE ? false : true;
    ctx.drawImage(img, i * fw, 0, fw, img.height, 0, 0, cell, cell);
    return c;
  });
}

/** PNG propio del héroe: hoja (ancho ≥ 2.5× alto) o imagen única con rebote por pose. */
export function framesFromUpload(img: HTMLImageElement): HTMLCanvasElement[] {
  const isSheet = img.width >= img.height * 2.5;
  const fw = isSheet ? img.width / 4 : img.width;
  return [0, 1, 2, 3].map(i => {
    const c = createCanvas(SPRITE_SIZE, SPRITE_SIZE);
    const ctx = c.getContext('2d')!;
    const sx = isSheet ? i * fw : 0;
    const bounce = !isSheet && i === 1 ? -3 : !isSheet && i === 2 ? -5 : 0;
    ctx.drawImage(img, sx, 0, fw, img.height, 4, 4 + bounce, 56, 56);
    return c;
  });
}

export function sheetFromFrames(frames: HTMLCanvasElement[]): HTMLCanvasElement {
  const cell = frames[0]?.width ?? SPRITE_SIZE;
  const sheet = createCanvas(cell * Math.max(1, frames.length), cell);
  const ctx = sheet.getContext('2d')!;
  frames.forEach((f, i) => ctx.drawImage(f, i * cell, 0, cell, cell));
  return sheet;
}

export interface LoadSpriteOptions {
  /** Hoja del pintor 16×16 (4 poses): se usa como héroe en todas las acciones */
  sheetDataUrl?: string | null;
  /** Hojas por ranura; tienen prioridad sobre el pintor y los sprites procedurales */
  sheets?: SlotSheets;
  arch?: HeroArchetype;
  seed?: number;
}

/** Construye los sprites del juego a partir del spec (procedurales + hojas personalizadas). */
export async function loadSprites(theme: GameTheme, artStyle: ArtStyle, opts: LoadSpriteOptions = {}): Promise<SpriteSet> {
  const set = buildSpritesLocal(theme, artStyle, opts.arch ?? 'samurai', opts.seed ?? 0);

  if (opts.sheetDataUrl) {
    try {
      const frames = framesFromSheet(await loadImage(opts.sheetDataUrl), 4);
      set.heroIdle = frames; set.heroRun = frames; set.heroJump = frames; set.heroAttack = frames;
    } catch { /* se conserva el héroe procedural */ }
  }

  const sheets = opts.sheets ?? {};
  await Promise.all((Object.keys(sheets) as SheetSlot[]).map(async slot => {
    const url = sheets[slot];
    if (!url) return;
    try {
      if (slot === 'bg' || slot === 'platform' || slot === 'bgMid') {
        const img = await loadImage(url);
        const c = createCanvas(img.width, img.height);
        c.getContext('2d')!.drawImage(img, 0, 0);
        if (slot === 'bg') set.bgCanvas = c; else if (slot === 'bgMid') set.midBgCanvas = c; else set.platCanvas = c;
        return;
      }
      const frames = framesFromSheet(await loadImage(url));
      if (slot === 'heroIdle') set.heroIdle = frames;
      else if (slot === 'heroRun') set.heroRun = frames;
      else if (slot === 'heroJump') set.heroJump = frames;
      else if (slot === 'heroAttack') set.heroAttack = frames;
      else if (slot === 'vfx') set.vfxFrames = frames;
      else if (slot === 'enemy') set.enemyFrames = frames.length > 1 ? frames : [frames[0], frames[0]];
      else if (slot === 'item') set.itemCanvas = frames[0];
      else if (slot === 'boss') set.bossCanvas = frames[0];
    } catch { /* hoja corrupta: se ignora */ }
  }));
  return set;
}

/** Pintor pixel 16×16 → hoja de 4 poses (256×64) con squash & stretch. */
export type PixelGrid = (string | null)[][];

export function buildSheetFromPixelGrid(grid: PixelGrid): HTMLCanvasElement {
  const sheet = createCanvas(SPRITE_SIZE * 4, SPRITE_SIZE);
  const sctx = sheet.getContext('2d')!;
  sctx.imageSmoothingEnabled = false;

  const base = createCanvas(16, 16);
  const bctx = base.getContext('2d')!;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const col = grid[y][x];
      if (col) {
        bctx.fillStyle = col;
        bctx.fillRect(x, y, 1, 1);
      }
    }
  }

  [0, 1, 2, 3].forEach(idx => {
    const bounce = idx === 1 ? -3 : idx === 2 ? -5 : idx === 3 ? 2 : 0;
    const sx = idx === 3 ? 1.12 : idx === 2 ? 0.92 : 1.0;
    const sy = idx === 3 ? 0.88 : idx === 2 ? 1.1 : 1.0;
    sctx.save();
    sctx.translate(idx * SPRITE_SIZE + 32, 58 + bounce);
    sctx.scale(sx, sy);
    sctx.drawImage(base, -26, -52, 52, 52);
    sctx.restore();
  });
  return sheet;
}

export function downloadCanvasPng(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
