import type { GameSettings } from '../types/game';

class CricketAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private crowdSource: AudioBufferSourceNode | null = null;
  private musicInterval: number | null = null;
  private isInitialized = false;
  private settings: GameSettings = {
    masterVolume: 0.75,
    sfxVolume: 0.85,
    crowdVolume: 0.55,
    musicEnabled: true,
    commentaryEnabled: true,
    graphicsQuality: 'High',
    defaultCamera: 'broadcast',
    mobileControls: 'auto',
    difficulty: 'Pro',
  };

  public applySettings(s: GameSettings) {
    this.settings = s;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(s.masterVolume, now, 0.05);
    this.sfxGain?.gain.setTargetAtTime(s.sfxVolume, now, 0.05);
    this.crowdGain?.gain.setTargetAtTime(s.crowdVolume * 0.22, now, 0.1);
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(s.musicEnabled ? 0.11 : 0, now, 0.15);
    }
  }

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.crowdGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.crowdGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applySettings(this.settings);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.isInitialized) {
      this.isInitialized = true;
      this.startCrowdBed();
    }
  }

  private createNoiseBuffer(seconds = 3): AudioBuffer {
    const ctx = this.ctx!;
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private startCrowdBed() {
    if (!this.ctx || !this.crowdGain || this.crowdSource) return;
    const buffer = this.createNoiseBuffer(4);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 580;
    filter.Q.value = 0.65;

    src.connect(filter);
    filter.connect(this.crowdGain);
    src.start();
    this.crowdSource = src;
  }

  public startMenuMusic() {
    this.unlock();
    if (!this.ctx || !this.musicGain || this.musicInterval !== null) return;
    const chords = [
      [130.81, 196.0, 261.63, 329.63], // C maj
      [110.0, 164.81, 220.0, 261.63], // A min
      [174.61, 220.0, 261.63, 349.23], // F maj
      [196.0, 246.94, 293.66, 392.0], // G maj
    ];
    let step = 0;

    const playBar = () => {
      if (!this.ctx || !this.musicGain || !this.settings.musicEnabled) return;
      const now = this.ctx.currentTime;
      const notes = chords[step % chords.length];
      step++;
      for (const freq of notes) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.18, now + 0.35);
        g.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 2.4);
      }
    };

    playBar();
    this.musicInterval = window.setInterval(playBar, 2400);
  }

  public stopMenuMusic() {
    if (this.musicInterval !== null) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  public playMenuClick(pitch = 620) {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.25, now + 0.06);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playBatHit(quality: 'perfect' | 'good' | 'edge' | 'miss') {
    this.unlock();
    if (!this.ctx || !this.sfxGain || quality === 'miss') return;
    const now = this.ctx.currentTime;

    // Crisp willow crack impulse
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = quality === 'edge' ? 'sawtooth' : 'triangle';

    const baseFreq = quality === 'perfect' ? 240 : quality === 'good' ? 200 : 480;
    const peakGain = quality === 'perfect' ? 0.55 : quality === 'good' ? 0.42 : 0.22;

    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);

    // High wood snap transient
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(0.12);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = quality === 'perfect' ? 1900 : 2800;
    filter.Q.value = 1.8;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(quality === 'perfect' ? 0.48 : 0.26, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.08);
  }

  public playStumpHit() {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    [420, 610, 880].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'square';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.12);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playCrowdCheer(intensity: 'mild' | 'boundary' | 'six' | 'wicket') {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const dur = intensity === 'six' || intensity === 'wicket' ? 2.4 : intensity === 'boundary' ? 1.6 : 0.9;
    const peak = intensity === 'six' || intensity === 'wicket' ? 0.35 : intensity === 'boundary' ? 0.24 : 0.12;

    const src = this.ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(dur);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = intensity === 'wicket' ? 980 : 760;
    filter.Q.value = 0.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak * this.settings.crowdVolume, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + dur);
  }

  public playUmpireSignalChime() {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public speakCommentary(line: string) {
    if (!this.settings.commentaryEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(line);
      utter.rate = 1.08;
      utter.pitch = 1.0;
      utter.volume = Math.min(1, this.settings.masterVolume * 0.85);
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on restricted platforms
    }
  }
}

export const audioEngine = new CricketAudioEngine();
