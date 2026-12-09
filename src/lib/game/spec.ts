import { GAME_PRESETS, type GamePreset } from '@/lib/presets';
import type { GameSpec, Platform } from './types';

export function specFromPreset(p: GamePreset): GameSpec {
  return {
    slug: p.slug,
    title: p.title,
    prompt: p.prompt,
    template: p.template,
    artStyle: p.artStyle,
    theme: { ...p.theme },
    physics: { ...p.physics },
    customPlatforms: [],
    sheetDataUrl: null
  };
}

export function findPresetByPrompt(prompt: string): GamePreset | undefined {
  return GAME_PRESETS.find(p => p.prompt === prompt);
}

function slugify(s: string, max: number) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, max);
}

/**
 * Deriva título, slug y paleta del prompt (palabras clave de fuego/bosque/cyber).
 * Si el prompt es exactamente el de un preset se respeta su título y su paleta.
 */
export function deriveSpecFromPrompt(base: GameSpec, rawPrompt: string): GameSpec {
  const prompt = rawPrompt.trim() || GAME_PRESETS[0].prompt;
  const lower = prompt.toLowerCase();
  const rand = Math.floor(1000 + Math.random() * 9000).toString(16);
  const preset = findPresetByPrompt(prompt);

  const theme = { ...base.theme };
  let title: string;
  let slug: string;

  if (preset) {
    title = preset.title;
    slug = `${slugify(preset.id.replace(/_/g, '-'), 22)}-${rand}`;
  } else {
    if (lower.includes('fuego') || lower.includes('lava') || lower.includes('dragón') || lower.includes('dragon')) {
      Object.assign(theme, { skyTop: '#1f0909', skyBot: '#3d1212', accent: '#fb923c', heroPrimary: '#f97316' });
    } else if (lower.includes('bosque') || lower.includes('ajolote') || lower.includes('selva')) {
      Object.assign(theme, { skyTop: '#071a15', skyBot: '#12362b', accent: '#34d399', heroPrimary: '#f472b6' });
    } else if (lower.includes('cyber') || lower.includes('neon') || lower.includes('neón') || lower.includes('robot')) {
      Object.assign(theme, { skyTop: '#090d1f', skyBot: '#171e42', accent: '#22d3ee', heroPrimary: '#38bdf8' });
    }
    const words = prompt.split(/\s+/).filter(w => w.length > 3).slice(0, 4);
    title = words.length
      ? `Crónicas: ${words.map(w => w[0].toUpperCase() + w.slice(1)).join(' ')}`
      : 'Aventura NanoArcade 3';
    slug = `${slugify(title, 22) || 'nano-game'}-${rand}`;
  }

  return { ...base, prompt, title, slug, theme };
}

// ---------------------------------------------------------------- compartir por URL

export function encodeSpecForHash(spec: GameSpec): string {
  // La hoja de sprites puede pesar cientos de KB: no viaja en la URL.
  const { sheetDataUrl: _omit, ...light } = spec;
  void _omit;
  return btoa(encodeURIComponent(JSON.stringify(light)));
}

export function decodeSpecFromHash(hash: string): Partial<GameSpec> | null {
  try {
    if (!hash.startsWith('#spec=')) return null;
    const decoded = JSON.parse(decodeURIComponent(atob(hash.slice(6))));
    if (decoded && decoded.physics && decoded.theme) return decoded as Partial<GameSpec>;
  } catch {
    /* hash inválido */
  }
  return null;
}

export function normalizePlatforms(list: unknown): Platform[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter(p => p && typeof p.x === 'number' && typeof p.y === 'number' && typeof p.w === 'number')
    .map(p => ({ x: p.x, y: p.y, w: p.w, h: p.h ?? 16, kind: p.kind === 'trampoline' ? 'trampoline' : 'solid' }));
}

// ---------------------------------------------------------------- SQL (inspector)

export function buildNeonSqlInsert(spec: GameSpec, playerName: string, score: number): string {
  const { sheetDataUrl, ...light } = spec;
  const json = JSON.stringify(light).replace(/'/g, "''");
  const title = spec.title.replace(/'/g, "''");
  const nick = playerName.replace(/'/g, "''");
  return `-- 1. Guardar juego generado en Neon Serverless Postgres (JSONB)
INSERT INTO games (slug, title, template, game_spec)
VALUES (
  '${spec.slug}',
  '${title}',
  '${spec.template}',
  '${json}'::jsonb${sheetDataUrl ? '\n  -- (la hoja de sprites RGBA se envía completa desde la app)' : ''}
)
ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, game_spec = EXCLUDED.game_spec
RETURNING id, slug, created_at;

-- 2. Registrar puntuación en el ranking global
INSERT INTO leaderboards (game_slug, player_name, score)
VALUES ('${spec.slug}', '${nick}', ${score});`;
}
