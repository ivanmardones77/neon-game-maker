'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ArtStyle, SheetSlot, SlotSheets, SpriteSet } from '@/lib/game/types';
import {
  SHEET_SLOT_META, SHEET_SLOT_ORDER, buildNanoBananaPromptForSlot, canvasFromFile,
  framesFromImageForSlot, stripDataUrl
} from '@/lib/game/sprites';

interface Props {
  sprites: SpriteSet;
  sheets: SlotSheets;
  onSheetsChange: (next: SlotSheets) => void;
  subject: string;
  artStyle: ArtStyle;
  onStatus: (msg: string) => void;
}

function framesOf(sprites: SpriteSet, slot: SheetSlot): HTMLCanvasElement[] {
  switch (slot) {
    case 'heroIdle': return sprites.heroIdle;
    case 'heroRun': return sprites.heroRun;
    case 'heroJump': return sprites.heroJump;
    case 'heroAttack': return sprites.heroAttack;
    case 'vfx': return sprites.vfxFrames;
    case 'enemy': return sprites.enemyFrames.slice(0, 1);
    case 'item': return sprites.itemCanvas ? [sprites.itemCanvas] : [];
  }
}

/** Gestor de hojas por acción: una ranura por animación, subida de PNG, fondo automático y prompt de Nano Banana. */
export default function SlotSheetManager({ sprites, sheets, onSheetsChange, subject, artStyle, onStatus }: Props) {
  const [slot, setSlot] = useState<SheetSlot>('heroRun');
  const [autoBg, setAutoBg] = useState(true);
  const stripRef = useRef<HTMLCanvasElement | null>(null);
  const meta = SHEET_SLOT_META[slot];
  const frames = framesOf(sprites, slot);

  useEffect(() => {
    const c = stripRef.current;
    if (!c) return;
    const count = Math.max(1, frames.length);
    c.width = count * 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = artStyle !== 'pixel16';
    ctx.clearRect(0, 0, c.width, c.height);
    frames.forEach((f, i) => {
      ctx.drawImage(f, i * 64, 0, 64, 64);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.strokeRect(i * 64 + 0.5, 0.5, 63, 63);
    });
  }, [frames, artStyle]);

  const copyPrompt = async () => {
    const text = buildNanoBananaPromptForSlot(slot, subject, artStyle);
    try {
      await navigator.clipboard.writeText(text);
      onStatus(`✓ Prompt copiado para «${meta.title}». Pégalo en Gemini / AI Studio y sube el PNG aquí.`);
    } catch {
      onStatus('⚠ No se pudo copiar al portapapeles.');
    }
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const src = await canvasFromFile(file, autoBg);
      const strip = stripDataUrl(framesFromImageForSlot(src, slot));
      onSheetsChange({ ...sheets, [slot]: strip });
      onStatus(`✓ Hoja «${meta.short}» cargada${autoBg ? ' (fondo liso eliminado)' : ''}.`);
    } catch {
      onStatus('⚠ No se pudo leer esa imagen.');
    }
  };

  const reset = () => {
    const next = { ...sheets };
    delete next[slot];
    onSheetsChange(next);
    onStatus(`↺ «${meta.short}» vuelve al sprite generado.`);
  };

  return (
    <div className="bg-forge-950 border border-forge-800 rounded-xl p-2.5 space-y-2" data-testid="slot-manager">
      <p className="text-[11px] font-bold text-indigo-300">🎞️ Hojas por acción (una ranura por animación)</p>
      <div className="grid grid-cols-4 gap-1 text-[10px]">
        {SHEET_SLOT_ORDER.map(k => (
          <button key={k} type="button" data-slot={k} onClick={() => setSlot(k)}
            className={`py-1.5 px-1 rounded-lg border font-bold cursor-pointer ${k === 'item' ? 'col-span-2' : ''} ${
              slot === k
                ? 'bg-indigo-500/25 text-indigo-200 border-indigo-400/50'
                : 'bg-forge-900 text-zinc-400 hover:text-zinc-200 border-forge-800'
            }`}>
            {SHEET_SLOT_META[k].short}{sheets[k] ? ' ●' : ''}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-zinc-200">{meta.title}</span>
        <span className="text-[9px] font-mono text-zinc-500 shrink-0">{meta.sizeBadge}</span>
      </div>
      <div className="checker-dark rounded-lg overflow-x-auto p-1">
        <canvas ref={stripRef} height={64} className={`h-16 ${artStyle === 'pixel16' ? 'pixelated' : ''}`} />
      </div>
      <p className="text-[10px] font-mono text-zinc-400">{meta.guide}</p>

      <label className="flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer select-none">
        <input type="checkbox" checked={autoBg} onChange={e => setAutoBg(e.target.checked)} className="accent-emerald-400" />
        Quitar fondo liso (blanco/color) al subir
      </label>

      <div className="grid grid-cols-3 gap-1.5">
        <button type="button" onClick={() => void copyPrompt()}
          className="py-1.5 px-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35 text-[10px] font-bold cursor-pointer">
          📋 Copiar prompt
        </button>
        <label className="py-1.5 px-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35 text-[10px] font-bold text-center cursor-pointer">
          📂 Subir PNG
          <input type="file" accept="image/*" className="hidden" data-testid="slot-upload"
            onChange={e => { void onUpload(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <button type="button" onClick={reset} disabled={!sheets[slot]}
          className="py-1.5 px-1 rounded-lg bg-forge-800 hover:bg-forge-700 disabled:opacity-40 text-zinc-300 border border-forge-700 text-[10px] font-bold cursor-pointer">
          ↺ Quitar hoja
        </button>
      </div>
    </div>
  );
}
