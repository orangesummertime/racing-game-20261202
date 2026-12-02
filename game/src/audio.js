// Ember Circuit — all sound is synthesised with WebAudio, no audio files.
// An engine hum whose pitch follows speed, a scrape when the car slides,
// and short blips for the countdown, a lap, and the finish. Audio starts
// only after the first user gesture, as browsers require.

export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, scrapeGain = null;
  let started = false;

  function ensure() {
    if (started) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      // Engine: two detuned sawtooths through a low-pass filter.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 90;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;
      const g2 = ctx.createGain();
      g2.gain.value = 0.4;
      engineOsc.connect(filter);
      engineOsc2.connect(g2);
      g2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();
      // Scrape: filtered noise, quiet until the car drifts.
      const noiseLen = ctx.sampleRate;
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      scrapeGain = ctx.createGain();
      scrapeGain.gain.value = 0.0;
      noise.connect(band);
      band.connect(scrapeGain);
      scrapeGain.connect(ctx.destination);
      noise.start();
      started = true;
    } catch {
      // No audio is fine: the game plays silently instead of crashing.
      ctx = null;
    }
  }

  function blip(freq, dur, vol) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  return {
    ensure,
    // speedKmh 0..~200, drift 0..1. Called every frame while racing.
    update(speedKmh, drift, racing) {
      if (!ctx || !engineOsc) return;
      const target = racing ? 0.05 + (speedKmh / 200) * 0.06 : 0.0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(55 + speedKmh * 1.1, ctx.currentTime, 0.1);
      scrapeGain.gain.setTargetAtTime(drift > 0.5 ? 0.05 : 0.0, ctx.currentTime, 0.08);
    },
    countBeep: () => blip(440, 0.18, 0.25),
    goBeep: () => blip(880, 0.4, 0.3),
    lapBeep: () => { blip(660, 0.12, 0.25); setTimeout(() => blip(990, 0.2, 0.25), 130); },
    finishFanfare: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.3, 0.28), i * 160)); },
  };
}
