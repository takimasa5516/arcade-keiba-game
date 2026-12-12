// Web Audio API シンセサイザー効果音エンジン (外部音声ファイル不要)

class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public playTone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // ignore
    }
  }

  public playClick() {
    this.playTone(760, 0.045, 'triangle', 0.05);
  }

  public playCoinAdd() {
    this.playTone(1318.5, 0.06, 'sine', 0.06, 0);
    this.playTone(1760.0, 0.09, 'sine', 0.06, 0.045);
  }

  public playFanfare(isBigRace: boolean) {
    if (!this.enabled) return;
    if (isBigRace) {
      // GI/重賞風の荘厳なファンファーレ
      const notes = [
        [392.0, 0.14, 0.0],
        [392.0, 0.14, 0.16],
        [392.0, 0.14, 0.32],
        [523.25, 0.42, 0.50],
        [493.88, 0.16, 0.96],
        [523.25, 0.16, 1.14],
        [587.33, 0.24, 1.32],
        [659.25, 0.55, 1.58],
      ];
      notes.forEach(([f, d, dl]) => this.playTone(f, d, 'sawtooth', 0.055, dl));
    } else {
      // 一般戦の軽快なファンファーレ
      const notes = [
        [523.25, 0.12, 0.0],
        [659.25, 0.12, 0.14],
        [783.99, 0.14, 0.28],
        [1046.5, 0.38, 0.44],
      ];
      notes.forEach(([f, d, dl]) => this.playTone(f, d, 'triangle', 0.07, dl));
    }
  }

  public playGateOpen() {
    this.playTone(140, 0.12, 'square', 0.09, 0);
    this.playTone(95, 0.16, 'sawtooth', 0.07, 0.05);
  }

  public playHoofBeat() {
    this.playTone(105 + Math.random() * 40, 0.04, 'triangle', 0.032);
  }

  public playGoalFlash() {
    this.playTone(880, 0.22, 'triangle', 0.09, 0);
    this.playTone(1174.66, 0.32, 'triangle', 0.08, 0.08);
  }

  public playWinJingle(isBigWin: boolean) {
    if (!this.enabled) return;
    const seq = isBigWin
      ? [
          [523.25, 0.1, 0.0],
          [659.25, 0.1, 0.1],
          [783.99, 0.1, 0.2],
          [1046.5, 0.18, 0.3],
          [1318.5, 0.15, 0.5],
          [1567.98, 0.45, 0.65],
        ]
      : [
          [523.25, 0.1, 0.0],
          [659.25, 0.1, 0.11],
          [783.99, 0.28, 0.22],
        ];
    seq.forEach(([f, d, dl]) => this.playTone(f, d, 'triangle', 0.085, dl));

    // メダル払い出しチャリン音
    const coins = isBigWin ? 8 : 4;
    for (let i = 0; i < coins; i++) {
      this.playTone(2200 + (i % 2) * 350, 0.05, 'sine', 0.045, 0.45 + i * 0.08);
    }
  }
}

export const soundEngine = new ArcadeSoundEngine();
