// Synthesised sound: rotor chop that follows collective, radio-style
// confirmations and a soft warning tone. No audio files, starts on gesture.
export function createAudio() {
  let ctx = null; let rotorGain = null; let rotorOsc = null; let muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    rotorOsc = ctx.createOscillator();
    rotorOsc.type = 'sawtooth'; rotorOsc.frequency.value = 58;
    const chop = ctx.createOscillator(); chop.frequency.value = 11.5;
    const chopGain = ctx.createGain(); chopGain.gain.value = 0.5;
    rotorGain = ctx.createGain(); rotorGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    chop.connect(chopGain); chopGain.connect(rotorGain.gain);
    rotorOsc.connect(filter); filter.connect(rotorGain); rotorGain.connect(ctx.destination);
    rotorOsc.start(); chop.start();
  }
  function tone(freq, dur, type = 'sine', gain = 0.08, when = 0) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    const t = ctx.currentTime + when;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (rotorGain) rotorGain.gain.value = 0; return muted; },
    update(state) {
      if (!ctx || muted) return;
      const flying = state.phase === 'flying';
      rotorGain.gain.setTargetAtTime(flying ? 0.028 + state.collective * 0.03 : 0, ctx.currentTime, 0.2);
      rotorOsc.frequency.setTargetAtTime(46 + state.rotor * 0.16, ctx.currentTime, 0.2);
    },
    confirm() { tone(880, 0.12); tone(1318, 0.18, 'sine', 0.07, 0.1); },
    warn() { tone(392, 0.14, 'square', 0.035); tone(330, 0.18, 'square', 0.03, 0.15); },
    thud() { tone(72, 0.4, 'sine', 0.16); },
  };
}
