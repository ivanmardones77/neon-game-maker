'use client';

import React, { useEffect, useRef, useState } from 'react';
import { buildZip } from '@/lib/zip';
import type { ArtStyle, SheetSlot, SlotSheets, SpriteSet } from '@/lib/game/types';
import {
  SHEET_SLOT_META, SHEET_SLOT_ORDER, buildNanoBananaPromptForSlot, canvasFromFile,
  loadImage, processEnvImage, processSlotImage, removeSolidBgFromCanvas, sheetFromFrames, stripDataUrl
} from '@/lib/game/sprites';

interface Props {
  sprites: SpriteSet;
  sheets: SlotSheets;
  onSheetsChange: (next: SlotSheets) => void;
  subject: string;
  artStyle: ArtStyle;
  onStatus: (msg: string) => void;
  /** Clave de Gemini (BYOK): si existe se activa la generación con Nano Banana */
  apiKey: string;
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
    case 'bgMid': return sprites.midBgCanvas ? [sprites.midBgCanvas] : [];
    case 'boss': return sprites.bossCanvas ? [sprites.bossCanvas] : [];
    case 'bg': return sprites.bgCanvas ? [sprites.bgCanvas] : [];
    case 'platform': return sprites.platCanvas ? [sprites.platCanvas] : [];
  }
}

/** Gestor de hojas por acción: una ranura por animación, subida de PNG, fondo automático y prompt de Nano Banana. */
export default function SlotSheetManager({ sprites, sheets, onSheetsChange, subject, artStyle, onStatus, apiKey }: Props) {
  const [slot, setSlot] = useState<SheetSlot>('heroRun');
  const [autoBg, setAutoBg] = useState(true);
  const [busy, setBusy] = useState(false);
  const [enemySubject, setEnemySubject] = useState('');
  const [lock, setLock] = useState(true);
  const [customPrompts, setCustomPrompts] = useState<Partial<Record<SheetSlot, string>>>({});
  const heroScaleRef = useRef<number | undefined>(undefined);
  const sheetsRef = useRef(sheets);
  sheetsRef.current = sheets;
  const stripRef = useRef<HTMLCanvasElement | null>(null);
  const meta = SHEET_SLOT_META[slot];
  const frames = framesOf(sprites, slot);

  useEffect(() => {
    const c = stripRef.current;
    if (!c) return;
    const isEnvSlot = slot === 'bg' || slot === 'platform' || slot === 'bgMid';
    const count = isEnvSlot ? 4 : Math.max(1, frames.length);
    c.width = count * 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = artStyle !== 'pixel16';
    ctx.clearRect(0, 0, c.width, c.height);
    if (isEnvSlot && frames[0]) ctx.drawImage(frames[0], 0, 0, c.width, 64);
    else frames.forEach((f, i) => {
      ctx.drawImage(f, i * 64, 0, 64, 64);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.strokeRect(i * 64 + 0.5, 0.5, 63, 63);
    });
  }, [frames, artStyle, slot]);

  const montageRef = useRef<HTMLCanvasElement | null>(null);

  // Montaje escénico en vivo: fondo + parallax + suelo + actores, para comprobar que el arte encaja
  useEffect(() => {
    const c = montageRef.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const W = c.width, H = c.height;
    ctx.clearRect(0, 0, W, H);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0b091a'); grad.addColorStop(1, '#241336');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    if (sprites.bgCanvas) ctx.drawImage(sprites.bgCanvas, 0, 0, W, H);
    if (sprites.midBgCanvas) ctx.drawImage(sprites.midBgCanvas, 0, 0, W, H);
    const gy = H - 26;
    if (sprites.platCanvas) for (let x = 0; x < W; x += 84) ctx.drawImage(sprites.platCanvas, x, gy, 84, 26);
    else { ctx.fillStyle = '#1e2235'; ctx.fillRect(0, gy, W, 26); }
    ctx.imageSmoothingEnabled = artStyle !== 'pixel16';
    const hero = sprites.heroIdle[0];
    if (hero) ctx.drawImage(hero, 40, gy - 62, 64, 64);
    if (sprites.itemCanvas) ctx.drawImage(sprites.itemCanvas, 130, gy - 52, 24, 24);
    const en = sprites.enemyFrames[0];
    if (en) { ctx.drawImage(en, W - 190, gy - 50, 52, 52); ctx.drawImage(en, W - 130, gy - 50, 52, 52); }
    const boss = sprites.bossCanvas || en;
    if (boss) ctx.drawImage(boss, W - 90, gy - 86, 88, 88);
    const vfx = sprites.vfxFrames[2];
    if (vfx) ctx.drawImage(vfx, 100, gy - 60, 48, 48);
  }, [sprites, artStyle]);

  const downloadPack = async () => {
    const toBytes = (cv: HTMLCanvasElement) => new Promise<Uint8Array>((res, rej) => cv.toBlob(async b => b ? res(new Uint8Array(await b.arrayBuffer())) : rej(new Error('png')), 'image/png'));
    const entries: [string, HTMLCanvasElement | null][] = [
      ['hero_idle.png', sprites.heroIdle.length ? sheetFromFrames(sprites.heroIdle) : null],
      ['hero_run.png', sprites.heroRun.length ? sheetFromFrames(sprites.heroRun) : null],
      ['hero_jump.png', sprites.heroJump.length ? sheetFromFrames(sprites.heroJump) : null],
      ['hero_attack.png', sprites.heroAttack.length ? sheetFromFrames(sprites.heroAttack) : null],
      ['vfx.png', sprites.vfxFrames.length ? sheetFromFrames(sprites.vfxFrames) : null],
      ['enemy.png', sprites.enemyFrames.length ? sheetFromFrames(sprites.enemyFrames) : null],
      ['item.png', sprites.itemCanvas],
      ['boss.png', sprites.bossCanvas ?? null],
      ['background.png', sprites.bgCanvas ?? null],
      ['parallax_mid.png', sprites.midBgCanvas ?? null],
      ['platform.png', sprites.platCanvas ?? null]
    ];
    try {
      const files: { name: string; data: Uint8Array }[] = [];
      for (const [name, cv] of entries) if (cv) files.push({ name, data: await toBytes(cv) });
      const blob = buildZip(files);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'nanoarcade_asset_pack.zip';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      onStatus(`✓ Pack descargado (${files.length} PNG en un ZIP).`);
    } catch {
      onStatus('⚠ No se pudo crear el ZIP.');
    }
  };

  const copyPrompt = async () => {
    const text = buildNanoBananaPromptForSlot(slot, subject, artStyle);
    try {
      await navigator.clipboard.writeText(text);
      onStatus(`✓ Prompt copiado para «${meta.title}». Pégalo en Gemini / AI Studio y sube el PNG aquí.`);
    } catch {
      onStatus('⚠ No se pudo copiar al portapapeles.');
    }
  };

  const putSlot = (target: SheetSlot, src: HTMLCanvasElement) => {
    if (target === 'bg' || target === 'platform' || target === 'bgMid') {
      const env = processEnvImage(src, target);
      const url = target === 'bg' ? env.toDataURL('image/jpeg', 0.82) : env.toDataURL('image/png');
      sheetsRef.current = { ...sheetsRef.current, [target]: url };
      onSheetsChange(sheetsRef.current);
      return url;
    }
    const { frames, heroScale } = processSlotImage(src, target, { heroScale: heroScaleRef.current });
    if (heroScale && !heroScaleRef.current) heroScaleRef.current = heroScale;
    const url = stripDataUrl(frames);
    sheetsRef.current = { ...sheetsRef.current, [target]: url };
    onSheetsChange(sheetsRef.current);
    return url;
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const src = await canvasFromFile(file, autoBg && slot !== 'bg' && slot !== 'platform');
      putSlot(slot, src);
      onStatus(`✓ Hoja «${meta.short}» cargada${autoBg ? ' (fondo liso eliminado)' : ''}.`);
    } catch {
      onStatus('⚠ No se pudo leer esa imagen.');
    }
  };

  const generateOne = async (target: SheetSlot, referenceDataUrl?: string): Promise<boolean> => {
    const isEnv = target === 'bg' || target === 'platform';
    const useLock = lock && !!referenceDataUrl && target !== 'heroIdle';
    const isHeroSlot = target === 'heroRun' || target === 'heroJump' || target === 'heroAttack';
    const isSingle = target === 'item' || target === 'boss';
    const custom = customPrompts[target]?.trim();
    const who = custom || (target === 'enemy' ? (enemySubject.trim() || `enemy monster of: ${subject}`) : target === 'boss' ? `colossal boss of: ${subject}` : subject);
    const prompt = buildNanoBananaPromptForSlot(target, who, artStyle);
    const res = await fetch('/api/sprites/slot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-gemini-key': apiKey },
      body: JSON.stringify({ prompt, aspectRatio: target === 'bg' || target === 'bgMid' ? '16:9' : isSingle || target === 'enemy' ? '1:1' : '4:1', referenceDataUrl: useLock || isHeroSlot ? referenceDataUrl : undefined, referenceMode: isHeroSlot ? 'character' : 'style' })
    });
    const data = await res.json();
    if (!res.ok || !data.imageDataUrl) throw new Error(data.error || `HTTP ${res.status}`);
    const img = await loadImage(data.imageDataUrl);
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    c.getContext('2d')!.drawImage(img, 0, 0);
    putSlot(target, isEnv ? c : removeSolidBgFromCanvas(c, 70));
    return true;
  };

  const generateSlot = async () => {
    if (!apiKey) { onStatus('🔑 Pega tu clave de Gemini en «Usar API Key Nano Banana» para generar con IA.'); return; }
    setBusy(true);
    onStatus(`🍌 Generando «${meta.short}» con Nano Banana…`);
    try {
      const refSlot = (['heroIdle', 'heroRun', 'heroJump', 'heroAttack'] as SheetSlot[]).find(k => k !== slot && sheetsRef.current[k]);
      await generateOne(slot, refSlot ? sheetsRef.current[refSlot] : undefined);
      onStatus(`✓ «${meta.short}» generada con Nano Banana.`);
    } catch (e) {
      onStatus(`⚠ ${e instanceof Error ? e.message : 'No se pudo generar'}`);
    } finally { setBusy(false); }
  };

  const generateEnv = async () => {
    if (!apiKey) { onStatus('🔑 Pega tu clave de Gemini en «Usar API Key Nano Banana» para generar con IA.'); return; }
    setBusy(true);
    try {
      const list: SheetSlot[] = ['bg', 'bgMid', 'platform', 'vfx'];
      const ref = sheetsRef.current.heroIdle;
      for (let i = 0; i < list.length; i++) {
        onStatus(`🌍 ${i + 1}/4 · ${SHEET_SLOT_META[list[i]].short}…`);
        await generateOne(list[i], ref);
      }
      onStatus('✓ Pack de entorno generado (fondo, plataforma y VFX). Pulsa «Reiniciar» para verlo.');
    } catch (e) {
      onStatus(`⚠ ${e instanceof Error ? e.message : 'No se pudo generar'}`);
    } finally { setBusy(false); }
  };

  const generateAll = async () => {
    if (!apiKey) { onStatus('🔑 Pega tu clave de Gemini en «Usar API Key Nano Banana» para generar con IA.'); return; }
    setBusy(true);
    heroScaleRef.current = undefined;
    try {
      onStatus('🍌 1/11 · Héroe quieto (define al personaje)…');
      await generateOne('heroIdle');
      const ref = sheetsRef.current.heroIdle;
      const rest: SheetSlot[] = ['heroRun', 'heroJump', 'heroAttack', 'vfx', 'enemy', 'item', 'boss', 'bg', 'bgMid', 'platform'];
      for (let i = 0; i < rest.length; i++) {
        onStatus(`🍌 ${i + 2}/11 · ${SHEET_SLOT_META[rest[i]].short}…`);
        await generateOne(rest[i], ref);
      }
      onStatus('✓ Arte completo generado con Nano Banana. Pulsa «Reiniciar» para probarlo.');
    } catch (e) {
      onStatus(`⚠ ${e instanceof Error ? e.message : 'No se pudo generar'}`);
    } finally { setBusy(false); }
  };

  const reset = () => {
    const next = { ...sheetsRef.current };
    delete next[slot];
    sheetsRef.current = next;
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

      <div className="bg-forge-900 border border-sky-500/30 rounded-lg p-1.5 space-y-1">
        <div className="flex justify-between text-[10px] font-mono"><span className="text-sky-300 font-bold">🎬 Montaje en vivo (coherencia visual)</span><span className="text-zinc-500">fondo + parallax + suelo + actores</span></div>
        <canvas ref={montageRef} width={420} height={108} className="w-full h-24 rounded border border-forge-700 block" />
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

      <label className="flex items-center gap-1.5 text-[10px] text-amber-300 cursor-pointer">
        <input type="checkbox" checked={lock} onChange={e => setLock(e.target.checked)} className="accent-amber-400" />
        🔒 Lock de estilo: usa tu héroe como referencia visual en todas las ranuras
      </label>
      <input type="text" value={customPrompts[slot] ?? ''} onChange={e => setCustomPrompts(p => ({ ...p, [slot]: e.target.value }))}
        placeholder={`Qué dibujar en «${meta.short}» (opcional; sustituye al sujeto general)`}
        className="w-full bg-forge-900 border border-forge-700 rounded-lg px-2.5 py-1 text-[11px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-400" />
      <input type="text" value={enemySubject} onChange={e => setEnemySubject(e.target.value)}
        placeholder="Enemigo para la IA (ej. demonio rojo manga con alas)"
        className="w-full bg-forge-900 border border-forge-700 rounded-lg px-2.5 py-1 text-[11px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-400" />
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" onClick={() => void generateSlot()} disabled={busy}
          className="py-1.5 px-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-50 text-emerald-200 border border-emerald-500/40 text-[10px] font-bold cursor-pointer">
          {busy ? '⏳ Generando…' : '🍌 Generar esta ranura'}
        </button>
        <button type="button" onClick={() => void generateAll()} disabled={busy}
          className="py-1.5 px-1 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 disabled:opacity-50 text-zinc-950 border border-emerald-300 text-[10px] font-extrabold cursor-pointer">
          🍌 Generar todo el arte (11)
        </button>
      </div>
      <button type="button" onClick={() => void downloadPack()}
        className="w-full py-1.5 px-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/35 text-[10px] font-bold cursor-pointer">
        📦 Descargar pack completo (ZIP de PNG)
      </button>
      <button type="button" onClick={() => void generateEnv()} disabled={busy}
        className="w-full py-1.5 px-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 disabled:opacity-50 text-indigo-200 border border-indigo-500/40 text-[10px] font-bold cursor-pointer">
        🌍 Generar pack de entorno (fondo + parallax + plataforma + VFX)
      </button>
      {!apiKey && <p className="text-[10px] text-amber-300/80">Sin clave: usa «Copiar prompt» + «Subir PNG» (Gemini web) o pega tu clave abajo.</p>}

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
