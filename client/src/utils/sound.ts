const MUTE_KEY = 'fitf_muted';

class SoundEffects {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, String(this.muted));
    } catch {
      // ignore storage errors
    }
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public cardPlay(): void {
    this.playTone(260, 0.09, 'triangle', 0.1, 0, 110);
    this.playTone(540, 0.05, 'sine', 0.03, 0.01, 220);
  }

  public foxSwap(): void {
    this.playTone(523.25, 0.14, 'sine', 0.06, 0);
    this.playTone(659.25, 0.18, 'sine', 0.06, 0.07);
    this.playTone(783.99, 0.24, 'triangle', 0.05, 0.14);
  }

  public treasure(): void {
    this.playTone(880, 0.18, 'sine', 0.07, 0);
    this.playTone(1174.66, 0.26, 'sine', 0.07, 0.09);
  }

  public trickWin(): void {
    this.playTone(440, 0.15, 'triangle', 0.06, 0);
    this.playTone(554.37, 0.22, 'triangle', 0.06, 0.08);
  }

  public trickLose(): void {
    this.playTone(329.63, 0.16, 'sine', 0.05, 0);
    this.playTone(261.63, 0.24, 'sine', 0.04, 0.09);
  }

  public roundEnd(): void {
    this.playTone(392, 0.28, 'triangle', 0.06, 0);
    this.playTone(493.88, 0.28, 'triangle', 0.06, 0.1);
    this.playTone(587.33, 0.36, 'triangle', 0.06, 0.2);
    this.playTone(783.99, 0.5, 'sine', 0.06, 0.32);
  }
}

export const sound = new SoundEffects();
