import { DayPhase, WeatherKind } from '../../../../src/simulation/types';

/**
 * Procedural Web Audio API ambient soundscape (wind, water, rain, distant wildlife, birds, fire).
 * Requires zero external audio files and fails silently if Web Audio is unavailable or muted.
 */
export class AmbientAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private waterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private muted = true;
  private chirpCooldown = 3.5;
  private thunderCooldown = 9;
  private initialized = false;

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!muted) {
      this.ensureInitialized();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.22, this.ctx.currentTime, 0.15);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureInitialized(): void {
    if (this.initialized || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.22;
      this.masterGain.connect(ctx.destination);

      // Shared 2-second procedural pink/brown noise buffer
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = output[i];
      }

      const makeFilteredLoop = (filterType: BiquadFilterType, freq: number, q: number): GainNode => {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.value = freq;
        filter.Q.value = q;

        const gain = ctx.createGain();
        gain.gain.value = 0;

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain!);
        src.start();
        return gain;
      };

      this.windGain = makeFilteredLoop('bandpass', 360, 1.4);
      this.waterGain = makeFilteredLoop('lowpass', 620, 0.8);
      this.rainGain = makeFilteredLoop('highpass', 1100, 0.7);
      this.initialized = true;
    } catch {
      this.ctx = null;
    }
  }

  update(
    dt: number,
    weather: WeatherKind,
    windStrength: number,
    dayPhase: DayPhase,
    nearWaterFactor: number,
    nearFireFactor: number,
  ): void {
    if (this.muted || !this.ctx || !this.windGain || !this.waterGain || !this.rainGain) {
      return;
    }
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const windLevel = Math.min(0.45, 0.08 + windStrength * 0.32);
    const rainLevel = weather === 'storm' ? 0.34 : weather === 'rain' ? 0.22 : 0;
    const waterLevel = Math.min(0.32, nearWaterFactor * 0.28);

    this.windGain.gain.setTargetAtTime(windLevel, now, 0.3);
    this.rainGain.gain.setTargetAtTime(rainLevel, now, 0.3);
    this.waterGain.gain.setTargetAtTime(waterLevel, now, 0.3);

    this.chirpCooldown -= dt;
    if (this.chirpCooldown <= 0) {
      if (weather !== 'storm' && dayPhase !== 'Night') {
        this.chirpCooldown = 4 + Math.random() * 6;
        this.triggerBirdChirp(now);
      } else if (dayPhase === 'Night' && weather !== 'storm') {
        this.chirpCooldown = 2.5 + Math.random() * 4;
        this.triggerNightCricket(now);
      } else {
        this.chirpCooldown = 4;
      }
    }

    if (weather === 'storm') {
      this.thunderCooldown -= dt;
      if (this.thunderCooldown <= 0) {
        this.thunderCooldown = 10 + Math.random() * 14;
        this.triggerThunderRumble(now);
      }
    }

    if (nearFireFactor > 0.2 && Math.random() < dt * 2.5) {
      this.triggerFireCrackle(now, nearFireFactor);
    }
  }

  private triggerBirdChirp(now: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreq = 1600 + Math.random() * 900;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.32, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.9, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  private triggerNightCricket(now: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(3400 + Math.random() * 350, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.024, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  private triggerThunderRumble(now: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(58, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 1.4);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 110;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.6);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.7);
  }

  private triggerFireCrackle(now: number, strength: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220 + Math.random() * 420, now);
    gain.gain.setValueAtTime(0.02 * strength, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.initialized = false;
  }
}
