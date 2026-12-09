'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { GAME_PRESETS, TEMPLATE_LABELS, type ArtStyle, type GamePreset, type Template } from '@/lib/presets';
import { proceduralBgm, soundSynth } from '@/lib/game/audio';
import {
  buildNeonSqlInsert, decodeSpecFromHash, deriveSpecFromPrompt, encodeSpecForHash,
  normalizePlatforms, parseCharacterAndStylePrompt, regenerateSprites, specFromPreset
} from '@/lib/game/spec';
import {
  downloadCanvasPng, framesFromUpload, loadImage, loadSprites, sheetFromFrames
} from '@/lib/game/sprites';
import { buildStandalonePlayableHtml } from '@/lib/game/standalone';
import type { GameSpec, GhostFrame, Platform, SlotSheets, SpriteSet } from '@/lib/game/types';
import GameStage, { type StageHandle } from './GameStage';
import PixelPainter from './PixelPainter';
import PresetGallery from './PresetGallery';
import PublishedGames from './PublishedGames';
import SlotSheetManager from './SlotSheetManager';

const EMPTY_SPRITES: SpriteSet = { heroIdle: [], heroRun: [], heroJump: [], heroAttack: [], vfxFrames: [], enemyFrames: [], itemCanvas: null };
const SAMPLE_BOARD = [
  { player_name: 'KitsuneDev', score: 1450 },
  { player_name: 'NeonRunner', score: 980 },
  { player_name: 'CupheadFan', score: 620 }
];
const ART_STYLES: { id: ArtStyle; label: string }[] = [
  { id: 'classic_cine', label: '🎬 Cine 2D' },
  { id: 'rubberhose', label: '✒️ 1930s Ink' },
  { id: 'sakuga', label: '🔥 Sakuga' },
  { id: 'pixel16', label: '👾 Pixel 16-bit' }
];
const TEMPLATES: { id: Template; label: string }[] = [
  { id: 'platformer', label: '🏃 Plataformas' },
  { id: 'survivor', label: '🌀 Survivor 360°' },
  { id: 'runner', label: '⚡ Runner' },
  { id: 'boss_arena', label: '👑 Boss Arena' }
];
const STEPS = ['Idea', 'Sprites', 'Ajustes', 'Publicar'];

function Thumb({ source, label, pixelated }: { source: HTMLCanvasElement | null | undefined; label: string; pixelated?: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = !pixelated;
    ctx.clearRect(0, 0, 64, 64);
    if (source) ctx.drawImage(source, 0, 0);
  }, [source, pixelated]);
  return (
    <div className="bg-forge-950 border border-forge-800 rounded-xl p-2.5 flex flex-col items-center gap-1.5">
      <div className="w-full h-16 checker-dark rounded-lg flex items-center justify-center overflow-hidden">
        <canvas ref={ref} width={64} height={64} className={`w-14 h-14 object-contain ${pixelated ? 'pixelated' : ''}`} />
      </div>
      <span className="text-[11px] font-semibold text-zinc-200">{label}</span>
    </div>
  );
}

export default function Studio() {
  const stageRef = useRef<StageHandle>(null);

  const [spec, setSpec] = useState<GameSpec>(() => specFromPreset(GAME_PRESETS[0]));
  const [promptText, setPromptText] = useState(GAME_PRESETS[0].prompt);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(GAME_PRESETS[0].id);
  const [step, setStep] = useState(1);
  const [sprites, setSprites] = useState<SpriteSet>(EMPTY_SPRITES);
  const [customSheet, setCustomSheet] = useState<string | null>(null);
  const [pixelSheet, setPixelSheet] = useState<string | null>(null);
  const [slotSheets, setSlotSheets] = useState<SlotSheets>(() => ({ ...(GAME_PRESETS[0].sheets ?? {}) }));
  const [creator, setCreator] = useState('Creador Indie');
  const [painterEnabled, setPainterEnabled] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [editorOn, setEditorOn] = useState(false);
  const [bgmOn, setBgmOn] = useState(false);
  const [sfxOn, setSfxOn] = useState(true);
  const [neon, setNeon] = useState<{ connected: boolean; reason?: string } | null>(null);
  const [board, setBoard] = useState(SAMPLE_BOARD);
  const [codeView, setCodeView] = useState<'gamespec' | 'sql'>('gamespec');
  const [lastNick, setLastNick] = useState('Player1');
  const [lastScore, setLastScore] = useState(0);
  const [resetTick, setResetTick] = useState(0);
  const [publishedTick, setPublishedTick] = useState(0);
  const [ghost, setGhost] = useState<GhostFrame[] | null>(null);
  const [spritePrompt, setSpritePrompt] = useState('');

  const effectiveSheet = painterEnabled ? pixelSheet : customSheet;
  const fullSpec = useMemo<GameSpec>(
    () => ({ ...spec, sheetDataUrl: effectiveSheet, creator: creator.trim() || 'Creador Indie', sheets: Object.keys(slotSheets).length ? slotSheets : undefined }),
    [spec, effectiveSheet, creator, slotSheets]
  );
  const bestScore = Math.max(1450, ...board.map(r => r.score));

  // Carga inicial: BYOK, hash compartido, estado de Neon
  useEffect(() => {
    try { setApiKey(localStorage.getItem('nb3_byok') || ''); } catch { /* sin storage */ }

    const shared = decodeSpecFromHash(window.location.hash);
    if (shared) {
      setSpec(prev => ({
        ...prev,
        ...shared,
        theme: { ...prev.theme, ...shared.theme },
        physics: { ...prev.physics, ...shared.physics },
        customPlatforms: normalizePlatforms(shared.customPlatforms)
      }));
      if (shared.prompt) setPromptText(shared.prompt);
      setSelectedPresetId(GAME_PRESETS.find(p => p.prompt === shared.prompt)?.id ?? null);
      setResetTick(t => t + 1);
    }

    fetch('/api/health').then(r => r.json()).then(setNeon).catch(() => setNeon({ connected: false }));
  }, []);

  // Sprites RGBA: procedurales por tema/estilo, con hoja personalizada opcional
  useEffect(() => {
    let cancelled = false;
    loadSprites(spec.theme, spec.artStyle, { sheetDataUrl: effectiveSheet, sheets: slotSheets, arch: spec.heroArchetype, seed: spec.spriteSeed ?? 0 })
      .then(s => { if (!cancelled) setSprites(s); });
    return () => { cancelled = true; };
  }, [spec.theme, spec.artStyle, effectiveSheet, slotSheets, spec.heroArchetype, spec.spriteSeed]);

  // Reinicio de partida tras cambiar spec (los efectos de GameStage ya han aplicado el spec)
  useEffect(() => {
    if (resetTick > 0) stageRef.current?.reset();
  }, [resetTick]);

  useEffect(() => {
    try { if (apiKey) localStorage.setItem('nb3_byok', apiKey); } catch { /* sin storage */ }
  }, [apiKey]);
  useEffect(() => { soundSynth.enabled = sfxOn; }, [sfxOn]);
  useEffect(() => {
    proceduralBgm.enabled = bgmOn;
    if (bgmOn) soundSynth.ensure();
  }, [bgmOn]);

  const syncLeaderboard = useCallback(async (slug: string) => {
    try {
      const rows = await fetch(`/api/leaderboard?slug=${encodeURIComponent(slug)}`).then(r => r.json());
      if (Array.isArray(rows) && rows.length) {
        setBoard(rows.map((r: { player_name: string; score: number }) => ({ player_name: r.player_name, score: Number(r.score) })));
      }
      const g = await fetch(`/api/leaderboard?slug=${encodeURIComponent(slug)}&ghost=1`).then(r => r.json());
      if (Array.isArray(g?.ghostFrames)) setGhost(g.ghostFrames);
    } catch { /* modo local */ }
  }, []);

  // ------------------------------------------------------------ acciones

  const applyPreset = (p: GamePreset) => {
    setSelectedPresetId(p.id);
    setPromptText(p.prompt);
    setSpec(deriveSpecFromPrompt(specFromPreset(p), p.prompt));
    if (!painterEnabled) setCustomSheet(null);
    setSlotSheets({ ...(p.sheets ?? {}) });
    setStatus(`✓ Preset «${p.shortTitle}» cargado.`);
    setResetTick(t => t + 1);
  };

  const applySpritePrompt = () => {
    const val = spritePrompt.trim();
    if (!val) return;
    setSpec(s => parseCharacterAndStylePrompt(s, val));
    setStatus(`✓ Personaje y estilo aplicados desde «${val}».`);
  };

  const regenSprites = () => {
    setSpec(s => regenerateSprites(s));
    setCustomSheet(null);
    setSlotSheets({});
    setPainterEnabled(false);
  };

  const randomPreset = () => {
    const pool = GAME_PRESETS.filter(p => p.id !== selectedPresetId);
    applyPreset(pool[Math.floor(Math.random() * pool.length)]);
  };

  const liveTest = () => {
    setStep(2);
    regenSprites();
    setResetTick(t => t + 1);
    setTimeout(() => stageRef.current?.getEngine()?.jump(), 450);
    setTimeout(() => stageRef.current?.getEngine()?.attack(), 650);
  };

  const buildGame = async () => {
    setBuilding(true);
    setStatus('⚡ Compilando GameSpec JSONB y generando sprites RGBA 4-canales...');
    const derived = parseCharacterAndStylePrompt(deriveSpecFromPrompt(spec, promptText), promptText);
    setSpec(derived);
    try {
      if (apiKey) {
        try { localStorage.setItem('nb3_byok', apiKey); } catch { /* sin storage */ }
        const res = await fetch('/api/sprites', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-gemini-key': apiKey },
          body: JSON.stringify({ prompt: derived.prompt, artStyle: derived.artStyle })
        });
        const data = await res.json();
        if (data.sheetDataUrl) {
          setCustomSheet(data.sheetDataUrl);
          setStatus(`✓ Sprites RGBA generados (${data.source === 'neon_cache' ? 'caché Neon' : 'gemini-nano-banana-3'}).`);
        } else {
          setStatus('✓ Juego generado localmente (fallback RGBA activo).');
        }
      } else {
        setStatus('✓ Juego compilado en 0 ms con sprites RGBA 4-ch y audio Web Audio.');
      }
    } catch (err) {
      setStatus(`✓ Juego generado localmente (fallback RGBA activo: ${err instanceof Error ? err.message : 'error'}).`);
    } finally {
      setBuilding(false);
      setResetTick(t => t + 1);
    }
  };

  const changeTemplate = (t: Template) => {
    setSpec(s => deriveSpecFromPrompt({ ...s, template: t }, promptText));
    setResetTick(x => x + 1);
  };

  const setPhysics = (key: keyof GameSpec['physics'], value: number) =>
    setSpec(s => ({ ...s, physics: { ...s.physics, [key]: value } }));

  const remix = () => {
    const hues = ['#34d399', '#f472b6', '#38bdf8', '#fbbf24', '#a78bfa', '#fb7185'];
    const pick = () => hues[Math.floor(Math.random() * hues.length)];
    setSpec(s => ({
      ...s,
      slug: `${s.slug.split('-').slice(0, 2).join('-')}-remix-${Math.floor(100 + Math.random() * 899)}`,
      theme: { ...s.theme, heroPrimary: pick(), enemyPrimary: pick() },
      physics: { ...s.physics, moveSpeed: 200 + Math.floor(Math.random() * 200) }
    }));
    setResetTick(t => t + 1);
  };

  const onUploadHero = async (file: File | undefined) => {
    if (!file) return;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(file);
    });
    const img = await loadImage(dataUrl);
    setCustomSheet(sheetFromFrames(framesFromUpload(img)).toDataURL('image/png'));
    setPainterEnabled(false);
    setStatus('✓ PNG del héroe cargado como hoja de 4 poses.');
  };

  const exportHtml = () => {
    if (!sprites.itemCanvas || !sprites.enemyFrames.length) return;
    const html = buildStandalonePlayableHtml(fullSpec, sprites);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${spec.slug}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}#spec=${encodeSpecForHash(fullSpec)}`;
    window.history.replaceState(null, '', url);
    try {
      await navigator.clipboard.writeText(url);
      setStatus('🔗 Enlace directo con tu GameSpec y nivel personalizado copiado al portapapeles.');
    } catch {
      setStatus('🔗 Enlace actualizado en la barra de direcciones (cópialo desde allí).');
    }
  };

  const publish = async () => {
    setStatus('⚡ Guardando en Neon...');
    try {
      const res = await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spec: fullSpec })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setNeon({ connected: true });
      setPublishedTick(t => t + 1);
      setStatus(`⚡ Juego «${spec.slug}» guardado en Neon Serverless Postgres (JSONB). Sala: ${data.playUrl}`);
      void syncLeaderboard(spec.slug);
    } catch (err) {
      setCodeView('sql');
      setStatus(`⚠ No se pudo guardar en Neon: ${err instanceof Error ? err.message : 'error'}. SQL preparado abajo.`);
    }
  };

  const saveScore = async (nick: string, score: number, ghostFrames: GhostFrame[]) => {
    setLastNick(nick);
    setLastScore(score);
    setBoard(b => [...b, { player_name: nick, score }]);
    try {
      const res = await fetch('/api/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: spec.slug, playerName: nick, score, ghostFrames })
      });
      // El ranking remoto solo existe si el juego ya está publicado (FK a games.slug)
      if (res.ok) await syncLeaderboard(spec.slug);
    } catch { /* ranking local */ }
  };

  const codeText = useMemo(() => {
    const { sheetDataUrl, sheets, ...light } = fullSpec;
    void sheetDataUrl;
    void sheets;
    return codeView === 'sql'
      ? buildNeonSqlInsert(fullSpec, lastNick, lastScore)
      : JSON.stringify(light, null, 2);
  }, [codeView, fullSpec, lastNick, lastScore]);

  const [copied, setCopied] = useState(false);
  const copyCode = async () => {
    try { await navigator.clipboard.writeText(codeText); setCopied(true); setTimeout(() => setCopied(false), 1200); } catch { /* sin permiso */ }
  };

  const toggleEditor = () => stageRef.current?.setEditorMode(!editorOn);
  const sortedBoard = [...board].sort((a, b) => b.score - a.score).slice(0, 6);

  const btnTop = 'px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer';

  return (
    <>
      {/* BARRA SUPERIOR */}
      <header className="sticky top-0 z-40 bg-forge-900/90 backdrop-blur-md border-b border-forge-700/80 px-4 sm:px-6 py-2.5">
        <div className="max-w-[1520px] mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 via-cyan-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <svg className="w-4 h-4 text-zinc-950" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" /></svg>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-white">NanoArcade 3 + Neon</h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  PROMPT → JUEGO 60 FPS
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 hidden sm:block">
                {GAME_PRESETS.length} presets · Pintor Pixel 16×16 · Roguelite Draft · Editor Visual · Persistencia Neon Postgres
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button type="button" onClick={() => setBgmOn(v => !v)} title="Banda sonora procedural adaptativa"
              className={`${btnTop} font-mono bg-forge-800 hover:bg-forge-700 text-fuchsia-300 border-forge-700`}>
              🎵 BGM: {bgmOn ? 'ON' : 'OFF'}
            </button>
            <button type="button" onClick={() => setSfxOn(v => !v)}
              className={`${btnTop} font-mono bg-forge-800 hover:bg-forge-700 text-amber-300 border-forge-700`}>
              🔊 SFX: {sfxOn ? 'ON' : 'OFF'}
            </button>
            <button type="button" onClick={liveTest} title="Prueba automática en vivo: sprites nuevos + nivel + salto y ataque"
              className={`${btnTop} bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-300 border-fuchsia-500/35`}>
              🧪 Probar
            </button>
            <button type="button" onClick={toggleEditor} title="Pulsar [E] para dibujar plataformas o trampolines con el ratón"
              className={`${btnTop} bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/35`}>
              ✏️ Editor [E]: {editorOn ? 'ON' : 'OFF'}
            </button>
            <button type="button" onClick={remix} title="Crear una variante instantánea mutando físicas y enemigos"
              className={`${btnTop} bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border-indigo-500/35`}>
              🔀 Remix
            </button>
            <button type="button" onClick={share} title="Copiar enlace directo jugable con tu GameSpec"
              className={`${btnTop} bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border-sky-500/35`}>
              🔗 Compartir
            </button>
            <button type="button" onClick={exportHtml} title="Descargar juego completo en un archivo HTML jugable listo para itch.io"
              className={`${btnTop} bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border-cyan-500/35`}>
              🕹️ HTML
            </button>
            <button type="button" onClick={publish}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-sm shadow-emerald-500/25 transition cursor-pointer">
              ⚡ Guardar Neon
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1520px] w-full mx-auto px-4 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* COLUMNA IZQUIERDA: ASISTENTE */}
        <aside className="lg:col-span-4 flex flex-col gap-3">
          <nav aria-label="Pasos de creación" className="bg-forge-900 border border-forge-700/80 rounded-xl p-2 grid grid-cols-4 gap-1.5 shadow-sm">
            {STEPS.map((label, i) => {
              const n = i + 1;
              const act = step === n;
              return (
                <button key={label} type="button" onClick={() => setStep(n)}
                  className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg border transition cursor-pointer ${
                    act ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-forge-950 hover:bg-forge-850 border-forge-800 text-zinc-400'
                  }`}>
                  <span className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center mb-1 ${
                    act ? 'bg-emerald-400 text-zinc-950 font-extrabold' : 'bg-forge-800 text-zinc-300 font-bold'
                  }`}>{n}</span>
                  <span className={`text-[11px] leading-tight ${act ? 'font-bold' : 'font-semibold'}`}>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* PASO 1 */}
          {step === 1 && (
            <section className="bg-forge-900 border border-forge-700/80 rounded-xl p-4 space-y-3.5 shadow-sm">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold">Paso 1 de 4</span>
                <h2 className="text-base font-extrabold text-white">¿Qué juego quieres crear hoy?</h2>
                <p className="text-xs text-zinc-400 mt-0.5">Elige uno de los 12 juegos listos o escribe tu idea en una sola frase.</p>
              </div>

              <PresetGallery selectedId={selectedPresetId} onSelect={applyPreset} />
              <button type="button" onClick={randomPreset}
                className="w-full py-2 px-3 rounded-xl bg-forge-950 hover:bg-forge-850 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition cursor-pointer">
                🎲 Juego aleatorio al instante
              </button>

              <div>
                <label htmlFor="gamePromptInput" className="block text-xs font-semibold text-zinc-200 mb-1">O describe tu propio mundo:</label>
                <textarea id="gamePromptInput" rows={2} value={promptText}
                  onChange={e => { setPromptText(e.target.value); setSelectedPresetId(null); }}
                  placeholder="Ej: Un caballero rana saltando entre nenúfares brillantes..."
                  className="w-full bg-forge-950 border border-forge-700 rounded-xl p-2.5 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-400 resize-none" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-200 mb-1.5">Tipo de jugabilidad:</label>
                <div className="grid grid-cols-2 gap-1.5 bg-forge-950 p-1.5 rounded-xl border border-forge-800">
                  {TEMPLATES.map(t => (
                    <button key={t.id} type="button" onClick={() => changeTemplate(t.id)}
                      className={`py-2 px-2 rounded-lg text-xs cursor-pointer ${
                        spec.template === t.id ? 'bg-forge-800 text-emerald-300 border border-emerald-500/35 font-bold' : 'text-zinc-400 hover:text-zinc-200 font-medium'
                      }`}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <button type="button" onClick={buildGame} disabled={building}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-400 via-cyan-400 to-indigo-500 hover:brightness-110 text-zinc-950 font-extrabold text-sm shadow-lg shadow-emerald-500/20 cursor-pointer disabled:opacity-60">
                {building ? 'Compilando…' : '⚡ Crear Juego Ahora'}
              </button>

              <div className="pt-1 flex justify-end">
                <button type="button" onClick={() => setStep(2)}
                  className="px-3.5 py-2 rounded-lg bg-forge-800 hover:bg-forge-700 text-zinc-100 text-xs font-semibold border border-forge-700 transition cursor-pointer">
                  Siguiente: Personalizar Sprites →
                </button>
              </div>
            </section>
          )}

          {/* PASO 2 */}
          {step === 2 && (
            <section className="bg-forge-900 border border-forge-700/80 rounded-xl p-4 space-y-3.5 shadow-sm">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-bold">Paso 2 de 4</span>
                <h2 className="text-base font-extrabold text-white">Personajes Transparentes (RGBA)</h2>
                <p className="text-xs text-zinc-400 mt-0.5">Cambia el estilo, dibuja tu héroe en 16×16, sube tu PNG o descarga la hoja.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-200 mb-1.5">Acabado de animación:</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-forge-950 p-1.5 rounded-xl border border-forge-800">
                  {ART_STYLES.map(a => (
                    <button key={a.id} type="button" onClick={() => setSpec(s => ({ ...s, artStyle: a.id }))}
                      className={`py-1.5 px-2 rounded-lg text-xs cursor-pointer ${
                        spec.artStyle === a.id ? 'bg-forge-800 text-amber-300 border border-amber-500/30 font-bold' : 'text-zinc-400 hover:text-zinc-200 font-medium'
                      }`}>
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-forge-950 border border-forge-800 rounded-xl p-2.5 space-y-2">
                <label htmlFor="spriteStylePromptInput" className="block text-[11px] font-semibold text-emerald-300">
                  ✍️ Describe el personaje o estilo (ej. «Ninja de fuego», «Pirata 1930», «Robot de hielo»):
                </label>
                <div className="flex gap-1.5">
                  <input id="spriteStylePromptInput" type="text" value={spritePrompt}
                    onChange={e => setSpritePrompt(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') applySpritePrompt(); }}
                    placeholder="Ej: Mago espacial con aura violeta..."
                    className="flex-1 min-w-0 bg-forge-900 border border-forge-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-400" />
                  <button type="button" onClick={applySpritePrompt}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs shrink-0 transition cursor-pointer">
                    Aplicar
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <Thumb source={sprites.heroIdle[0]} label="Héroe (4f)" pixelated={spec.artStyle === 'pixel16'} />
                <Thumb source={sprites.enemyFrames[0]} label="Enemigo" pixelated={spec.artStyle === 'pixel16'} />
                <Thumb source={sprites.itemCanvas} label="Orbe" pixelated={spec.artStyle === 'pixel16'} />
              </div>

              <button type="button" onClick={regenSprites}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 text-zinc-950 font-extrabold text-xs shadow-md shadow-emerald-500/20 transition cursor-pointer">
                🎲 Generar Sprites Nuevos Aleatorios (0 € Local)
              </button>

              <SlotSheetManager sprites={sprites} sheets={slotSheets} onSheetsChange={setSlotSheets}
                subject={spritePrompt.trim() || spec.prompt} artStyle={spec.artStyle} onStatus={setStatus} apiKey={apiKey} />

              <PixelPainter enabled={painterEnabled} onEnabledChange={setPainterEnabled} onSheetChange={setPixelSheet} />

              <div className="grid grid-cols-2 gap-2">
                <label className="py-2 px-3 rounded-xl bg-forge-800 hover:bg-forge-700 text-cyan-300 border border-cyan-500/35 text-xs font-bold text-center cursor-pointer transition">
                  📂 Subir PNG Héroe
                  <input type="file" accept="image/*" className="hidden" onChange={e => void onUploadHero(e.target.files?.[0])} />
                </label>
                <button type="button"
                  onClick={() => sprites.heroRun.length && downloadCanvasPng(sheetFromFrames(sprites.heroRun), `${spec.slug}_hero_rgba.png`)}
                  className="py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 text-xs font-bold transition cursor-pointer">
                  ↓ Descargar Sheet PNG
                </button>
              </div>

              <details className="bg-forge-950 border border-forge-800 rounded-xl px-3 py-2">
                <summary className="text-xs font-medium text-zinc-300 cursor-pointer flex items-center justify-between select-none">
                  <span>🤖 Usar API Key Nano Banana 3 (Opcional)</span>
                  <span className="text-zinc-500">▾</span>
                </summary>
                <input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)}
                  placeholder="Pega tu API Key (vacío = generación instantánea local)"
                  className="mt-2 w-full bg-forge-900 border border-forge-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-emerald-400" />
                <p className="mt-1.5 text-[10px] text-zinc-500">La clave se guarda solo en este navegador y viaja a tu propia API de Next (BYOK) únicamente para generar; no se guarda en la base de datos.</p>
              </details>

              <div className="pt-1 flex items-center justify-between gap-2">
                <button type="button" onClick={() => setStep(1)} className="px-3 py-2 rounded-lg bg-forge-850 hover:bg-forge-800 text-zinc-300 text-xs font-medium border border-forge-700 transition cursor-pointer">← Atrás</button>
                <button type="button" onClick={() => setStep(3)} className="px-3.5 py-2 rounded-lg bg-forge-800 hover:bg-forge-700 text-zinc-100 text-xs font-semibold border border-forge-700 transition cursor-pointer">Siguiente: Ajustar Nivel →</button>
              </div>
            </section>
          )}

          {/* PASO 3 */}
          {step === 3 && (
            <section className="bg-forge-900 border border-forge-700/80 rounded-xl p-4 space-y-3.5 shadow-sm">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-bold">Paso 3 de 4</span>
                <h2 className="text-base font-extrabold text-white">Físicas y Diseño del Nivel</h2>
                <p className="text-xs text-zinc-400 mt-0.5">Ajusta el tacto del juego en tiempo real o dibuja plataformas en el lienzo.</p>
              </div>

              <div className="space-y-3 bg-forge-950 border border-forge-800 rounded-xl p-3 text-xs">
                {([
                  ['Velocidad del Héroe', 'moveSpeed', 140, 460, 10, 'text-emerald-300', 'accent-emerald-400', (v: number) => `${v}`],
                  ['Fuerza de Gravedad', 'gravity', 500, 2400, 50, 'text-emerald-300', 'accent-emerald-400', (v: number) => `${v}`],
                  ['Frecuencia de Oleadas', 'spawnInterval', 0.4, 3.0, 0.1, 'text-amber-300', 'accent-amber-400', (v: number) => `${v.toFixed(1)}s`],
                  ['Congelación de Impacto (Hitstop)', 'hitstopMs', 0, 140, 10, 'text-rose-300', 'accent-rose-400', (v: number) => `${v}ms`]
                ] as const).map(([label, key, min, max, stepV, txt, acc, fmt]) => (
                  <div key={key}>
                    <div className="flex justify-between mb-1">
                      <span className="text-zinc-300 font-medium">{label}</span>
                      <span className={`font-mono font-bold ${txt}`}>{fmt(spec.physics[key])}</span>
                    </div>
                    <input type="range" min={min} max={max} step={stepV} value={spec.physics[key]}
                      onChange={e => setPhysics(key, parseFloat(e.target.value))}
                      className={`w-full ${acc} cursor-pointer`} />
                  </div>
                ))}
              </div>

              <div className="bg-amber-500/10 border border-amber-500/35 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-200">✏️ Editor Visual de Plataformas</span>
                  <span className="text-[10px] font-mono text-amber-300">Tecla [E]</span>
                </div>
                <p className="text-[11px] text-zinc-300">
                  Actívalo y arrastra el ratón directamente sobre la pantalla del juego para crear plataformas o trampolines verdes.
                  {' '}Plataformas personalizadas: <strong>{spec.customPlatforms.length}</strong>.
                </p>
                <button type="button" onClick={toggleEditor}
                  className="w-full py-2 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-extrabold text-xs transition cursor-pointer">
                  Activar / Desactivar Editor en el Lienzo
                </button>
              </div>

              <div className="pt-1 flex items-center justify-between gap-2">
                <button type="button" onClick={() => setStep(2)} className="px-3 py-2 rounded-lg bg-forge-850 hover:bg-forge-800 text-zinc-300 text-xs font-medium border border-forge-700 transition cursor-pointer">← Atrás</button>
                <button type="button" onClick={() => setStep(4)} className="px-3.5 py-2 rounded-lg bg-forge-800 hover:bg-forge-700 text-zinc-100 text-xs font-semibold border border-forge-700 transition cursor-pointer">Siguiente: Compartir y Guardar →</button>
              </div>
            </section>
          )}

          {/* PASO 4 */}
          {step === 4 && (
            <section className="bg-forge-900 border border-forge-700/80 rounded-xl p-4 space-y-3.5 shadow-sm">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold">Paso 4 de 4</span>
                <h2 className="text-base font-extrabold text-white">Publicar y Compartir tu Juego</h2>
                <p className="text-xs text-zinc-400 mt-0.5">Comparte tu nivel al instante o descárgalo listo para subir a itch.io.</p>
              </div>

              <div>
                <label htmlFor="creatorNameInput" className="block text-[11px] font-semibold text-zinc-300 mb-1">👤 Nombre del creador (aparece en la galería)</label>
                <input id="creatorNameInput" type="text" value={creator} maxLength={40} onChange={e => setCreator(e.target.value)}
                  placeholder="Tu nombre de creador"
                  className="w-full bg-forge-950 border border-forge-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-400" />
              </div>

              <div className="grid grid-cols-1 gap-2">
                <button type="button" onClick={share}
                  className="w-full py-2.5 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-500/40 font-bold text-xs transition cursor-pointer">
                  🔗 Copiar Enlace Directo Jugable
                </button>
                <button type="button" onClick={exportHtml}
                  className="w-full py-2.5 px-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 font-bold text-xs transition cursor-pointer">
                  🕹️ Descargar Juego HTML Independiente
                </button>
              </div>

              <div className="bg-forge-950 border border-emerald-500/35 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-300">🗄️ Base de Datos Neon Postgres</span>
                  <span className={`text-[10px] font-mono ${neon?.connected ? 'text-emerald-300 font-bold' : 'text-zinc-400'}`}>
                    {neon?.connected ? '● Neon Conectado' : 'Modo Local'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  La conexión vive en el servidor (<code className="font-mono">DATABASE_URL</code> de <code className="font-mono">.env.local</code>); el navegador nunca ve la cadena.
                </p>
                {neon && !neon.connected && neon.reason && <p className="text-[10px] font-mono text-amber-300/80 break-words">{neon.reason}</p>}
                <div className="grid grid-cols-2 gap-1.5">
                  <button type="button" onClick={() => void syncLeaderboard(spec.slug)}
                    className="py-1.5 px-2 rounded-lg bg-forge-800 hover:bg-forge-700 text-zinc-200 border border-forge-700 text-[11px] font-semibold cursor-pointer">
                    ↻ Sincronizar ranking
                  </button>
                  <Link href="#neon-panel"
                    className="py-1.5 px-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 text-[11px] font-semibold text-center">
                    Ver SQL / JSONB
                  </Link>
                </div>
                <button type="button" onClick={publish}
                  className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs transition cursor-pointer">
                  ⚡ Guardar Juego en Neon DB
                </button>
              </div>

              <div className="pt-1 flex justify-start">
                <button type="button" onClick={() => setStep(3)} className="px-3 py-2 rounded-lg bg-forge-850 hover:bg-forge-800 text-zinc-300 text-xs font-medium border border-forge-700 transition cursor-pointer">← Volver a Ajustes</button>
              </div>
            </section>
          )}

          {status && (
            <div role="status" className="rounded-lg px-3 py-2 text-xs font-mono bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 break-words">
              {status}
            </div>
          )}
        </aside>

        {/* COLUMNA DERECHA */}
        <section className="lg:col-span-8 flex flex-col gap-3">
          <GameStage
            ref={stageRef}
            spec={fullSpec}
            sprites={sprites}
            initialBest={bestScore}
            ghostFrames={ghost}
            onPlatformAdded={(p: Platform) => setSpec(s => ({ ...s, customPlatforms: [...s.customPlatforms, p] }))}
            onClearPlatforms={() => setSpec(s => ({ ...s, customPlatforms: [] }))}
            onEditorModeChange={setEditorOn}
            onSaveScore={saveScore}
          />

          <div id="neon-panel" className="grid grid-cols-1 xl:grid-cols-12 gap-3">
            <div className="xl:col-span-5 bg-forge-900 border border-forge-700/80 rounded-xl p-3.5 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">Ranking Neon Postgres</h3>
                  <p className="text-[10px] font-mono text-zinc-400">slug: {spec.slug}</p>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">leaderboards</span>
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto pr-1 text-xs font-mono">
                {sortedBoard.map((row, idx) => (
                  <div key={`${row.player_name}-${idx}`} className="flex items-center justify-between px-2.5 py-1.5 rounded bg-forge-950 border border-forge-800">
                    <div className="flex items-center gap-2">
                      <span className={idx === 0 ? 'text-amber-300 font-bold' : 'text-zinc-500'}>#{idx + 1}</span>
                      <span className="text-zinc-200">{row.player_name}</span>
                    </div>
                    <span className="text-emerald-300 font-bold">{row.score} pts</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="xl:col-span-7 bg-forge-900 border border-forge-700/80 rounded-xl p-3.5 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(['gamespec', 'sql'] as const).map(v => (
                    <button key={v} type="button" onClick={() => setCodeView(v)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                        codeView === v ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35' : 'bg-forge-800 text-zinc-400 border-forge-700'
                      }`}>
                      {v === 'gamespec' ? 'GameSpec JSONB' : 'SQL Insert Neon'}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={copyCode}
                  className="px-2 py-0.5 rounded text-[10px] font-mono bg-forge-800 hover:bg-forge-700 text-amber-300 border border-forge-700 cursor-pointer">
                  {copied ? '¡Copiado!' : 'Copiar'}
                </button>
              </div>
              <pre className="bg-forge-950 border border-forge-800 rounded-lg p-2.5 text-[10px] font-mono text-zinc-300 max-h-36 overflow-y-auto leading-relaxed whitespace-pre-wrap break-all">
                {codeText}
              </pre>
            </div>
          </div>
        </section>
      </main>

      <PublishedGames refreshKey={publishedTick} />
    </>
  );
}
