/**
 * Optional Web Audio synthesizer for dark atmospheric drone & bass impact.
 * Respects browser autoplay restrictions and user mute toggle (zero external MP3 needed).
 */

export class CinematicAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private muted = false;

  public start(): void {
    if (this.muted || typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.0;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => {});
      }

      const now = this.ctx.currentTime;
      this.masterGain!.gain.cancelScheduledValues(now);
      this.masterGain!.gain.setValueAtTime(0.0, now);
      this.masterGain!.gain.linearRampToValueAtTime(0.16, now + 1.8);

      if (!this.droneOsc) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        osc.type = "sawtooth";
        osc.frequency.value = 46;
        filter.type = "lowpass";
        filter.frequency.value = 115;
        osc.connect(filter);
        filter.connect(this.masterGain!);
        osc.start();
        this.droneOsc = osc;
      }
    } catch {
      // Silently ignore autoplay / unsupported audio devices.
    }
  }

  public triggerBassImpact(strength = 1.0): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== "running") return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.72);
      gain.gain.setValueAtTime(0.45 * strength, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.2);
    } catch {
      // Ignore synthesis failure.
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.linearRampToValueAtTime(mute ? 0.0 : 0.16, now + 0.25);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public fadeOutAndDispose(): void {
    try {
      if (this.masterGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.linearRampToValueAtTime(0.0, now + 0.5);
      }
      const ctx = this.ctx;
      const drone = this.droneOsc;
      this.ctx = null;
      this.masterGain = null;
      this.droneOsc = null;
      setTimeout(() => {
        try {
          drone?.stop();
          void ctx?.close();
        } catch {
          // Ignore close errors.
        }
      }, 600);
    } catch {
      // Ignore cleanup errors.
    }
  }
}
