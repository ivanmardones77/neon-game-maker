import type { ArtStyle, GameTheme, SpriteSet } from './types';

export const SPRITE_SIZE = 64;
const INK = '#090a0f';

export function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Héroe procedural RGBA 64×64: 0 idle, 1 correr, 2 salto, 3 corte smear. */
export function drawHeroSpriteFrame(frameIdx: number, theme: GameTheme, artStyle: ArtStyle): HTMLCanvasElement {
  const c = createCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const ctx = c.getContext('2d')!;
  const is1930s = artStyle === 'rubberhose';
  const isSakuga = artStyle === 'sakuga';

  const squashX = frameIdx === 2 ? 0.85 : frameIdx === 3 ? (isSakuga ? 1.32 : 1.2) : 1.0;
  const squashY = frameIdx === 2 ? 1.18 : frameIdx === 3 ? 0.86 : 1.0;
  const bounceY = frameIdx === 1 ? -3 : frameIdx === 2 ? -6 : 0;

  ctx.save();
  ctx.translate(32, 56 + bounceY);
  ctx.scale(squashX, squashY);

  // Cola / bufanda
  ctx.fillStyle = theme.accent;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-6, -26);
  ctx.quadraticCurveTo(-24, -28 + Math.sin(frameIdx * 1.7) * 7, -26, -12);
  ctx.lineTo(-8, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Piernas
  const legSwing = frameIdx === 1 ? 6 : frameIdx === 2 ? -5 : 0;
  ctx.lineCap = 'round';
  ctx.lineWidth = is1930s ? 4.5 : 5;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-6, -12); ctx.lineTo(-8 - legSwing, 0);
  ctx.moveTo(6, -12); ctx.lineTo(8 + legSwing, 0);
  ctx.stroke();

  // Torso
  ctx.fillStyle = theme.heroPrimary;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-12, -30, 24, 20, 8);
  ctx.fill();
  ctx.stroke();

  // Cabeza
  ctx.beginPath();
  ctx.arc(2, -38, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Orejas
  ctx.beginPath();
  ctx.moveTo(-8, -46); ctx.lineTo(-10, -55); ctx.lineTo(-1, -48);
  ctx.moveTo(10, -46); ctx.lineTo(12, -55); ctx.lineTo(4, -48);
  ctx.fill();
  ctx.stroke();

  // Visera / antifaz
  ctx.fillStyle = theme.heroSecondary;
  ctx.beginPath();
  ctx.roundRect(-3, -42, 16, 7, 3.5);
  ctx.fill();
  ctx.stroke();

  // Estela del corte smear
  if (frameIdx === 3) {
    ctx.strokeStyle = theme.heroSecondary;
    ctx.lineWidth = isSakuga ? 6 : 4;
    ctx.beginPath();
    ctx.arc(14, -24, 18, -1.1, 1.1);
    ctx.stroke();
  }

  ctx.restore();
  return c;
}

export function drawEnemySpriteFrame(frameIdx: number, theme: GameTheme): HTMLCanvasElement {
  const c = createCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const ctx = c.getContext('2d')!;
  const pulse = frameIdx === 1 ? 1.12 : 0.94;

  ctx.save();
  ctx.translate(32, 34);
  ctx.scale(pulse, 2 - pulse);

  ctx.fillStyle = theme.enemyPrimary;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + frameIdx * 0.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * 16, Math.sin(ang) * 16);
    ctx.lineTo(Math.cos(ang) * 23, Math.sin(ang) * 23);
    ctx.stroke();
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-5, -2, 3.5, 0, Math.PI * 2);
  ctx.arc(5, -2, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return c;
}

export function drawItemSprite(theme: GameTheme): HTMLCanvasElement {
  const c = createCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const ctx = c.getContext('2d')!;
  ctx.save();
  ctx.translate(32, 32);
  ctx.fillStyle = theme.itemPrimary;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -16); ctx.lineTo(13, 0); ctx.lineTo(0, 16); ctx.lineTo(-13, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.arc(-3, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return c;
}

/** Sprites 100 % locales (0 ms, sin API). */
export function buildSpritesLocal(theme: GameTheme, artStyle: ArtStyle): SpriteSet {
  return {
    heroFrames: [0, 1, 2, 3].map(i => drawHeroSpriteFrame(i, theme, artStyle)),
    enemyFrames: [0, 1].map(i => drawEnemySpriteFrame(i, theme)),
    itemCanvas: drawItemSprite(theme)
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
  sheetDataUrl?: string | null
): Promise<SpriteSet> {
  const set = buildSpritesLocal(theme, artStyle);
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
