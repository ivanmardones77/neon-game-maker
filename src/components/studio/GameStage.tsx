'use client';

import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { CONTROL_HINTS, TEMPLATE_LABELS } from '@/lib/presets';
import { GameEngine } from '@/lib/game/engine';
import type { GameSpec, GhostFrame, HudState, Platform, RogueCard, SpriteSet } from '@/lib/game/types';

export interface StageHandle {
  reset: () => void;
  setEditorMode: (on: boolean) => void;
  getEngine: () => GameEngine | null;
}

interface Props {
  spec: GameSpec;
  sprites: SpriteSet;
  initialBest?: number;
  ghostFrames?: GhostFrame[] | null;
  /** false = oculta el editor visual y su tecla [E] (p. ej. sala pública) */
  editable?: boolean;
  onPlatformAdded?: (p: Platform) => void;
  onClearPlatforms?: () => void;
  onEditorModeChange?: (on: boolean) => void;
  onGameOver?: (score: number, ghost: GhostFrame[]) => void;
  onSaveScore: (nick: string, score: number, ghost: GhostFrame[]) => Promise<void> | void;
}

const INITIAL_HUD: HudState = {
  hp: 3, maxHp: 3, score: 0, best: 0, level: 1, xpPct: 0, phaseLabel: 'FASE 1 · ALBA', combo: 1, dashReady: true
};

const GameStage = forwardRef<StageHandle, Props>(function GameStage(
  { spec, sprites, initialBest = 1450, ghostFrames, editable = true, onPlatformAdded, onClearPlatforms, onEditorModeChange, onGameOver, onSaveScore },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudState>({ ...INITIAL_HUD, best: initialBest });
  const [cards, setCards] = useState<RogueCard[] | null>(null);
  const [over, setOver] = useState<{ score: number; ghost: GhostFrame[] } | null>(null);
  const [editorOn, setEditorOn] = useState(false);
  const [brush, setBrush] = useState<'platform' | 'trampoline'>('platform');
  const [nick, setNick] = useState('Player1');
  const [saving, setSaving] = useState(false);

  // Los callbacks viven en una ref para que el motor no se recree en cada render.
  const propsRef = useRef({ onPlatformAdded, onClearPlatforms, onEditorModeChange, onGameOver });
  propsRef.current = { onPlatformAdded, onClearPlatforms, onEditorModeChange, onGameOver };

  // Motor: se crea una vez por montaje.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(spec, {
      onHud: setHud,
      onLevelUp: setCards,
      onGameOver: (score, ghost) => {
        setOver({ score, ghost });
        propsRef.current.onGameOver?.(score, ghost);
      },
      onPlatformAdded: p => propsRef.current.onPlatformAdded?.(p),
      onEditorMode: on => {
        setEditorOn(on);
        propsRef.current.onEditorModeChange?.(on);
      }
    });
    engine.setBestScore(initialBest);
    engine.setSprites(sprites);
    if (ghostFrames?.length) engine.setGhost(ghostFrames);
    engine.attach(canvas);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { engineRef.current?.setSpec(spec); }, [spec]);
  useEffect(() => { engineRef.current?.setSprites(sprites); }, [sprites]);
  useEffect(() => { if (ghostFrames?.length) engineRef.current?.setGhost(ghostFrames); }, [ghostFrames]);
  useEffect(() => { engineRef.current?.setBestScore(initialBest); }, [initialBest]);
  useEffect(() => { engineRef.current?.setEditorBrush(brush); }, [brush]);
  useEffect(() => { if (engineRef.current) engineRef.current.editable = editable; }, [editable]);

  useImperativeHandle(ref, () => ({
    reset: () => {
      setCards(null);
      setOver(null);
      engineRef.current?.resetMatch();
    },
    setEditorMode: on => engineRef.current?.setEditorMode(on),
    getEngine: () => engineRef.current
  }));

  const restart = () => {
    setCards(null);
    setOver(null);
    engineRef.current?.resetMatch();
  };

  const clearPlatforms = () => {
    engineRef.current?.setSpec({ ...spec, customPlatforms: [] }, { reset: true });
    propsRef.current.onClearPlatforms?.();
  };

  const holdKey = (code: string) => ({
    onMouseDown: () => engineRef.current?.setKey(code, true),
    onMouseUp: () => engineRef.current?.setKey(code, false),
    onMouseLeave: () => engineRef.current?.setKey(code, false),
    onTouchStart: (e: React.TouchEvent) => { e.preventDefault(); engineRef.current?.setKey(code, true); },
    onTouchEnd: () => engineRef.current?.setKey(code, false)
  });

  const submitScore = async () => {
    if (!over) return;
    setSaving(true);
    try {
      await onSaveScore(nick.trim() || 'Player1', over.score, over.ghost);
    } finally {
      setSaving(false);
      restart();
    }
  };

  return (
    <div className="bg-forge-900 border border-forge-700/80 rounded-xl overflow-hidden flex flex-col shadow-md">
      {/* HUD */}
      <div className="px-4 py-2 bg-forge-850 border-b border-forge-700/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs sm:text-sm font-extrabold text-white">{spec.title}</span>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            {TEMPLATE_LABELS[spec.template]}
          </span>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
            {hud.phaseLabel}
          </span>
        </div>
        <div className="flex items-center gap-2.5 text-xs font-mono">
          <span className="text-sky-300 font-bold">LVL {hud.level}</span>
          <span className="text-rose-400 font-bold">HP: {hud.hp}/{hud.maxHp}</span>
          {hud.combo > 1 && (
            <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/40 font-bold">
              ×{hud.combo}
            </span>
          )}
          <span className="text-amber-300 font-bold">SCORE: {hud.score}</span>
          <span className="text-cyan-300">BEST: {hud.best}</span>
          <button
            type="button"
            onClick={restart}
            className="px-2 py-1 rounded bg-forge-800 hover:bg-forge-700 text-zinc-200 border border-forge-700 text-[10px] cursor-pointer"
          >
            ↻ Reiniciar
          </button>
        </div>
      </div>

      {/* Barra de experiencia */}
      <div className="w-full h-1.5 bg-forge-950 border-b border-forge-800 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-sky-400 via-indigo-400 to-fuchsia-400 transition-all duration-200"
          style={{ width: `${hud.xpPct}%` }}
        />
      </div>

      {/* Lienzo 60 FPS */}
      <div className="relative w-full h-[360px] sm:h-[400px] bg-forge-950 select-none overflow-hidden">
        <canvas ref={canvasRef} className="w-full h-full block" />

        {editable && editorOn && (
          <div className="absolute top-3 left-3 bg-forge-900/95 border border-amber-500/40 rounded-xl px-3 py-1.5 flex items-center gap-2 text-[11px] font-mono shadow-xl z-10">
            <span className="text-amber-300 font-bold">✏️ MODO EDITOR:</span>
            <button
              type="button"
              onClick={() => setBrush('platform')}
              className={`px-2 py-0.5 rounded border cursor-pointer ${brush === 'platform' ? 'bg-amber-500/25 text-amber-200 border-amber-400/50' : 'bg-forge-800 text-zinc-300 border-forge-700'}`}
            >
              Plataforma
            </button>
            <button
              type="button"
              onClick={() => setBrush('trampoline')}
              className={`px-2 py-0.5 rounded border cursor-pointer ${brush === 'trampoline' ? 'bg-amber-500/25 text-amber-200 border-amber-400/50' : 'bg-forge-800 text-emerald-300 border-forge-700'}`}
            >
              Trampolín ▲
            </button>
            <button
              type="button"
              onClick={clearPlatforms}
              className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/35 cursor-pointer"
            >
              Limpiar
            </button>
          </div>
        )}

        {cards && (
          <div className="absolute inset-0 bg-forge-950/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4 text-center z-20">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-widest bg-sky-500/20 text-sky-300 border border-sky-500/40">
              ¡Subida de Nivel! Elige una Mejora
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-w-2xl w-full">
              {cards.map(card => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    engineRef.current?.pickCard(card.id);
                    setCards(null);
                  }}
                  className="bg-forge-900 hover:bg-forge-800 border border-sky-500/40 hover:border-amber-400 rounded-xl p-3 text-left flex flex-col justify-between gap-2 transition shadow-lg cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-sky-500/20 text-sky-300">{card.tag}</span>
                    <span className="text-xs">✨</span>
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-extrabold text-white">{card.title}</p>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-snug">{card.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {over && (
          <div className="absolute inset-0 bg-forge-950/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4 text-center z-20">
            <p className="text-xs font-mono uppercase tracking-widest text-rose-400">Fin de la Partida</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">Puntuación: {over.score}</h2>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={16}
                value={nick}
                onChange={e => setNick(e.target.value)}
                placeholder="Tu nick"
                className="bg-forge-900 border border-forge-700 rounded-lg px-3 py-1.5 text-xs font-mono text-emerald-300 focus:outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                disabled={saving}
                onClick={submitScore}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                Guardar Récord &amp; Jugar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Controles */}
      <div className="px-4 py-2 bg-forge-850 border-t border-forge-700/80 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
        <div>{CONTROL_HINTS[spec.template]}</div>
        <div className="flex items-center gap-1.5">
          <button type="button" {...holdKey('ArrowLeft')} className="px-2.5 py-1 rounded bg-forge-800 active:bg-forge-700 text-zinc-200 border border-forge-700 cursor-pointer">◀</button>
          <button type="button" {...holdKey('ArrowRight')} className="px-2.5 py-1 rounded bg-forge-800 active:bg-forge-700 text-zinc-200 border border-forge-700 cursor-pointer">▶</button>
          <button type="button" onClick={() => engineRef.current?.jump()} className="px-2.5 py-1 rounded bg-emerald-500/20 active:bg-emerald-500/40 text-emerald-300 border border-emerald-500/30 cursor-pointer">Saltar</button>
          <button type="button" onClick={() => engineRef.current?.dash()} className="px-2.5 py-1 rounded bg-cyan-500/20 active:bg-cyan-500/40 text-cyan-300 border border-cyan-500/30 cursor-pointer">Dash</button>
          <button type="button" onClick={() => engineRef.current?.attack()} className="px-2.5 py-1 rounded bg-amber-500/20 active:bg-amber-500/40 text-amber-300 border border-amber-500/30 cursor-pointer">Atacar</button>
        </div>
      </div>
    </div>
  );
});

export default GameStage;
