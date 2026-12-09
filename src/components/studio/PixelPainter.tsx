'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { buildSheetFromPixelGrid, downloadCanvasPng, type PixelGrid } from '@/lib/game/sprites';

const PALETTE = ['#38bdf8', '#f472b6', '#fbbf24', '#34d399', '#f43f5e', '#a855f7', '#ffffff', '#09090b'];
const N = 16;

function emptyGrid(): PixelGrid {
  return Array.from({ length: N }, () => Array<string | null>(N).fill(null));
}

function initialGrid(): PixelGrid {
  const g = emptyGrid();
  const seed: [number, number, string][] = [
    [5, 3, '#38bdf8'], [6, 3, '#38bdf8'], [7, 3, '#38bdf8'],
    [4, 4, '#38bdf8'], [5, 4, '#38bdf8'], [6, 4, '#38bdf8'], [7, 4, '#38bdf8'],
    [4, 5, '#38bdf8'], [5, 5, '#fef08a'], [6, 5, '#09090b'], [7, 5, '#38bdf8'],
    [4, 6, '#38bdf8'], [5, 6, '#38bdf8'], [6, 6, '#38bdf8'], [7, 6, '#38bdf8'],
    [5, 7, '#f472b6'], [6, 7, '#f472b6'], [7, 7, '#f472b6'],
    [4, 8, '#38bdf8'], [5, 8, '#38bdf8'], [6, 8, '#38bdf8'], [7, 8, '#38bdf8'],
    [5, 10, '#09090b'], [6, 10, '#09090b'],
    [5, 11, '#fbbf24'], [6, 11, '#fbbf24']
  ];
  seed.forEach(([x, y, col]) => {
    g[y][x] = col;
    g[y][N - 1 - x] = col;
  });
  return g;
}

type Tool = 'brush' | 'eraser' | 'fill';

interface Props {
  /** true = el dibujo se usa como héroe del juego */
  enabled: boolean;
  onEnabledChange: (v: boolean) => void;
  /** Hoja 256×64 (4 poses) como data URL PNG; null cuando no se usa */
  onSheetChange: (dataUrl: string | null) => void;
}

/** Pintor pixel RGBA 16×16 con espejo X, goma, relleno y hoja de 4 poses automática. */
export default function PixelPainter({ enabled, onEnabledChange, onSheetChange }: Props) {
  const [grid, setGrid] = useState<PixelGrid>(() => initialGrid());
  const [color, setColor] = useState('#38bdf8');
  const [tool, setTool] = useState<Tool>('brush');
  const [mirrorX, setMirrorX] = useState(true);
  const [painting, setPainting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onSheetRef = useRef(onSheetChange);
  onSheetRef.current = onSheetChange;

  // Dibujo de la cuadrícula
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const cell = c.width / N;
    ctx.clearRect(0, 0, c.width, c.height);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const col = grid[y][x];
        if (col) {
          ctx.fillStyle = col;
          ctx.fillRect(x * cell, y * cell, cell, cell);
        }
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let i = 1; i < N; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, c.height);
      ctx.moveTo(0, i * cell); ctx.lineTo(c.width, i * cell);
      ctx.stroke();
    }
    if (mirrorX) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.beginPath();
      ctx.moveTo(c.width * 0.5, 0);
      ctx.lineTo(c.width * 0.5, c.height);
      ctx.stroke();
    }
  }, [grid, mirrorX]);

  // Hoja de 4 poses para el juego
  useEffect(() => {
    onSheetRef.current(enabled ? buildSheetFromPixelGrid(grid).toDataURL('image/png') : null);
  }, [grid, enabled]);

  const cellAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return {
      gx: Math.floor(((e.clientX - r.left) / r.width) * N),
      gy: Math.floor(((e.clientY - r.top) / r.height) * N)
    };
  };

  const apply = useCallback(
    (gx: number, gy: number) => {
      if (gx < 0 || gx >= N || gy < 0 || gy >= N) return;
      setGrid(prev => {
        const next = prev.map(row => [...row]);
        if (tool === 'fill') {
          const target = prev[gy][gx];
          const val = color;
          if (target === val) return prev;
          const stack: [number, number][] = [[gx, gy]];
          while (stack.length) {
            const [x, y] = stack.pop()!;
            if (x < 0 || y < 0 || x >= N || y >= N || next[y][x] !== target) continue;
            next[y][x] = val;
            stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
          }
        } else {
          const val = tool === 'eraser' ? null : color;
          next[gy][gx] = val;
          if (mirrorX) next[gy][N - 1 - gx] = val;
        }
        return next;
      });
      onEnabledChange(true);
    },
    [tool, color, mirrorX, onEnabledChange]
  );

  const downloadSheet = () => downloadCanvasPng(buildSheetFromPixelGrid(grid), 'pixel_hero_16x16_sheet.png');

  return (
    <div className="bg-forge-950 border border-cyan-500/35 rounded-xl p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-extrabold text-cyan-300">🎨 Pintor Pixel RGBA (16×16)</h3>
          <p className="text-[11px] text-zinc-400">Dibuja tu héroe gratis; se anima solo en 4 poses.</p>
        </div>
        <button
          type="button"
          onClick={() => setMirrorX(m => !m)}
          className="px-2 py-1 rounded-lg bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 text-[11px] font-mono cursor-pointer"
        >
          🪞 Espejo X: {mirrorX ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="flex items-start gap-3">
        <canvas
          ref={canvasRef}
          width={176}
          height={176}
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setPainting(true);
            const { gx, gy } = cellAt(e);
            apply(gx, gy);
          }}
          onPointerMove={e => {
            if (!painting || tool === 'fill') return;
            const { gx, gy } = cellAt(e);
            apply(gx, gy);
          }}
          onPointerUp={() => setPainting(false)}
          onPointerCancel={() => setPainting(false)}
          className="w-40 h-40 rounded-xl border border-forge-700 checker-dark cursor-crosshair shrink-0 touch-none pixelated"
        />

        <div className="flex-1 space-y-2">
          <div className="grid grid-cols-4 gap-1.5">
            {PALETTE.map(col => (
              <button
                key={col}
                type="button"
                aria-label={`Color ${col}`}
                onClick={() => { setColor(col); if (tool === 'eraser') setTool('brush'); }}
                style={{ background: col }}
                className={`h-6 rounded-md cursor-pointer ${color === col && tool !== 'eraser' ? 'ring-2 ring-white' : 'border border-forge-700'}`}
              />
            ))}
          </div>
          <label className="flex items-center gap-2 text-[11px] text-zinc-400">
            Color libre
            <input
              type="color"
              value={color}
              onChange={e => { setColor(e.target.value); if (tool === 'eraser') setTool('brush'); }}
              className="h-6 w-10 bg-transparent cursor-pointer"
            />
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {([['brush', '✏️ Pincel'], ['fill', '🪣 Relleno'], ['eraser', '🧽 Goma']] as [Tool, string][]).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => setTool(t)}
                className={`py-1.5 rounded-lg text-[11px] font-mono border cursor-pointer ${
                  tool === t ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400' : 'bg-forge-900 text-zinc-300 border-forge-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setGrid(emptyGrid())}
              className="py-1.5 rounded-lg bg-forge-900 text-zinc-400 border border-forge-700 text-[11px] font-mono cursor-pointer"
            >
              Limpiar
            </button>
            <button
              type="button"
              onClick={downloadSheet}
              className="py-1.5 rounded-lg bg-forge-900 text-emerald-300 border border-forge-700 text-[11px] font-mono cursor-pointer"
            >
              ↓ Sheet PNG
            </button>
          </div>
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs text-emerald-300 font-semibold cursor-pointer">
        <input
          type="checkbox"
          checked={enabled}
          onChange={e => onEnabledChange(e.target.checked)}
          className="accent-emerald-400"
        />
        <span>Usar mi dibujo 16×16 como héroe</span>
      </label>
    </div>
  );
}
