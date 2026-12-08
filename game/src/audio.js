export function createAudio() {
  let ctx = null;

  function getContext() {
    if (!ctx) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          ctx = new AudioCtx();
        }
      } catch (e) {
        // audio context creation blocked or unsupported
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  return {
    kick() {
      const c = getContext();
      if (!c) return;
      try {
        const now = c.currentTime;
        const osc = c.createOscillator();
        const gain = c.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(70, now + 0.09);

        gain.gain.setValueAtTime(0.25, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.09);

        osc.connect(gain);
        gain.connect(c.destination);

        osc.start(now);
        osc.stop(now + 0.09);
      } catch (e) {}
    },
    pass() {
      const c = getContext();
      if (!c) return;
      try {
        const now = c.currentTime;
        const osc = c.createOscillator();
        const gain = c.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.05);

        osc.connect(gain);
        gain.connect(c.destination);

        osc.start(now);
        osc.stop(now + 0.05);
      } catch (e) {}
    },
    whistle(times) {
      const c = getContext();
      if (!c) return;
      try {
        const count = Math.min(Math.max(times || 1, 1), 3);
        const blastDuration = 0.18;
        const gap = 0.08;
        const now = c.currentTime;

        for (let i = 0; i < count; i++) {
          const start = now + i * (blastDuration + gap);

          const osc = c.createOscillator();
          const lfo = c.createOscillator();
          const lfoGain = c.createGain();
          const gain = c.createGain();

          osc.type = 'square';
          osc.frequency.setValueAtTime(2350, start);

          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(30, start);
          lfoGain.gain.setValueAtTime(120, start);

          lfo.connect(lfoGain);
          lfoGain.connect(osc.frequency);

          gain.gain.setValueAtTime(0.15, start);
          gain.gain.setValueAtTime(0.15, start + blastDuration - 0.02);
          gain.gain.linearRampToValueAtTime(0, start + blastDuration);

          osc.connect(gain);
          gain.connect(c.destination);

          lfo.start(start);
          osc.start(start);
          lfo.stop(start + blastDuration);
          osc.stop(start + blastDuration);
        }
      } catch (e) {}
    },
    goal() {
      const c = getContext();
      if (!c) return;
      try {
        const now = c.currentTime;
        const freqs = [523.25, 659.25, 783.99];
        const noteDuration = 0.12;

        freqs.forEach((f, idx) => {
          const start = now + idx * noteDuration;
          const osc = c.createOscillator();
          const gain = c.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, start);

          gain.gain.setValueAtTime(0.18, start);
          gain.gain.linearRampToValueAtTime(0, start + noteDuration);

          osc.connect(gain);
          gain.connect(c.destination);

          osc.start(start);
          osc.stop(start + noteDuration);
        });

        // filtered noise swell
        const noiseDuration = 0.36;
        const bufferSize = c.sampleRate * noiseDuration;
        const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
        const output = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          output[i] = Math.random() * 2 - 1;
        }

        const whiteNoise = c.createBufferSource();
        whiteNoise.buffer = buffer;

        const filter = c.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(800, now);
        filter.frequency.linearRampToValueAtTime(2000, now + noiseDuration);
        filter.Q.setValueAtTime(3, now);

        const noiseGain = c.createGain();
        noiseGain.gain.setValueAtTime(0.01, now);
        noiseGain.gain.linearRampToValueAtTime(0.1, now + noiseDuration * 0.5);
        noiseGain.gain.linearRampToValueAtTime(0, now + noiseDuration);

        whiteNoise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(c.destination);

        whiteNoise.start(now);
        whiteNoise.stop(now + noiseDuration);
      } catch (e) {}
    },
    click() {
      const c = getContext();
      if (!c) return;
      try {
        const now = c.currentTime;
        const osc = c.createOscillator();
        const gain = c.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);

        gain.gain.setValueAtTime(0.08, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.04);

        osc.connect(gain);
        gain.connect(c.destination);

        osc.start(now);
        osc.stop(now + 0.04);
      } catch (e) {}
    }
  };
}
