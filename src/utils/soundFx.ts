class SoundFxManager {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public playTone(freq: number, durationMs = 90, type: OscillatorType = 'sine', volume = 0.08) {
    const ctx = this.getContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  }

  public playMatch(combo = 1) {
    const base = 440 + Math.min(combo, 5) * 65;
    this.playTone(base, 95, 'triangle', 0.09);
    setTimeout(() => this.playTone(base * 1.25, 110, 'triangle', 0.07), 55);
  }

  public playCoin() {
    this.playTone(880, 70, 'sine', 0.07);
    setTimeout(() => this.playTone(1174, 90, 'sine', 0.06), 45);
  }

  public playHit() {
    this.playTone(155, 160, 'sawtooth', 0.08);
  }

  public playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 150, 'triangle', 0.09), idx * 95);
    });
  }
}

export const soundFx = new SoundFxManager();
