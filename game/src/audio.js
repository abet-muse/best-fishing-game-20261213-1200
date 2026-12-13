// A tiny WebAudio synth: every sound is oscillators and envelopes, no audio files, and
// nothing sounds until the player's first key press or click (browser autoplay rules).
// Each effect names the moment it belongs to, so the world can stay silent about audio.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context === null) {
      try {
        context = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freqFrom, freqTo, seconds, type, gainPeak, delay = 0) {
    const ctx = ensure();
    if (ctx === null) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    unlock() { ensure(); },
    cast() { tone(300, 900, 0.22, 'sine', 0.05); },
    splash() { tone(700, 180, 0.18, 'triangle', 0.09); tone(420, 140, 0.24, 'sine', 0.06, 0.04); },
    bite() { tone(880, 880, 0.09, 'square', 0.05); tone(1174, 1174, 0.12, 'square', 0.05, 0.1); },
    reelTick() { tone(1400, 900, 0.03, 'square', 0.015); },
    snap() { tone(220, 60, 0.3, 'sawtooth', 0.08); },
    landed() { tone(523, 523, 0.1, 'triangle', 0.07); tone(659, 659, 0.1, 'triangle', 0.07, 0.09); tone(784, 784, 0.16, 'triangle', 0.08, 0.18); },
    coin() { tone(988, 988, 0.07, 'square', 0.04); tone(1318, 1318, 0.14, 'square', 0.04, 0.06); },
    buy() { tone(659, 659, 0.08, 'triangle', 0.06); tone(988, 988, 0.14, 'triangle', 0.06, 0.07); },
  };
}
