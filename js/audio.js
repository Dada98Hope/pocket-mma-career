/* All sound is synthesised, so there is nothing to download. */
(function (root) {
  const PMC = (root.PMC = root.PMC || {});
  let ac, out, noise, crowd;
  const A = {
    on: true,
    start() {
      if (!A.on) return;
      try {
        if (!ac) {
          ac = new (root.AudioContext || root.webkitAudioContext)();
          out = ac.createGain(); out.gain.value = 0.7; out.connect(ac.destination);
          noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
          const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          const src = ac.createBufferSource(), f = ac.createBiquadFilter(); src.buffer = noise; src.loop = true;
          f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 0.6;
          crowd = ac.createGain(); crowd.gain.value = 0; src.connect(f).connect(crowd).connect(out); src.start();
        }
        if (ac.state !== 'running') ac.resume().catch(() => {});
      } catch (e) { ac = null; }
    },
    set(on) { A.on = on; if (!on && ac) ac.suspend().catch(() => {}); else A.start(); },
    ok: () => A.on && !A.mute && ac && ac.state === 'running',
    murmur(v) { if (A.ok()) crowd.gain.setTargetAtTime(v, ac.currentTime, 0.5); },
    roar(v) { if (!A.ok()) return; const t = ac.currentTime; crowd.gain.cancelScheduledValues(t); crowd.gain.setTargetAtTime(0.05 + v * 0.3, t, 0.06); crowd.gain.setTargetAtTime(0.045, t + 0.5 + v, 0.7); },
    hiss(freq, len, vol, type) {
      const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; f.type = type || 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.3), t + len);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len);
    },
    tone(from, to, len, vol, type) {
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
    },
    hit(power, target) {
      if (!A.ok()) return;
      const v = PMC.clamp(power / 14, 0.25, 1);
      A.hiss(target === 'legs' ? 3800 : 2300, 0.13, v * 0.8); A.tone(target === 'body' ? 120 : 165, 45, 0.2, v * 0.9);
      if (power > 11) A.roar(v);
    },
    whiff() { if (A.ok()) A.hiss(1500, 0.16, 0.16, 'bandpass'); },
    mat() { if (A.ok()) { A.hiss(420, 0.35, 0.8); A.tone(90, 38, 0.32, 0.8); A.roar(0.5); } },
    tap(q) { if (A.ok()) q === 1 ? A.tone(880, 1320, 0.09, 0.2, 'triangle') : q >= 0.5 ? A.tone(620, 680, 0.07, 0.14, 'triangle') : A.tone(200, 130, 0.12, 0.2, 'square'); },
    bell(n) { if (!A.ok()) return; for (let i = 0; i < n; i++) setTimeout(() => A.ok() && [820, 1240, 2130].forEach((f, k) => A.tone(f, f * 0.995, 1.1 - k * 0.25, 0.22 / (k + 1))), i * 260); },
    buzz(ms) { if (A.mute) return; try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} },
  };
  PMC.audio = A;
})(typeof window !== 'undefined' ? window : globalThis);
