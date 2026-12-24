/* رسم الشهادة. كل النصوص تأتي من البيانات؛ لا يوجد اسم أو عبارة ثابتة هنا. */
const Cert = (() => {
  const FONTS = { amiri: 'Amiri', ruqaa: '"Aref Ruqaa"', kufi: '"Reem Kufi"', tajawal: 'Tajawal' };
  const size = d => d.orient === 'land' ? { w: 1414, h: 1000 } : { w: 1000, h: 1414 };
  const emblemAt = d => d.orient === 'land' ? { x: 707, y: 126, r: 60 } : { x: 500, y: 178, r: 82 };
  const emblem = (d, x, y, s) => { const e = emblemAt(d); return { x: x + e.x * s, y: y + (e.y + e.r * .5) * s, r: e.r * s }; };
  const probe = document.createElement('canvas').getContext('2d');

  /* يوازن أطوال الأسطر كي لا تبقى كلمة يتيمة في السطر الأخير */
  function wrap(font, text, max) {
    let out = greedy(font, text, max); if (out.length < 2 || out.length > 12) return out;
    for (let m = max * .96; m > max * .55; m *= .96) { const o = greedy(font, text, m); if (o.length > out.length) break; if (o.length === out.length) out = o; } return out;
  }
  function greedy(font, text, max) {
    probe.font = font; const out = [];
    for (const para of String(text || '').split('\n')) {
      let line = ''; for (const w of para.split(/\s+/).filter(Boolean)) { const n = line ? line + ' ' + w : w; if (line && probe.measureText(n).width > max) { out.push(line); line = w; } else line = n; }
      if (line) out.push(line);
    }
    return out;
  }
  const fit = (weight, fam, px, text, max) => { probe.font = `${weight} ${px}px ${fam}`; const w = probe.measureText(text).width; return w > max ? px * max / w : px; };

  /* يحسب مواضع الأسطر، ويصغّر العبارة تلقائياً حتى يتسع كل شيء */
  function layout(d) {
    const T = THEMES[d.th], { w, h } = size(d), L = d.orient === 'land', inner = L ? 1060 : 740, top = L ? 218 : 300, bottom = L ? 786 : 1150;
    const line1 = [d.type, d.grade].filter(Boolean).join('  ·  ');
    let blocks;
    for (let f = L ? 37 : 42; f >= 17; f -= 1.5) {
      blocks = []; const add = (kind, text, weight, fam, px, col, lh, gap, max = inner) => { if (text) { const p = fit(weight, fam, px, text, max); blocks.push({ kind, text, font: `${weight} ${p}px ${fam}`, col, h: px * lh, gap }); } };
      add('t', d.school, 700, 'Tajawal', L ? 32 : 36, T.ink, 1.25, 0);
      add('t', d.title, 700, '"Aref Ruqaa"', L ? 74 : 92, T.accent, 1.45, 0);
      add('pill', line1, 700, 'Tajawal', L ? 24 : 27, T.accent, 1.9, L ? 6 : 10);
      wrap(`400 ${L ? 29 : 32}px Amiri`, d.intro, inner).forEach((s, i) => add('t', s, 400, 'Amiri', L ? 29 : 32, T.soft, 1.55, i ? 0 : L ? 8 : 22));
      const np = (L ? 78 : 90) * (d.nameScale || 1); add('t', d.name, 700, FONTS[d.nameFont] || 'Amiri', np, d.ghost ? T.tint : T.ink, 1.42, 0);
      blocks.push({ kind: 'vine', h: 34, gap: 0 });
      wrap(`500 ${f * .72}px Tajawal`, d.reason, inner).forEach((s, i) => add('t', s, 500, 'Tajawal', f * .72, T.soft, 1.5, i ? 0 : 12));
      wrap(`400 ${f}px Amiri`, d.phrase, inner).forEach((s, i) => add('t', s, 400, 'Amiri', f, T.ink, 1.72, i ? 0 : 10));
      wrap(`500 ${f * .66}px Tajawal`, d.extra, inner).forEach((s, i) => add('t', s, 500, 'Tajawal', f * .66, T.soft, 1.5, i ? 0 : 12));
      const tot = blocks.reduce((a, b) => a + b.h + b.gap, 0); if (tot <= (bottom - top) * (L ? .95 : 1)) break;
    }
    const tot = blocks.reduce((a, b) => a + b.h + b.gap, 0), free = Math.max(0, bottom - top - tot), k = Math.min(free / (blocks.filter(b => b.gap).length + 2), L ? 16 : 34);
    let y = top + Math.min(k, (free - k * blocks.filter(b => b.gap).length) / 2); const sq = tot > bottom - top ? (bottom - top) / tot : 1;
    for (const b of blocks) { y += (b.gap + (b.gap ? k : 0)) * sq; b.y = y + b.h * sq / 2; y += b.h * sq; }
    return blocks;
  }
  const lay = new Map();
  function blocksOf(d) { const k = keyOf(d); let b = lay.get(k); if (!b) { b = layout(d); lay.set(k, b); if (lay.size > 60) lay.delete(lay.keys().next().value); } return b; }
  const keyOf = d => { const { logo, ...r } = d; return JSON.stringify(r) + (logo ? logo.src.length + logo.src.slice(-40) : '') + Cert.epoch; };

  function vine(g, c, x, y, w) {
    const T = THEMES[g.th]; c.save(); c.translate(x, y); c.strokeStyle = T.leaf[0]; c.lineWidth = 2; c.lineCap = 'round';
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 20, 0); c.bezierCurveTo(s * w * .3, -10, s * w * .6, 10, s * w, 0); c.stroke(); for (let i = 0; i < 4; i++) leaf(g, c, s * (w * (.3 + i * .17)), (i % 2 ? 5 : -5), 10, s * (i % 2 ? 2 : 1.1)); c.fillStyle = GOLD[g.th][1]; c.beginPath(); c.arc(s * w, 0, 3, 0, TAU); c.fill(); }
    blossom(g, c, 0, 0, 17, 0); c.restore();
  }
  /* عنقود زهور لزاوية الإطار (يُرسم للزاوية العليا اليمنى ثم يُعكس) */
  function corner(g, c, k, n) {
    const T = THEMES[g.th]; c.save(); c.scale(k, k); c.strokeStyle = T.leaf[1]; c.lineWidth = 2.4; c.lineCap = 'round';
    for (const f of [0, 1]) {
      c.save(); if (f) c.transform(0, -1, -1, 0, 0, 0); c.beginPath(); c.moveTo(-6, 8); c.bezierCurveTo(-90, -14, -150, 34, -250, 8); c.stroke();
      for (let i = 0; i < 9; i++) { const x = -42 - i * 24, y = Math.sin((i + 1) * .75) * 9 + 6; leaf(g, c, x, y + (i % 2 ? 11 : -11), 17 - i * .6, i % 2 ? -2.2 : -.95); }
      blossom(g, c, -258, 8, 8, 1); blossom(g, c, -196, 2, 11, 2, 1); blossom(g, c, -140, 14, 14, 3, 2); c.restore();
    }
    blossom(g, c, -88, 26, 24, 2, .4); blossom(g, c, -26, 88, 24, 3, .9); blossom(g, c, -62, 62, 20, 1, .2);
    if (n) lotusSprite(g, c, -34, 40, 46, 1, 0, 1, -Math.PI / 4); else blossom(g, c, -32, 32, 34, 0, .3); c.restore();
  }
  function base(c, d) {
    const T = THEMES[d.th], g = { c, th: d.th, S: 1 }, { w, h } = size(d), G = GOLD[d.th];
    c.save(); rrect(c, 0, 0, w, h, 26); c.clip(); c.fillStyle = vgrad(c, 0, h, T.paper); c.fillRect(0, 0, w, h);
    c.strokeStyle = T.tint; c.lineWidth = 44; c.strokeRect(0, 0, w, h);
    c.save(); c.globalAlpha = .1; c.translate(w / 2, h * .66); lotus(c, h * .21, 1, T.petals[0]); c.restore();
    const gl = c.createRadialGradient(w / 2, h * .13, 0, w / 2, h * .13, h * .2); gl.addColorStop(0, T.petals[0][0]); gl.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gl; c.fillRect(0, 22, w, h * .36);
    const lg = c.createLinearGradient(0, 0, w, h); [G[1], G[0], G[2], G[0], G[1]].forEach((k, i) => lg.addColorStop(i / 4, k)); c.strokeStyle = lg; c.lineWidth = 3.5; rrect(c, 36, 36, w - 72, h - 72, 16); c.stroke(); c.lineWidth = 1.4; rrect(c, 47, 47, w - 94, h - 94, 11); c.stroke();
    const at = (x, y, sx, sy, k, n) => { c.save(); c.translate(x, y); c.scale(sx, sy); corner(g, c, k, n); c.restore(); }, p = 40, L = d.orient === 'land';
    at(w - p, p, 1, 1, L ? .84 : .88, 0); at(p, p, -1, 1, L ? .84 : .88, 0); at(w - p, h - p, 1, -1, L ? .92 : 1.04, 1); at(p, h - p, -1, -1, L ? .92 : 1.04, 1);
    c.restore();
  }
  function paint(c, d, rv, flying) {
    const T = THEMES[d.th], g = { c, th: d.th, S: 1 }, { w, h } = size(d), L = d.orient === 'land', e = emblemAt(d), bl = blocksOf(d), A = i => eo(seg(rv, i * .17, i * .17 + .8));
    c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle';
    /* الشعار أو رمز اللوتس */
    if (d.logo) { const a = A(0), q = Math.min(e.r * 2.5 / d.logo.width, e.r * 2 / d.logo.height); c.save(); c.globalAlpha *= a; c.drawImage(d.logo, e.x - d.logo.width * q / 2, e.y - d.logo.height * q / 2, d.logo.width * q, d.logo.height * q); c.restore(); }
    else if (!flying || rv >= .5) { c.save(); c.translate(e.x, e.y + e.r * .5); lotus(c, e.r, 1, T.petals[d.kind % 4], T.leaf); c.restore(); }
    bl.forEach((b, i) => {
      const a = A(i + 1); if (a <= 0) return; c.save(); c.globalAlpha *= a; c.translate(w / 2, b.y + (1 - a) * 18);
      if (b.kind === 'vine') { c.scale(lerp(.3, 1, a), 1); vine(g, c, 0, 0, 180); }
      else { c.font = b.font; if (b.kind === 'pill') { const pw = c.measureText(b.text).width + 54; c.fillStyle = T.paper[0]; rrect(c, -pw / 2, -b.h / 2, pw, b.h, b.h / 2); c.fill(); c.strokeStyle = GOLD[d.th][1]; c.lineWidth = 1.6; c.stroke(); c.fillStyle = b.col; c.fillText(b.text, 0, 3); } else { c.fillStyle = b.col; c.fillText(b.text, 0, 0); } }
      c.restore();
    });
    /* التوقيع والتاريخ */
    const a = A(bl.length + 1.5); if (a > 0) {
      c.save(); c.globalAlpha *= a; const y = L ? 818 : 1212, dx = L ? 300 : 205, mw = L ? 330 : 330;
      const col = (x, lab, val) => { if (!val) return; c.fillStyle = T.soft; c.font = `500 ${L ? 23 : 25}px Tajawal`; if (lab) c.fillText(lab, x, y); const p = fit(700, 'Amiri', L ? 34 : 37, val, mw); c.fillStyle = T.ink; c.font = `700 ${p}px Amiri`; c.fillText(val, x, y + 44); c.strokeStyle = GOLD[d.th][1]; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 105, y + 78); c.lineTo(x + 105, y + 78); c.stroke(); };
      if (d.teacher && d.date) { col(w / 2 + dx, d.teacherLabel, d.teacher); if (!d.date2) col(w / 2 - dx, d.dateLabel, d.date); else { col(w / 2 - dx, d.date2, d.date); } } else { col(w / 2, d.teacherLabel, d.teacher); col(w / 2, d.dateLabel, d.date); }
      if (d.closing) { const p = fit(400, 'Amiri', L ? 27 : 29, d.closing, L ? 640 : 480); c.font = `400 ${p}px Amiri`; c.fillStyle = T.accent; c.fillText(d.closing, w / 2, L ? 926 : 1212 + 124); }
      c.restore();
    }
    return bl.length;
  }
  /* rv: زمن الكشف عن العناصر؛ Infinity = الشهادة كاملة */
  function draw(c, x, y, s, S, d, rv = Infinity, flying = false) {
    const { w, h } = size(d), px = Math.min(4, s * S), key = keyOf(d), done = (blocksOf(d).length + 2.6) * .17 + .85;
    const b = cached(`cb|${d.th}|${d.orient}|${px.toFixed(3)}`, w * px, h * px, q => { q.scale(px, px); base(q, d); });
    if (rv >= done) { const f = cached(`cf|${key}|${px.toFixed(3)}`, w * px, h * px, q => { q.drawImage(b, 0, 0); q.scale(px, px); paint(q, d, Infinity, false); }, 40); c.drawImage(f, x, y, w * s, h * s); return; }
    c.drawImage(b, x, y, w * s, h * s); c.save(); c.translate(x, y); c.scale(s, s); paint(c, d, rv, flying); c.restore();
  }
  /* نسخة مستقلة عالية الدقة للطباعة والتصدير */
  function render(d, longSide) {
    const { w, h } = size(d), k = longSide / Math.max(w, h), cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    const c = cv.getContext('2d'); c.fillStyle = THEMES[d.th].tint; c.fillRect(0, 0, cv.width, cv.height); c.scale(k, k); base(c, d); paint(c, d, Infinity, false); return cv;
  }
  return { size, emblem, draw, render, FONTS, epoch: 0 };
})();
