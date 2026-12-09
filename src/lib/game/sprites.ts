import type { ArtStyle, GameTheme, HeroArchetype, SpriteSet } from './types';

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

export function drawHeroSpriteFrame(frameIdx: number, theme: GameTheme, artStyle: ArtStyle, arch: HeroArchetype = 'samurai'): HTMLCanvasElement {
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

  const bounce = frameIdx === 1 ? -3 : frameIdx === 2 ? -5 : frameIdx === 3 ? 2 : 0;
  const sx = frameIdx === 3 ? 1.15 : frameIdx === 2 ? 0.88 : 1.0;
  const sy = frameIdx === 3 ? 0.85 : frameIdx === 2 ? 1.14 : 1.0;

  ctx.save();
  ctx.translate(32, 56 + bounce);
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
  const legSwing = (frameIdx === 1 ? 6 : frameIdx === 3 ? -6 : 0);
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

  // Arma / Espada
  ctx.strokeStyle = heroSecondary;
  ctx.lineWidth = isSakuga ? 4.2 : 3.0;
  ctx.beginPath();
  ctx.moveTo(11, -24);
  ctx.lineTo(26, frameIdx === 2 ? -40 : -15);
  ctx.stroke();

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

/** Sprites 100 % locales (0 ms, sin API). */
export function buildSpritesLocal(
  theme: GameTheme,
  artStyle: ArtStyle,
  arch: HeroArchetype = 'samurai',
  seed = 0
): SpriteSet {
  return {
    heroFrames: [0, 1, 2, 3].map(i => drawHeroSpriteFrame(i, theme, artStyle, arch)),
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

/** Trocea una hoja horizontal de 4 poses en 4 canvas 64×64. */
export function framesFromSheet(img: CanvasImageSource & { width: number; height: number }): HTMLCanvasElement[] {
  const fw = img.width / 4;
  return [0, 1, 2, 3].map(i => {
    const c = createCanvas(SPRITE_SIZE, SPRITE_SIZE);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, i * fw, 0, fw, img.height, 0, 0, SPRITE_SIZE, SPRITE_SIZE);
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
  const sheet = createCanvas(SPRITE_SIZE * 4, SPRITE_SIZE);
  const ctx = sheet.getContext('2d')!;
  frames.forEach((f, i) => ctx.drawImage(f, i * SPRITE_SIZE, 0));
  return sheet;
}

/** Construye sprites del juego a partir del spec (hoja personalizada opcional). */
export async function loadSprites(
  theme: GameTheme,
  artStyle: ArtStyle,
  sheetDataUrl?: string | null,
  arch: HeroArchetype = 'samurai',
  seed = 0
): Promise<SpriteSet> {
  const set = buildSpritesLocal(theme, artStyle, arch, seed);
  if (sheetDataUrl) {
    try {
      const img = await loadImage(sheetDataUrl);
      set.heroFrames = framesFromSheet(img);
    } catch {
      /* se conserva el héroe procedural */
    }
  }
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
