import type {
  ActivePhase,
  NostrilMode,
  SoundscapeType,
  VoiceLanguage,
} from '@/src/types/vaasi';
import { getPhaseMetadata } from '@/src/types/vaasi';

interface ActiveSoundscapeHandle {
  type: SoundscapeType;
  stop: () => void;
}

const WOODBLOCK_FREQ: Readonly<Record<ActivePhase, number>> = {
  inhale: 560,
  hold: 460,
  exhale: 385,
  prep: 505,
};

const OM_FREQS: readonly number[] = [136.1, 204.15, 272.2];

const TANPURA_STRINGS: ReadonlyArray<{
  freq: number;
  gain: number;
  type: OscillatorType;
  lfoRate: number;
}> = [
  { freq: 130.81, gain: 0.5, type: 'sawtooth', lfoRate: 0.23 },
  { freq: 196.0, gain: 0.28, type: 'triangle', lfoRate: 0.31 },
  { freq: 261.63, gain: 0.24, type: 'sawtooth', lfoRate: 0.19 },
  { freq: 262.35, gain: 0.18, type: 'sine', lfoRate: 0.27 },
];

class VaasiAudioEngine {
  private ctx: AudioContext | null = null;
  private activeSoundscape: ActiveSoundscapeHandle | null = null;
  private rainNoiseBuffer: AudioBuffer | null = null;
  private rainBufferSampleRate = 0;
  private hasTamilVoiceCache: boolean | null = null;
  private voicesListenerAttached = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public suspend(): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    void this.ctx.suspend().catch(() => {});
  }

  public dispose(): void {
    this.stopSoundscape();
    this.cancelSpeech();
    if (this.ctx) {
      const currentCtx = this.ctx;
      this.ctx = null;
      if (currentCtx.state !== 'closed') {
        void currentCtx.close().catch(() => {});
      }
    }
  }

  public playChime(kind: 'phase' | 'holdWarning' | 'complete'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    if (kind === 'holdWarning') {
      this.triggerBell(ctx, now, 587.33, 0.14, 1.3);
      this.triggerBell(ctx, now + 0.16, 783.99, 0.11, 1.5);
      return;
    }

    if (kind === 'complete') {
      this.triggerBell(ctx, now, 392.0, 0.16, 2.8);
      this.triggerBell(ctx, now + 0.14, 523.25, 0.14, 3.0);
      this.triggerBell(ctx, now + 0.3, 783.99, 0.12, 3.4);
      return;
    }

    this.triggerBell(ctx, now, 432.0, 0.14, 1.9);
  }

  private triggerBell(
    ctx: AudioContext,
    startTime: number,
    baseFreq: number,
    peakGain: number,
    decaySeconds: number,
  ): void {
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, startTime);
    master.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.025);
    master.gain.exponentialRampToValueAtTime(0.0001, startTime + decaySeconds);
    master.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(baseFreq, startTime);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(baseFreq * 2.0, startTime);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.24, startTime);

    osc1.connect(master);
    osc2.connect(overtoneGain);
    overtoneGain.connect(master);

    osc1.onended = () => {
      osc1.disconnect();
      osc2.disconnect();
      overtoneGain.disconnect();
      master.disconnect();
    };

    const stopTime = startTime + decaySeconds + 0.05;
    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(stopTime);
    osc2.stop(stopTime);
  }

  /**
   * Organic temple woodblock pulse with subtle phase-tinted pitch for every second.
   * - inhale: warm bright uplift (560 Hz)
   * - hold: centered grounded pulse (460 Hz)
   * - exhale: calm deeper release (385 Hz)
   * - prep: crisp settle cue (505 Hz)
   */
  public playWoodblock(phase: ActivePhase = 'inhale'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const baseFreq = WOODBLOCK_FREQ[phase];

    // Bandpass filter creates warm hollow wooden cavity resonance
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'bandpass';
    bodyFilter.frequency.setValueAtTime(baseFreq * 1.35, now);
    bodyFilter.Q.setValueAtTime(3.2, now);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.18, now + 0.004);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    bodyFilter.connect(master);
    master.connect(ctx.destination);

    // Primary wooden body oscillator
    const oscPrimary = ctx.createOscillator();
    oscPrimary.type = 'triangle';
    oscPrimary.frequency.setValueAtTime(baseFreq * 1.12, now);
    oscPrimary.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.035);

    // Subtle wooden tap overtone (1.5x harmonic)
    const oscOvertone = ctx.createOscillator();
    oscOvertone.type = 'sine';
    oscOvertone.frequency.setValueAtTime(baseFreq * 1.52, now);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.32, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    oscPrimary.connect(bodyFilter);
    oscOvertone.connect(overtoneGain);
    overtoneGain.connect(bodyFilter);

    oscPrimary.onended = () => {
      oscPrimary.disconnect();
      oscOvertone.disconnect();
      overtoneGain.disconnect();
      bodyFilter.disconnect();
      master.disconnect();
    };

    oscPrimary.start(now);
    oscOvertone.start(now);
    oscPrimary.stop(now + 0.11);
    oscOvertone.stop(now + 0.06);
  }

  public startSoundscape(type: SoundscapeType): void {
    if (type === 'none') {
      this.stopSoundscape();
      return;
    }
    if (this.activeSoundscape?.type === type) {
      return;
    }
    this.stopSoundscape();

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (type === 'om') {
      this.activeSoundscape = this.createOmDrone(ctx);
    } else if (type === 'tanpura') {
      this.activeSoundscape = this.createTanpuraDrone(ctx);
    } else if (type === 'rain') {
      this.activeSoundscape = this.createSoftRain(ctx);
    }
  }

  public stopSoundscape(): void {
    if (!this.activeSoundscape) return;
    const handle = this.activeSoundscape;
    this.activeSoundscape = null;
    handle.stop();
  }

  private createOmDrone(ctx: AudioContext): ActiveSoundscapeHandle {
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.058, now + 1.2);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    // 136.1 Hz Cosmic Om fundamental + fifth + octave
    const oscs: OscillatorNode[] = [];

    for (let idx = 0; idx < OM_FREQS.length; idx += 1) {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(OM_FREQS[idx], now);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(idx === 0 ? 0.65 : idx === 1 ? 0.22 : 0.14, now);

      osc.connect(subGain);
      subGain.connect(filter);
      osc.start(now);
      oscs.push(osc);
    }

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.18, now);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(75, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    return {
      type: 'om',
      stop: () => this.fadeAndDispose(ctx, masterGain, [...oscs, lfo]),
    };
  }

  private createTanpuraDrone(ctx: AudioContext): ActiveSoundscapeHandle {
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.052, now + 1.1);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    const stoppables: AudioScheduledSourceNode[] = [];

    for (let i = 0; i < TANPURA_STRINGS.length; i += 1) {
      const s = TANPURA_STRINGS[i];
      const osc = ctx.createOscillator();
      osc.type = s.type;
      osc.frequency.setValueAtTime(s.freq, now);

      const stringGain = ctx.createGain();
      stringGain.gain.setValueAtTime(s.gain * 0.65, now);

      // Gentle breathing swell per string for realistic shimmering jawari
      const swell = ctx.createOscillator();
      swell.type = 'sine';
      swell.frequency.setValueAtTime(s.lfoRate, now);
      const swellDepth = ctx.createGain();
      swellDepth.gain.setValueAtTime(s.gain * 0.28, now);

      swell.connect(swellDepth);
      swellDepth.connect(stringGain.gain);

      osc.connect(stringGain);
      stringGain.connect(filter);

      osc.start(now);
      swell.start(now);
      stoppables.push(osc, swell);
    }

    return {
      type: 'tanpura',
      stop: () => this.fadeAndDispose(ctx, masterGain, stoppables),
    };
  }

  private getOrCreateRainBuffer(ctx: AudioContext): AudioBuffer {
    if (this.rainNoiseBuffer && this.rainBufferSampleRate === ctx.sampleRate) {
      return this.rainNoiseBuffer;
    }

    const bufferSize = ctx.sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);

    // Pink-noise approximation (Paul Kellet filter) cached once per sampleRate
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
      b6 = white * 0.115926;
    }

    this.rainNoiseBuffer = noiseBuffer;
    this.rainBufferSampleRate = ctx.sampleRate;
    return noiseBuffer;
  }

  private createSoftRain(ctx: AudioContext): ActiveSoundscapeHandle {
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.getOrCreateRainBuffer(ctx);
    source.loop = true;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(180, now);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(1150, now);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.18, now + 1.1);

    // Subtle organic wind ebb & flow
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.09, now);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(220, now);
    lfo.connect(lfoGain);
    lfoGain.connect(lowpass.frequency);

    source.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(masterGain);
    masterGain.connect(ctx.destination);

    source.start(now);
    lfo.start(now);

    return {
      type: 'rain',
      stop: () => this.fadeAndDispose(ctx, masterGain, [source, lfo]),
    };
  }

  private fadeAndDispose(
    ctx: AudioContext,
    masterGain: GainNode,
    sources: AudioScheduledSourceNode[],
  ): void {
    const now = ctx.currentTime;
    try {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    } catch {
      // ignore if audio context closed
    }

    window.setTimeout(() => {
      for (let i = 0; i < sources.length; i += 1) {
        try {
          sources[i].stop();
          sources[i].disconnect();
        } catch {
          // ignore already stopped
        }
      }
      try {
        masterGain.disconnect();
      } catch {
        // ignore
      }
    }, 520);
  }

  private checkHasTamilVoice(): boolean {
    if (this.hasTamilVoiceCache !== null) {
      return this.hasTamilVoiceCache;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return false;
    }

    const synth = window.speechSynthesis;
    if (!synth) return false;
    if (!this.voicesListenerAttached && typeof synth.addEventListener === 'function') {
      this.voicesListenerAttached = true;
      synth.addEventListener('voiceschanged', () => {
        this.hasTamilVoiceCache = null;
      });
    }

    const voices = synth.getVoices();
    let hasTamil = false;
    for (let i = 0; i < voices.length; i += 1) {
      const lang = voices[i].lang;
      if (lang.length >= 2 && (lang[0] === 't' || lang[0] === 'T') && (lang[1] === 'a' || lang[1] === 'A')) {
        hasTamil = true;
        break;
      }
    }

    // Only cache once browser has populated voices
    if (voices.length > 0) {
      this.hasTamilVoiceCache = hasTamil;
    }
    return hasTamil;
  }

  public speakPhaseCue(
    phase: ActivePhase,
    nostrilMode: NostrilMode,
    round: number,
    language: VoiceLanguage,
  ): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    try {
      window.speechSynthesis.cancel();
      const meta = getPhaseMetadata(phase, nostrilMode, round);
      const utterance = new SpeechSynthesisUtterance();
      utterance.rate = 0.92;
      utterance.volume = 0.85;

      if (language === 'english') {
        utterance.text = meta.speechEnglish;
        utterance.lang = 'en-US';
      } else {
        const hasTamilVoice = this.checkHasTamilVoice();
        if (hasTamilVoice) {
          utterance.text =
            language === 'bilingual'
              ? `${meta.speechTamil}. ${meta.speechEnglish}`
              : meta.speechTamil;
          utterance.lang = 'ta-IN';
        } else {
          utterance.text = meta.speechEnglish;
          utterance.lang = 'en-US';
        }
      }

      window.speechSynthesis.speak(utterance);
    } catch {
      // Speech synthesis may be unavailable in restricted headless contexts
    }
  }

  public cancelSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public triggerHaptic(pattern: number | number[]): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore
      }
    }
  }
}

export const audioEngine = new VaasiAudioEngine();
