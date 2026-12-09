'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

interface PublishedGame {
  slug: string;
  title: string;
  template: string;
  plays_count: number | null;
  accent: string | null;
  creator?: string | null;
}

/** Galería de juegos publicados en Neon (cada uno con su sala /play/[slug]). */
export default function PublishedGames({ refreshKey = 0 }: { refreshKey?: number }) {
  const [games, setGames] = useState<PublishedGame[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/games')
      .then(r => r.json())
      .then(data => {
        if (cancelled) return;
        if (Array.isArray(data)) { setGames(data); setError(null); }
        else setError(data?.error || 'Sin conexión con Neon');
      })
      .catch(() => { if (!cancelled) setError('Sin conexión con Neon'); });
    return () => { cancelled = true; };
  }, [refreshKey]);

  return (
    <section className="max-w-[1520px] w-full mx-auto px-4 sm:px-6 pb-10 space-y-3">
      <h2 className="text-lg font-bold text-white">🕹️ Galería de la Comunidad (Neon)</h2>
      {error && <p className="text-xs font-mono text-amber-300/80">{error}</p>}
      {!error && games.length === 0 && (
        <p className="text-xs text-zinc-500">Aún no hay juegos publicados. Pulsa «⚡ Guardar Neon» para publicar el primero.</p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {games.map(g => (
          <Link key={g.slug} href={`/play/${g.slug}`}
            className="p-4 rounded-xl bg-forge-900 hover:bg-forge-800 border border-forge-700 hover:border-emerald-400/50 transition flex flex-col justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase" style={{ color: g.accent || '#34d399' }}>{g.template}</span>
              <h3 className="text-sm font-bold text-white mt-1 line-clamp-2">{g.title}</h3>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs font-mono text-zinc-400">
              <span className="truncate">Por {g.creator || 'Creador Indie'}</span>
              <span className="shrink-0">▶ {g.plays_count || 0}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
