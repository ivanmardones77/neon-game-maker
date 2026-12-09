'use client';

import React, { useState } from 'react';
import { GAME_PRESETS, type GamePreset } from '@/lib/presets';

const FILTERS = ['all', 'platformer', 'survivor', 'runner', 'boss_arena'] as const;

interface Props {
  selectedId: string | null;
  onSelect: (preset: GamePreset) => void;
}

/** Galería de los 12 juegos listos con filtro por plantilla. */
export default function PresetGallery({ selectedId, onSelect }: Props) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const list = GAME_PRESETS.filter(p => filter === 'all' || p.template === filter);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1 text-[10px] font-mono">
        {FILTERS.map(cat => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-2 py-1 rounded-md border cursor-pointer ${
              filter === cat
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold'
                : 'bg-forge-950 text-zinc-400 border-forge-800'
            }`}
          >
            {cat === 'all' ? `Todos (${GAME_PRESETS.length})` : cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
        {list.map(p => (
          <button
            key={p.id}
            type="button"
            data-preset={p.id}
            onClick={() => onSelect(p)}
            className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
              selectedId === p.id
                ? 'bg-forge-800 border-emerald-400'
                : 'bg-forge-950 border-forge-700 hover:bg-forge-800 hover:border-forge-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-lg">{p.emoji}</span>
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.theme.accent }} />
            </div>
            <p className="text-xs font-bold text-white mt-0.5 truncate">{p.shortTitle}</p>
            <p className="text-[10px] text-zinc-400 truncate">{p.subtitle}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
