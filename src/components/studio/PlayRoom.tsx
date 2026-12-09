'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { loadSprites } from '@/lib/game/sprites';
import { normalizePlatforms } from '@/lib/game/spec';
import type { GameSpec, GhostFrame, SpriteSet } from '@/lib/game/types';
import GameStage from './GameStage';

interface Row { player_name: string; score: number }

/** Sala jugable compartible: carga el GameSpec desde Neon y usa el mismo motor 60 FPS. */
export default function PlayRoom({ slug }: { slug: string }) {
  const [spec, setSpec] = useState<GameSpec | null>(null);
  const [sprites, setSprites] = useState<SpriteSet | null>(null);
  const [scores, setScores] = useState<Row[]>([]);
  const [ghost, setGhost] = useState<GhostFrame[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBoard = useCallback(async () => {
    try {
      const rows = await fetch(`/api/leaderboard?slug=${encodeURIComponent(slug)}`).then(r => r.json());
      if (Array.isArray(rows)) setScores(rows.map((r: Row) => ({ player_name: r.player_name, score: Number(r.score) })));
      const g = await fetch(`/api/leaderboard?slug=${encodeURIComponent(slug)}&ghost=1`).then(r => r.json());
      if (Array.isArray(g?.ghostFrames)) setGhost(g.ghostFrames);
    } catch { /* sin ranking */ }
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/games?slug=${encodeURIComponent(slug)}`);
        const row = await res.json();
        if (!res.ok) throw new Error(row.error || `HTTP ${res.status}`);
        const raw = row.game_spec as GameSpec;
        const s: GameSpec = { ...raw, customPlatforms: normalizePlatforms(raw.customPlatforms) };
        const spr = await loadSprites(s.theme, s.artStyle, { sheetDataUrl: s.sheetDataUrl, sheets: s.sheets, arch: s.heroArchetype, seed: s.spriteSeed ?? 0 });
        if (cancelled) return;
        setSpec(s);
        setSprites(spr);
        void loadBoard();
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error al cargar el juego');
      }
    })();
    return () => { cancelled = true; };
  }, [slug, loadBoard]);

  const saveScore = async (nick: string, score: number, ghostFrames: GhostFrame[]) => {
    await fetch('/api/leaderboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, playerName: nick, score, ghostFrames })
    });
    await loadBoard();
  };

  return (
    <main className="max-w-5xl mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-xs font-mono text-emerald-400 hover:underline">← Volver al Creador</Link>
        <span className="text-[10px] font-mono text-zinc-500">slug: {slug}</span>
      </div>

      {error && <p className="rounded-lg px-3 py-2 text-xs font-mono bg-rose-500/10 text-rose-300 border border-rose-500/30">{error}</p>}
      {!error && !spec && <p className="text-sm text-zinc-400">Cargando nivel…</p>}

      {spec && sprites && (
        <>
          <GameStage
            spec={spec}
            sprites={sprites}
            initialBest={Math.max(0, ...scores.map(s => s.score))}
            ghostFrames={ghost}
            editable={false}
            onSaveScore={saveScore}
          />

          <section className="bg-forge-900 border border-forge-700/80 rounded-xl p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-300">🏆 Ranking Global (Neon Postgres)</h2>
            {scores.length === 0 && <p className="text-xs text-zinc-500">Sin récords todavía: ¡sé el primero!</p>}
            {scores.map((s, i) => (
              <div key={`${s.player_name}-${i}`} className="flex justify-between text-xs font-mono py-1 border-b border-forge-800/70">
                <span>#{i + 1} {s.player_name}</span>
                <span className="text-emerald-300 font-bold">{s.score}</span>
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
