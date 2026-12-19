// Synthesised sound: a puttering engine, ring chimes, wind and warnings.
// No audio files — everything is oscillators and filtered noise.

export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noiseLen = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = buffer; wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 900; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(ctx.destination);
    wind.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    // Engine note follows throttle, wind follows airspeed.
    update(plane, flying) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const rpm = flying ? 46 + plane.throttle * 74 + (plane.boost ? 22 : 0) : 0;
      engineOsc.frequency.setTargetAtTime(rpm, t, 0.09);
      engineGain.gain.setTargetAtTime(flying && plane.fuel > 0 ? 0.045 + plane.throttle * 0.05 : 0, t, 0.12);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.11, plane.speed / 2600) : 0, t, 0.2);
    },
    ring(centre) {
      tone(880 + centre * 440, 0.34, 'sine', 0.18);
      tone(1320 + centre * 440, 0.42, 'sine', 0.12, null, 0.07);
    },
    miss() { tone(220, 0.3, 'triangle', 0.14, 164); },
    drop() { tone(520, 0.5, 'sine', 0.12, 180); },
    thud() { tone(72, 0.4, 'sine', 0.3, 40); tone(140, 0.18, 'triangle', 0.16, 70); },
    crash() { tone(58, 0.9, 'sawtooth', 0.26, 30); tone(300, 0.5, 'square', 0.08, 60); },
    warn() { tone(1180, 0.12, 'square', 0.05); },
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.16, null, i * 0.13));
    },
    click() { tone(660, 0.08, 'triangle', 0.1); },
  };
}
