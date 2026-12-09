/**
 * Audio procedural (Web Audio): SFX sintetizados y BGM adaptativa.
 * Port 1:1 de SoundSynth / ProceduralBGM de NanoArcade 3. No usa ficheros de audio.
 */

type AudioCtor = typeof AudioContext;

class SoundSynthImpl {
  ctx: AudioContext | null = null;
  enabled = true;

  ensure(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor: AudioCtor | undefined =
        window.AudioContext || (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
      if (Ctor) this.ctx = new Ctor();
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private blip(
    type: OscillatorType,
    f0: number,
    f1: number | null,
    dur: number,
    vol: number,
    ramp: 'exp' | 'lin' = 'exp'
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== null) {
      if (ramp === 'exp') osc.frequency.exponentialRampToValueAtTime(f1, t + dur - 0.01);
      else osc.frequency.linearRampToValueAtTime(f1, t + dur - 0.01);
    }
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(t + dur);
  }

  playJump() { this.blip('triangle', 180, 520, 0.14, 0.14); }
  playSlash() { this.blip('sawtooth', 340, 65, 0.12, 0.16); }
  playDash() { this.blip('sine', 520, 140, 0.13, 0.12); }
  playHurt() { this.blip('sawtooth', 150, 42, 0.23, 0.14, 'lin'); }

  playCoin(combo = 1) {
    const ctx = this.ensure();
    if (!ctx) return;
    const mult = Math.min(1.6, 1 + (combo - 1) * 0.08);
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77 * mult, t);
    osc.frequency.setValueAtTime(1318.51 * mult, t + 0.055);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(t + 0.16);
  }

  playPowerup() {
    const ctx = this.ensure();
    if (!ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }
}

const SCALES: number[][] = [
  [220, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
  [246.94, 261.63, 329.63, 369.99, 392.0, 493.88, 523.25, 659.25],
  [196.0, 233.08, 261.63, 293.66, 349.23, 392.0, 466.16, 523.25]
];

class ProceduralBgmImpl {
  enabled = false;
  step = 0;
  timer = 0;
  scaleNotes = SCALES[0];

  setSeedFromPrompt(prompt: string) {
    let h = 0;
    for (let i = 0; i < prompt.length; i++) h = (h * 31 + prompt.charCodeAt(i)) >>> 0;
    this.scaleNotes = SCALES[h % SCALES.length];
  }

  update(dt: number, intensityBoost = false) {
    if (!this.enabled) return;
    const stepDur = intensityBoost ? 0.115 : 0.145;
    this.timer += dt;
    if (this.timer < stepDur) return;
    this.timer %= stepDur;
    const ctx = soundSynth.ensure();
    if (!ctx) return;

    const idx = (this.step * 3 + (this.step % 4)) % this.scaleNotes.length;
    const freq = this.scaleNotes[idx] * (this.step % 8 === 0 ? 0.5 : 1);
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = this.step % 4 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.032, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + stepDur * 0.9);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(t + stepDur * 0.9);
    this.step++;
  }
}

export const soundSynth = new SoundSynthImpl();
export const proceduralBgm = new ProceduralBgmImpl();
