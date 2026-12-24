/* العرض الحي: بوابة، ثم حديقة تفاعلية، ثم تفتّح الزهرة وظهور الشهادة. */
const Stage = (() => {
  const $ = i => document.getElementById(i), el = $('stage'), cv = $('cv'), c = cv.getContext('2d'); let F, g, raf, T0, t = 0, mode, cur, U0, closing, page, done, auto, muted, hooks = {}, idle;
  const items = () => F.items, now = () => performance.now() / 1000;
  function size() { const W = el.clientWidth, H = el.clientHeight, S = Math.min(2, devicePixelRatio || 1, Math.sqrt(5.2e6 / (W * H))); if (g && g.W === W && g.H === H && g.S === S) return; cv.width = W * S; cv.height = H * S; g = { c, W, H, S, th: F.th, pad: { top: 62, bottom: W < 560 ? 122 : 100 } }; page = cur != null ? Math.floor(cur / perPage(g)) : 0; spots(); }
  const pages = () => Math.ceil(items().length / perPage(g)), slice = () => items().slice(page * perPage(g), (page + 1) * perPage(g));
  function spots() {
    const box = $('spots'); box.textContent = ''; if (mode !== 'garden') return; const L = slice(), base = page * perPage(g);
    plots(g, L.length).forEach((p, i) => { const b = document.createElement('button'), w = Math.min(p.cw * .9, Math.max(p.size, 110)); Object.assign(b.style, { left: p.x - w / 2 + 'px', top: p.y - p.size * .9 + 'px', width: w + 'px', height: p.size * 1.3 + 'px' }); b.setAttribute('aria-label', 'زهرة ' + L[i].data.name); b.onclick = () => open(base + i); box.append(b); });
  }
  const btn = (txt, fn, main) => { const b = document.createElement('button'); b.className = 'pill' + (main ? ' main' : ''); b.textContent = txt; b.onclick = fn; return b; };
  function foot() {
    const f = $('foot'); f.textContent = ''; if (mode === 'intro') { f.append(btn('تخطّي المقدمة', () => { T0 = now() - INTRO; })); return; }
    if (mode === 'garden') {
      const n = items().length, h = document.createElement('div'); h.className = 'hint'; const d = document.createElement('div'); d.className = 'dots'; if (n <= 40) for (let i = 0; i < n; i++) { const x = document.createElement('i'); if (done.has(i)) x.className = 'on'; d.append(x); } h.append(d, done.size === n ? (F.doneText || F.hint) : F.hint);
      if (pages() > 1) f.append(btn('الحديقة السابقة', () => go(-1))); f.append(h); if (pages() > 1) f.append(btn(`التالية (${page + 1} من ${pages()})`, () => go(1))); return;
    }
    if (now() - U0 < 5.5 && !auto) return; const n = items().length;
    if (n > 1) f.append(btn('السابقة', () => jump(-1))); f.append(btn('العودة إلى الحديقة', close, true)); if (n > 1) f.append(btn('التالية', () => jump(1))); f.append(btn('حفظ الشهادة', () => hooks.save?.(cur)));
  }
  function go(d) { page = (page + d + pages()) % pages(); spots(); foot(); }
  function jump(d) { const n = items().length; open((cur + d + n) % n); }
  function open(i) { cur = i; page = Math.floor(i / perPage(g)); mode = 'focus'; U0 = now(); closing = 0; spots(); foot(); setTimeout(() => mode === 'focus' && cur === i && foot(), 5600); Sound.bloom(); }
  function close() { if (mode === 'focus' && !closing) { closing = now(); done.add(cur); } }
  function frame() {
    raf = requestAnimationFrame(frame); const n = now(); t = n - T0; size();
    if (mode === 'intro' && t >= INTRO) { mode = 'garden'; spots(); foot(); if (auto || items().length === 1) { const k = auto ? 900 : 700; setTimeout(() => mode === 'garden' && open(0), k); } }
    c.setTransform(g.S, 0, 0, g.S, 0, 0); c.globalAlpha = 1; const base = page * perPage(g), u = n - U0;
    world(g, t, { names: slice().map(x => x.data.name), base, visited: i => done.has(base + i) || (mode === 'focus' && cur === base + i && u > .6) ? 1 : 0, title: F.title, school: F.school, icon: F.icon });
    if (mode === 'focus') {
      const k = closing ? 1 - seg(n - closing, 0, .6) : 1; if (k > 0) focus(g, t, u, k, { ...items()[cur], icon: F.icon });
      if (closing && k <= 0) { mode = 'garden'; const next = cur + 1; closing = 0; spots(); foot(); if (auto) { if (next < items().length) setTimeout(() => auto && mode === 'garden' && open(next), 700); else setAuto(false); } } else if (auto && u > FOCUS && !closing) close();
    }
  }
  function setAuto(v) { auto = v; $('autoBtn').classList.toggle('on', v); $('autoBtn').textContent = v ? 'إيقاف التلقائي' : 'عرض تلقائي'; if (v && mode === 'garden') { const i = [...items().keys()].find(k => !done.has(k)) ?? 0; open(i); } }
  function replay() { mode = 'intro'; done = new Set(); cur = null; closing = 0; page = 0; T0 = now() - (matchMedia('(prefers-reduced-motion:reduce)').matches ? 8 : 0); Sound.start(muted ? 'none' : F.sound); Sound.gate(); spots(); foot(); }
  function wake() { el.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => el.classList.add('idle'), 4500); }
  el.addEventListener('pointermove', wake); el.addEventListener('pointerdown', wake);
  addEventListener('keydown', e => { if (el.hidden || $('dlg').open) return; if (e.key === 'Escape') mode === 'focus' ? close() : stop(); else if (e.key === 'ArrowLeft') mode === 'focus' && jump(1); else if (e.key === 'ArrowRight') mode === 'focus' && jump(-1); });
  function start(film, h) { F = film; hooks = h; el.hidden = false; g = null; mode = 'intro'; cur = null; auto = false; muted = F.sound === 'none'; $('muteBtn').hidden = muted; $('muteBtn').textContent = 'كتم الصوت'; setAuto(false); done = new Set(); page = 0; size(); replay(); cancelAnimationFrame(raf); frame(); wake(); document.body.style.overflow = 'hidden'; }
  function stop() { cancelAnimationFrame(raf); Sound.stop(); el.hidden = true; document.body.style.overflow = ''; if (document.fullscreenElement) document.exitFullscreen(); hooks.exit?.(); }
  return { start, stop, replay, get on() { return !el.hidden; }, auto: () => setAuto(!auto), mute() { muted = !muted; $('muteBtn').textContent = muted ? 'تشغيل الصوت' : 'كتم الصوت'; muted ? Sound.stop() : Sound.start(F.sound); }, full() { const p = document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.(); p?.catch?.(() => { }); } };
})();
