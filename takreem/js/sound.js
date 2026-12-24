/* أصوات مولّدة بالكامل: نسيم وعصافير، أو نغمات صندوق موسيقي هادئة. */
const Sound = (() => {
  function bell(ac, out, f, t, v = .08, d = 1.8) { for (const [m, k] of [[1, 1], [2.01, .35], [3.9, .12]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d / m); o.connect(g).connect(out); o.start(t); o.stop(t + d); } }
  function chirp(ac, out, t, s) { for (let i = 0; i < 2 + Math.floor(rnd(s) * 4); i++) { const o = ac.createOscillator(), g = ac.createGain(), a = t + i * .13, f = 2500 + rnd(s + i) * 1700; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(f * (1.1 + rnd(s + i + 5) * .35), a + .05); o.frequency.exponentialRampToValueAtTime(f * .85, a + .1); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(.018, a + .02); g.gain.linearRampToValueAtTime(0, a + .1); o.connect(g).connect(out); o.start(a); o.stop(a + .12); } }
  /* يجدول الخلفية الصوتية بين زمنين */
  function bed(ac, out, mode, t0, from, to) {
    if (mode === 'music') { const sc = [523.25, 587.33, 659.25, 783.99, 880, 1046.5], pat = [0, 2, 3, 5, 3, 2, 1, 3, 4, 3, 2, 0]; for (let i = Math.ceil(from / .62); i * .62 < to; i++) { if (rnd(i) < .82) bell(ac, out, sc[pat[i % 12]] * (i % 24 > 11 ? .75 : 1), t0 + i * .62, .045, 2.2); if (i % 6 === 0) bell(ac, out, sc[pat[i % 12]] / 4, t0 + i * .62, .05, 3.2); } }
    else for (let i = Math.ceil(from / 1.4); i * 1.4 < to; i++) if (rnd(i + 3) < .6) chirp(ac, out, t0 + i * 1.4 + rnd(i) * .7, i);
  }
  function breeze(ac, out, dur) { const n = ac.sampleRate * 4, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = l * .985 + (Math.random() * 2 - 1) * .015; d[i] = l * Math.sin(i / n * Math.PI) ** .5; } const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = .35; s.connect(g).connect(out); s.start(0); if (dur) s.stop(dur); }
  function gate(ac, out, t) { [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(ac, out, f, t + i * .22, .05, 2.4)); }
  function bloom(ac, out, t) { [659.25, 783.99, 987.77, 1174.66, 1318.5].forEach((f, i) => bell(ac, out, f, t + .7 + i * .2, .045, 2)); [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => bell(ac, out, f, t + 3.8 + i * .09, .06, 2.8)); }
  let ac, master, mode, t0, upto, timer;
  return {
    start(m) { this.stop(); if (m === 'none') return; try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } ac.resume?.(); mode = m; master = ac.createGain(); master.gain.value = .9; master.connect(ac.destination); t0 = ac.currentTime + .1; upto = 0; if (m === 'nature') breeze(ac, master); const tick = () => { const n = ac.currentTime - t0 + 4; if (n > upto) { bed(ac, master, mode, t0, upto, n); upto = n; } }; tick(); timer = setInterval(tick, 1500); },
    mute(v) { if (master) master.gain.value = v ? 0 : .9; },
    gate() { if (ac) gate(ac, master, ac.currentTime + 2.2); }, bloom() { if (ac) bloom(ac, master, ac.currentTime); },
    stop() { clearInterval(timer); ac?.close?.(); ac = master = null; },
    async offline(m, n) { if (m === 'none') return null; const D = filmLength(n), o = new OfflineAudioContext(2, Math.ceil(D * 48000), 48000); if (m === 'nature') breeze(o, o.destination, D); bed(o, o.destination, m, 0, 0, D - 2); gate(o, o.destination, 2.2); for (let i = 0; i < n; i++) bloom(o, o.destination, INTRO + i * FOCUS); return o.startRendering(); }
  };
})();
