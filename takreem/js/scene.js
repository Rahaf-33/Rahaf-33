/* محرّك المشهد: كل ما يُرى في الحديقة يُرسم هنا كدالة في الزمن،
   ولذلك يتطابق العرض المباشر مع الفيديو المُصدَّر إطاراً بإطار.
   g = {c, W, H, S, th, pad}  (سياق الرسم، الأبعاد المنطقية، كثافة البكسل، الثيم، الهوامش) */
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const eio = x => x < .5 ? 4 * x * x * x : 1 - ((-2 * x + 2) ** 3) / 2;
const eo = x => 1 - ((1 - x) ** 3);
const back = x => x <= 0 ? 0 : 1 + 2.4 * ((x - 1) ** 3) + 1.4 * ((x - 1) ** 2);
const fract = x => x - Math.floor(x);
const rnd = n => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);

const THEMES = {
  pink: {
    name: 'الوردي', sky: ['#fbd5df', '#fdeae9', '#fff6ee'], sun: '255,244,224',
    hills: ['#dfe9d3', '#c3d8bb', '#a5c4a1', '#86ab86'], hedge: ['#9dbd98', '#7ba37c', '#5f8963'],
    leaf: ['#8db48b', '#4f7d58'], trunk: '#a07a68', stone: ['#fffaf2', '#f0dfd2', '#d9bfb1'],
    metal: ['#e9cf94', '#c39a4e', '#96713a'], door: ['#ffffff', '#e6c9cd'],
    petals: [['#fde4e8', '#ef9db2'], ['#fff3e4', '#efb795'], ['#f9c9d4', '#dc7592'], ['#fff0f2', '#f4b6c4']],
    ink: '#5a2638', soft: '#8d5566', accent: '#b8476b', dim: '140,72,104', paper: ['#fffdf8', '#fff3ef', '#fde6ea'], tint: '#f8cfd8'
  },
  sky: {
    name: 'السماوي', sky: ['#bfe1f6', '#dceffa', '#f6fcff'], sun: '255,255,246',
    hills: ['#d6e8dc', '#b9d6c3', '#9bc1a8', '#7ca88d'], hedge: ['#93bba2', '#719f84', '#55846b'],
    leaf: ['#85b295', '#467a5e'], trunk: '#8f8078', stone: ['#ffffff', '#e2edf4', '#bccfdc'],
    metal: ['#e6edf2', '#9fb3c1', '#6f8798'], door: ['#ffffff', '#bcd6e8'],
    petals: [['#dff1fc', '#7fbfe8'], ['#ffffff', '#a3c8e0'], ['#bfe0f6', '#4f9fd3'], ['#f3faff', '#9ccdec']],
    ink: '#183c58', soft: '#4c7190', accent: '#23709f', dim: '38,84,118', paper: ['#ffffff', '#f7fcff', '#e3f2fc'], tint: '#c5e2f5'
  }
};
const GOLD = { pink: ['#f1dca6', '#c79f52', '#94702f'], sky: ['#f0dfb2', '#c3a566', '#8d7440'] };

/* ---------- ذاكرة الرسوم الجاهزة ---------- */
const cache = new Map();
function cached(key, w, h, draw, max = 260) {
  let cv = cache.get(key);
  if (cv) { cache.delete(key); cache.set(key, cv); return cv; }
  cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil(w)); cv.height = Math.max(1, Math.ceil(h));
  draw(cv.getContext('2d'), cv.width, cv.height);
  cache.set(key, cv);
  if (cache.size > max) { const k = cache.keys().next().value; const o = cache.get(k); o.width = o.height = 0; cache.delete(k); }
  return cv;
}
function layer(g, name, draw) {
  const cv = cached(`L|${name}|${g.th}|${g.W}|${g.H}|${g.S}`, g.W * g.S, g.H * g.S, c => { c.scale(g.S, g.S); draw({ ...g, c }); });
  g.c.drawImage(cv, 0, 0, g.W, g.H);
}
/* رسم مربّع الشكل بنصف قطر 1 حول المركز */
function sprite(c, key, x, y, r, rot, alpha, draw, px = 128) {
  if (r <= 0 || alpha <= 0) return;
  const cv = cached('S|' + key, px, px, q => { q.translate(px / 2, px / 2); q.scale(px / 2, px / 2); draw(q); });
  c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.globalAlpha *= alpha; c.drawImage(cv, -r, -r, r * 2, r * 2); c.restore();
}
function vgrad(c, y0, y1, cols) { const q = c.createLinearGradient(0, y0, 0, y1); cols.forEach((k, i) => q.addColorStop(i / (cols.length - 1), k)); return q; }
function rrect(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

/* ---------- عناصر نباتية ---------- */
function petalShape(c, L, w) { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-w * .95, -L * .22, -w * .8, -L * .72, 0, -L); c.bezierCurveTo(w * .8, -L * .72, w * .95, -L * .22, 0, 0); }
function petal(c, L, w, rot, col) {
  c.save(); c.rotate(rot); petalShape(c, L, w);
  c.fillStyle = vgrad(c, -L, 0, [col[0], col[1]]); c.fill();
  c.strokeStyle = col[1]; c.globalAlpha *= .45; c.lineWidth = L * .012; c.stroke();
  c.strokeStyle = '#fff'; c.lineWidth = L * .014; c.beginPath(); c.moveTo(0, -L * .12); c.lineTo(0, -L * .82); c.stroke();
  c.restore();
}
/* زهرة اللوتس: open=0 برعم مغلق، open=1 متفتحة بالكامل */
function lotus(c, r, open, col, leafCol) {
  const o = clamp(open, 0, 1.08), a = Math.PI / 180, spread = lerp(.1, 1, o), len = lerp(.86, 1, o), wd = lerp(.3, .27, o);
  const deep = [col[0], col[1]], lite = ['#ffffff', col[0]];
  const ring = (angs, L, k, cs) => angs.forEach(d => petal(c, r * L * len, r * wd * k, d * spread * a, cs));
  ring([-84, 84], .92, .95, deep); ring([-62, 62], 1, 1, deep); ring([-37, 37], 1.03, 1, deep); ring([-13, 13], 1.05, 1, deep);
  ring([-72, 72], .74, .9, [col[0], col[1]]); ring([-48, 48], .8, .95, [col[0], col[1]]); ring([-24, 24], .82, .95, [col[0], col[1]]); ring([0], .84, 1, [col[0], col[1]]);
  c.globalAlpha *= .92; ring([-36, 36], .55, .85, lite); ring([-13, 13], .58, .85, lite); c.globalAlpha /= .92;
  if (leafCol) [-46, 46, 0].forEach(d => petal(c, r * .34, r * .12, d * a * lerp(.5, 1, o), [leafCol[0], leafCol[1]]));
}
function lotusSprite(g, c, x, y, r, open, kind, alpha = 1, rot = 0) {
  const q = Math.round(clamp(open) * 14), T = THEMES[g.th], col = T.petals[kind % 4];
  sprite(c, `lotus|${g.th}|${kind % 4}|${q}`, x, y, r * 1.12, rot, alpha, k => { k.translate(0, .1); lotus(k, .88, q / 14, col, T.leaf); }, 260);
}
function blossom(g, c, x, y, r, kind, rot = 0, alpha = 1) {
  const T = THEMES[g.th], col = T.petals[kind % 4];
  sprite(c, `bl|${g.th}|${kind % 4}`, x, y, r, rot, alpha, k => {
    for (let i = 0; i < 5; i++) { k.save(); k.rotate(i * TAU / 5); k.beginPath(); k.ellipse(0, -.5, .33, .46, 0, 0, TAU); const q = k.createRadialGradient(0, 0, .05, 0, -.4, .75); q.addColorStop(0, col[1]); q.addColorStop(.75, col[0]); k.fillStyle = q; k.fill(); k.strokeStyle = col[1]; k.globalAlpha = .4; k.lineWidth = .02; k.stroke(); k.restore(); }
    k.beginPath(); k.arc(0, 0, .17, 0, TAU); k.fillStyle = GOLD[g.th][0]; k.fill(); k.beginPath(); k.arc(.03, .04, .1, 0, TAU); k.fillStyle = GOLD[g.th][1]; k.fill();
  });
}
function leaf(g, c, x, y, r, rot, alpha = 1) {
  const T = THEMES[g.th];
  sprite(c, `leaf|${g.th}`, x, y, r, rot, alpha, k => { k.translate(0, .95); petalShape(k, 1.9, .62); k.fillStyle = vgrad(k, -1.9, 0, T.leaf); k.fill(); k.strokeStyle = 'rgba(255,255,255,.45)'; k.lineWidth = .05; k.beginPath(); k.moveTo(0, -.1); k.lineTo(0, -1.6); k.stroke(); });
}
function loosePetal(g, c, x, y, r, rot, kind, alpha) {
  const col = THEMES[g.th].petals[kind % 4];
  sprite(c, `lp|${g.th}|${kind % 4}`, x, y, r, rot, alpha, k => { k.translate(0, .9); petalShape(k, 1.8, .75); k.fillStyle = vgrad(k, -1.8, 0, col); k.fill(); }, 64);
}
function spark(c, x, y, r, alpha, th) {
  sprite(c, 'sp|' + th, x, y, r, 0, alpha, k => {
    const q = k.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(255,250,225,.95)'); q.addColorStop(.35, 'rgba(255,240,200,.28)'); q.addColorStop(1, 'rgba(255,240,200,0)'); k.fillStyle = q; k.fillRect(-1, -1, 2, 2);
    k.fillStyle = '#fffdf2'; k.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, m = i % 2 ? .13 : .82; k.lineTo(Math.cos(a) * m, Math.sin(a) * m); } k.fill();
  }, 96);
}
function butterfly(g, c, x, y, r, t, kind) {
  const col = THEMES[g.th].petals[kind % 4], f = .25 + .75 * Math.abs(Math.sin(t * 7 + kind * 2));
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * .9 + kind) * .35);
  for (const s of [-1, 1]) { c.save(); c.scale(s * f, 1); c.fillStyle = col[1]; c.beginPath(); c.ellipse(r * .52, -r * .3, r * .52, r * .42, -.6, 0, TAU); c.fill(); c.fillStyle = col[0]; c.beginPath(); c.ellipse(r * .4, r * .36, r * .36, r * .3, .6, 0, TAU); c.fill(); c.beginPath(); c.ellipse(r * .55, -r * .32, r * .26, r * .18, -.6, 0, TAU); c.fill(); c.restore(); }
  c.strokeStyle = THEMES[g.th].ink; c.lineWidth = r * .11; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -r * .45); c.lineTo(0, r * .5); c.stroke(); c.restore();
}
function tree(g, c, x, y, h, seed) {
  const T = THEMES[g.th]; c.save(); c.translate(x, y);
  c.fillStyle = T.trunk; c.beginPath(); c.moveTo(-h * .035, 0); c.quadraticCurveTo(-h * .012, -h * .3, -h * .02, -h * .6); c.lineTo(h * .02, -h * .6); c.quadraticCurveTo(h * .012, -h * .3, h * .035, 0); c.fill();
  c.strokeStyle = T.trunk; c.lineWidth = h * .02; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -h * .38); c.lineTo(-h * .12, -h * .54); c.moveTo(0, -h * .44); c.lineTo(h * .12, -h * .58); c.stroke();
  const blobs = [[-.17, -.58, .17], [.17, -.6, .17], [0, -.54, .17], [-.1, -.76, .18], [.11, -.77, .17], [0, -.88, .13]];
  for (const [dx, dy, r] of blobs) { c.beginPath(); c.arc((dx + .02) * h, (dy + .03) * h, r * h, 0, TAU); c.fillStyle = T.hedge[1]; c.fill(); }
  for (const [dx, dy, r] of blobs) { c.beginPath(); c.arc((dx - .015) * h, (dy - .02) * h, r * h * .88, 0, TAU); c.fillStyle = T.hedge[0]; c.fill(); }
  for (let i = 0; i < 22; i++) { const a = rnd(seed + i) * TAU, m = Math.sqrt(rnd(seed + i + 50)); blossom(g, c, Math.cos(a) * m * h * .27, -h * .69 + Math.sin(a) * m * h * .23, h * (.018 + rnd(i + seed) * .016), i, i); }
  c.restore();
}
function tuft(g, c, x, y, h, seed) {
  c.save(); c.translate(x, y); c.strokeStyle = THEMES[g.th].leaf[1]; c.globalAlpha *= .75; c.lineCap = 'round'; c.lineWidth = h * .09;
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * h * .06, 0); c.quadraticCurveTo(i * h * .1, -h * .5, i * h * .24, -h * (.75 + rnd(seed + i) * .4)); c.stroke(); }
  c.restore(); if (rnd(seed) > .45) loosePetal(g, c, x + h * .24, y - h * 1.02, h * .14, .3, seed | 0, 1);
}

/* ---------- الحديقة ---------- */
const portrait = g => g.W / g.H < .92;
function hillY(g, i, x) { const { W, H } = g, base = [.42, .47, .6, .77][i]; return H * base + Math.sin(x / W * [4.4, 3.4, 4.1, 3.2][i] + [0, 2.2, .4, 2.6][i]) * H * [.03, .035, .03, .024][i]; }
function gardenBack(g) {
  layer(g, 'garden', g => {
    const { c, W, H } = g, T = THEMES[g.th], m = Math.min(W, H);
    c.fillStyle = vgrad(c, 0, H * .55, T.sky); c.fillRect(0, 0, W, H);
    const sx = W * .5, sy = H * .33, q = c.createRadialGradient(sx, sy, 0, sx, sy, Math.max(W, H) * .5);
    q.addColorStop(0, `rgba(${T.sun},1)`); q.addColorStop(.25, `rgba(${T.sun},.6)`); q.addColorStop(1, `rgba(${T.sun},0)`); c.fillStyle = q; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) {
      c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, hillY(g, i, x)); c.lineTo(W, H);
      const top = H * [.39, .44, .57, .75][i]; c.fillStyle = vgrad(c, top, H, [T.hills[i], T.hills[Math.min(3, i + 1)]]); c.fill();
      if (i === 1) { for (let k = 0; k < 9; k++) { const x = W * (k + rnd(k)) / 9; if (Math.abs(x - W / 2) > W * .1) tree(g, c, x, hillY(g, 1, x) + 3, m * (.06 + rnd(k + 9) * .05), k * 7); } }
    }
    const th = Math.min(H * .42, W * .42);
    tree(g, c, W * .015, H * .61, th * 1.12, 3); tree(g, c, W * .985, H * .61, th * 1.12, 40);
    tree(g, c, W * .015 + th * .36, H * .6, th * .78, 90); tree(g, c, W * .985 - th * .36, H * .6, th * .78, 130);
    for (let i = 0; i < 40; i++) { const y = H * (.6 + rnd(i + 200) * .4), x = rnd(i + 300) * W; tuft(g, c, x, y, m * (.022 + (y / H - .55) * .05), i); }
    for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(W * (.5 + Math.sin(i * 1.2) * .05), H * (.6 + i * .048), m * (.022 + i * .006), m * (.007 + i * .002), 0, 0, TAU); c.fill(); }
  });
}
function clouds(g, t) {
  const { c, W, H } = g;
  for (let i = 0; i < 4; i++) {
    const r = Math.min(W, H) * (.13 + rnd(i) * .07), x = fract(rnd(i + 5) + t * .0035 * (1 + i * .3)) * (W + r * 3) - r * 1.5, y = H * (.08 + i * .075);
    sprite(c, 'cloud', x, y, r, 0, .75, k => { k.fillStyle = 'rgba(255,255,255,.85)'; for (const [a, b, d] of [[-.5, .12, .24], [-.18, -.02, .34], [.2, .03, .3], [.52, .14, .2]]) { k.beginPath(); k.arc(a, b, d, 0, TAU); k.fill(); } k.fillRect(-.52, .1, 1.05, .25); }, 256);
  }
}
/* مواضع زهور الطالبات */
function perPage(g) { return portrait(g) ? (g.W < 560 ? 8 : 12) : 12; }
function plots(g, n) {
  const { W, H } = g, pb = g.pad?.bottom || 0, P = portrait(g);
  const cols = P ? (W < 560 ? 2 : 3) : (n <= 3 ? n : n <= 6 ? 3 : 4), rows = Math.ceil(n / cols), out = [];
  const y0 = H * (P ? .43 : .43), y1 = H - Math.max(pb, H * .05), gap = (y1 - y0) / rows;
  let dir = 1;
  for (let r = 0; r < rows; r++) {
    /* صفوف متبادلة كي لا تعلو زهرةٌ لافتةَ الصف الذي خلفها */
    const m = Math.min(cols, n - r * cols); if ((cols - m) % 2 === 0) dir = -dir;
    const cw = W * (P ? .9 : .84) / cols, off = rows > 1 ? dir * cw * (P ? .17 : .25) : 0;
    for (let k = 0; k < m; k++) {
      const x = W / 2 - (k - (m - 1) / 2) * cw + off, depth = lerp(.84, 1, rows > 1 ? r / (rows - 1) : 1);
      const size = Math.min(gap * (rows > 1 ? .92 : .66), H * .24, cw * .8) * depth;
      out.push({ x, y: Math.min(y0 + gap * (r + .5) + size * .3 + (k % 2 ? gap * .06 : -gap * .02), y1 - size * .1 - 2 * clamp(size * .105, 12, 30) - 6), size, cw });
    }
  }
  return out;
}
function plant(g, p, i, grow, open, t, name, glow) {
  if (grow <= 0) return;
  const { c } = g, T = THEMES[g.th], k = back(grow), s = p.size, sway = Math.sin(t * 1.1 + i * 1.7) * s * .025, h = s * .62 * k;
  if (glow > 0) { const q = c.createRadialGradient(p.x, p.y - h, 0, p.x, p.y - h, s * .62); q.addColorStop(0, `rgba(255,255,255,${.62 * glow})`); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(p.x - s, p.y - h - s, s * 2, s * 2); }
  c.fillStyle = 'rgba(40,80,55,.22)'; c.beginPath(); c.ellipse(p.x, p.y, s * .19 * k, s * .035, 0, 0, TAU); c.fill();
  c.strokeStyle = T.leaf[1]; c.lineWidth = s * .026; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.quadraticCurveTo(p.x + s * .03, p.y - h * .5, p.x + sway, p.y - h); c.stroke();
  const lk = back(seg(grow, .35, 1)); leaf(g, c, p.x - s * .1 * lk, p.y - h * .36, s * .13 * lk, -1.05 + sway * .01); leaf(g, c, p.x + s * .11 * lk, p.y - h * .5, s * .13 * lk, 1.0 + sway * .01);
  const hr = s * lerp(.29, .36, open) * back(seg(grow, .3, 1));
  lotusSprite(g, c, p.x + sway, p.y - h - hr * .12, hr, lerp(.12, 1, open), i, 1, sway * .012);
  if (name) {
    const a = seg(grow, .7, 1); if (a <= 0) return;
    let fs = clamp(s * .105, 12, 30); c.save(); c.globalAlpha *= a; c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${fs}px Tajawal`; let w = c.measureText(name).width; const max = p.cw * .94 - fs * 2.6; if (w > max) { fs = Math.max(9, fs * max / w); c.font = `700 ${fs}px Tajawal`; w = Math.min(max, c.measureText(name).width); }
    const bw = w + fs * 2.5, bh = fs * 2, by = p.y + s * .1; c.strokeStyle = T.leaf[1]; c.lineWidth = Math.max(1, fs * .1); c.beginPath(); c.moveTo(p.x, p.y + s * .02); c.lineTo(p.x, by + 2); c.stroke();
    c.fillStyle = `rgba(${T.dim},.2)`; rrect(c, p.x - bw / 2, by + fs * .16, bw, bh, bh / 2); c.fill();
    c.fillStyle = '#fffdfa'; rrect(c, p.x - bw / 2, by, bw, bh, bh / 2); c.fill(); c.strokeStyle = T.tint; c.lineWidth = 1; c.stroke();
    c.fillStyle = T.petals[i % 4][1]; c.beginPath(); c.arc(p.x + bw / 2 - fs * .85, by + bh / 2, fs * .24, 0, TAU); c.fill();
    c.fillStyle = T.ink; c.fillText(name, p.x - fs * .3, by + bh / 2 + fs * .1, max); c.restore();
    p.sign = { y: by + bh };
  }
}
function petalRain(g, t, n, alpha = 1, speed = 1) {
  const { c, W, H } = g, m = Math.min(W, H);
  for (let i = 0; i < n; i++) {
    const sp = (.035 + rnd(i + 11) * .04) * speed, y = fract(rnd(i + 21) + t * sp) * 1.15 - .07, x = fract(rnd(i + 31) + t * .008 * (rnd(i) - .3)) + Math.sin(t * .7 + i * 2.1) * .025;
    loosePetal(g, c, x * W, y * H, m * (.007 + rnd(i + 41) * .009), t * (.5 + rnd(i) * .9) + i, i, alpha * (.55 + rnd(i + 51) * .45));
  }
}
function sparkles(g, t, n, x, y, w, h, alpha = 1, k = 1) {
  const m = Math.min(g.W, g.H);
  for (let i = 0; i < n; i++) { const p = t * (.35 + rnd(i) * .35) + rnd(i + 7), cyc = Math.floor(p), a = Math.sin(fract(p) * Math.PI); spark(g.c, x + rnd(i * 3.3 + cyc * 1.7) * w, y + rnd(i * 5.1 + cyc * 2.3) * h, m * (.012 + rnd(i + 3) * .016) * k * (.6 + a * .4), a * alpha, g.th); }
}

/* ---------- رموز الإنجاز ---------- */
const SYMBOLS = {
  star(k) { k.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, m = i % 2 ? .3 : .68; k.lineTo(Math.cos(a) * m, Math.sin(a) * m); } k.closePath(); k.fill(); },
  cap(k) { k.beginPath(); k.moveTo(0, -.45); k.lineTo(.72, -.12); k.lineTo(0, .21); k.lineTo(-.72, -.12); k.closePath(); k.fill(); k.beginPath(); k.moveTo(-.38, .12); k.lineTo(-.38, .4); k.quadraticCurveTo(0, .62, .38, .4); k.lineTo(.38, .12); k.lineTo(0, .3); k.closePath(); k.fill(); k.lineWidth = .06; k.beginPath(); k.moveTo(.6, -.08); k.lineTo(.6, .36); k.stroke(); k.beginPath(); k.arc(.6, .42, .08, 0, TAU); k.fill(); },
  book(k) { for (const s of [-1, 1]) { k.save(); k.scale(s, 1); k.beginPath(); k.moveTo(.03, -.34); k.quadraticCurveTo(.35, -.56, .7, -.4); k.lineTo(.7, .36); k.quadraticCurveTo(.35, .2, .03, .42); k.closePath(); k.fill(); k.restore(); } },
  trophy(k) { k.beginPath(); k.moveTo(-.36, -.56); k.lineTo(.36, -.56); k.quadraticCurveTo(.36, .1, 0, .16); k.quadraticCurveTo(-.36, .1, -.36, -.56); k.fill(); k.fillRect(-.06, .1, .12, .28); rrect(k, -.28, .36, .56, .18, .04); k.fill(); k.lineWidth = .09; k.beginPath(); k.arc(-.4, -.3, .18, .8, 4.6); k.stroke(); k.beginPath(); k.arc(.4, -.3, .18, -1.4, 2.3); k.stroke(); },
  medal(k) { k.beginPath(); k.moveTo(-.36, -.7); k.lineTo(-.1, -.7); k.lineTo(.14, -.14); k.lineTo(-.12, -.1); k.closePath(); k.fill(); k.beginPath(); k.moveTo(.36, -.7); k.lineTo(.1, -.7); k.lineTo(-.14, -.14); k.lineTo(.12, -.1); k.closePath(); k.fill(); k.beginPath(); k.arc(0, .24, .4, 0, TAU); k.fill(); k.fillStyle = '#fffaf0'; k.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, m = i % 2 ? .1 : .24; k.lineTo(Math.cos(a) * m, .24 + Math.sin(a) * m); } k.fill(); },
  bulb(k) { k.beginPath(); k.arc(0, -.16, .42, .75 * Math.PI, .25 * Math.PI); k.lineTo(.17, .32); k.lineTo(-.17, .32); k.closePath(); k.fill(); rrect(k, -.18, .38, .36, .1, .05); k.fill(); rrect(k, -.12, .52, .24, .1, .05); k.fill(); },
  heart(k) { k.beginPath(); k.moveTo(0, .55); k.bezierCurveTo(-.95, -.05, -.6, -.72, 0, -.3); k.bezierCurveTo(.6, -.72, .95, -.05, 0, .55); k.fill(); },
  rosette(k) { k.beginPath(); k.moveTo(-.2, .1); k.lineTo(-.34, .7); k.lineTo(-.1, .56); k.lineTo(0, .3); k.lineTo(.1, .56); k.lineTo(.34, .7); k.lineTo(.2, .1); k.fill(); k.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, m = .46 + Math.cos(a * 12) * .05; k.lineTo(Math.cos(a) * m, -.14 + Math.sin(a) * m); } k.fill(); k.strokeStyle = '#fffaf0'; k.lineWidth = .09; k.lineCap = k.lineJoin = 'round'; k.beginPath(); k.moveTo(-.17, -.14); k.lineTo(-.03, 0); k.lineTo(.2, -.28); k.stroke(); },
  speech(k) { rrect(k, -.62, -.5, 1.24, .78, .24); k.fill(); k.beginPath(); k.moveTo(-.3, .2); k.lineTo(-.36, .62); k.lineTo(.08, .24); k.fill(); k.fillStyle = '#fffaf0'; for (const x of [-.28, 0, .28]) { k.beginPath(); k.arc(x, -.11, .08, 0, TAU); k.fill(); } },
  sprout(k) { k.lineWidth = .09; k.lineCap = 'round'; k.beginPath(); k.moveTo(0, .62); k.quadraticCurveTo(.02, .1, 0, -.1); k.stroke(); for (const s of [-1, 1]) { k.save(); k.scale(s, 1); k.beginPath(); k.moveTo(0, .02); k.quadraticCurveTo(.12, -.5, .68, -.5); k.quadraticCurveTo(.6, .06, 0, .02); k.fill(); k.restore(); } }
};
function symbol(c, name, x, y, r, th, alpha = 1) {
  sprite(c, `sym|${name}|${th}`, x, y, r, 0, alpha, k => { const G = GOLD[th]; k.fillStyle = k.strokeStyle = vgrad(k, -.7, .7, [G[1], G[2]]); (SYMBOLS[name] || SYMBOLS.star)(k); }, 160);
}
function bubble(g, name, x, y, r, a) {
  if (a <= 0) return; const { c } = g;
  c.save(); c.globalAlpha *= a; const q = c.createRadialGradient(x, y, r * .3, x, y, r * 1.7); q.addColorStop(0, 'rgba(255,252,240,.9)'); q.addColorStop(1, 'rgba(255,252,240,0)'); c.fillStyle = q; c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  c.fillStyle = 'rgba(255,255,255,.82)'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = GOLD[g.th][1]; c.lineWidth = Math.max(1, r * .05); c.stroke(); c.globalAlpha *= .4; c.beginPath(); c.arc(x, y, r * .86, 0, TAU); c.stroke(); c.restore();
  symbol(c, name, x, y, r * .72, g.th, a);
}

/* ---------- البوابة ---------- */
function gateGeo(g) {
  const { W, H } = g, hw = Math.min(W * .235, H * .235), oh = hw * 2.35, gy = H * (portrait(g) ? .76 : .84);
  return { cx: W / 2, gy, hw, oh, sh: oh - hw * .95, pw: hw * .3 };
}
const doorTop = (q, x) => q.sh + (q.oh - q.sh) * Math.sqrt(Math.max(0, 1 - ((1 - x / q.hw) ** 2)));
function doorArt(g, q) {
  const S = g.S, T = THEMES[g.th], pad = 4;
  return cached(`door|${g.th}|${q.hw.toFixed(1)}|${S}`, (q.hw + pad * 2) * S, (q.oh + pad * 2) * S, c => {
    c.scale(S, S); c.translate(pad, q.oh + pad); const hw = q.hw, lw = hw * .05;
    const outline = (i) => { c.beginPath(); c.moveTo(i, -i); for (let x = i; x <= hw - i * .4; x += hw / 40) c.lineTo(x, -(doorTop(q, x) - i)); c.lineTo(hw - i * .4, -(q.oh - i)); c.lineTo(hw - i * .4, -i); c.closePath(); };
    c.lineJoin = c.lineCap = 'round';
    const draw = (off, col, k) => {
      c.save(); c.translate(off, off); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw * k; outline(lw * .7); c.stroke();
      const line = (a, b, d, e) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); };
      const r1 = -q.oh * .13, r2 = -q.oh * .36; line(lw, r1, hw - lw, r1); line(lw, r2, hw - lw, r2); line(lw, r2 - hw * .1, hw - lw, r2 - hw * .1);
      c.lineWidth = lw * .62 * k; for (let i = 1; i < 6; i++) { const x = hw * i / 6; line(x, r2 - hw * .1, x, -(doorTop(q, x) - lw)); if (i % 2) line(x, 0 - lw, x, r1); }
      for (let i = 0; i < 3; i++) { const x = hw * (i + .5) / 3, yc = (r1 + r2) / 2; c.beginPath(); c.ellipse(x, yc, hw * .13, (r1 - r2) * .42, 0, 0, TAU); c.stroke(); c.beginPath(); c.arc(x, yc, hw * .035, 0, TAU); c.fill(); }
      for (let i = 1; i < 6; i++) { const x = hw * i / 6, y = -(doorTop(q, x) * .62 + q.oh * .1); c.beginPath(); c.arc(x - hw * .042, y, hw * .042, 0, TAU); c.stroke(); c.beginPath(); c.arc(x + hw * .042, y, hw * .042, 0, TAU); c.stroke(); }
      c.restore();
    };
    draw(lw * .32, T.metal[2], 1); draw(0, T.door[0], 1); draw(-lw * .1, T.metal[0], .28);
    c.fillStyle = T.door[0]; c.strokeStyle = GOLD[g.th][1]; c.lineWidth = lw * .5; c.beginPath(); c.arc(hw, -q.oh * .52, hw * .24, Math.PI / 2, Math.PI * 1.5); c.fill(); c.stroke();
    c.save(); c.beginPath(); c.rect(0, -q.oh, hw, q.oh); c.clip(); c.translate(hw, -q.oh * .52 + hw * .11); lotus(c, hw * .2, 1, T.petals[0], T.leaf); c.restore();
  });
}
function door(g, q, side, ang) {
  const art = doorArt(g, q), { c } = g, n = 48, pad = 4, eye = q.gy - q.oh * .5, k = art.width / n, ow = q.hw + pad * 2, oh = q.oh + pad * 2;
  c.save(); if (side > 0) { c.translate(q.cx * 2, 0); c.scale(-1, 1); }
  const X = u => { const z = u * Math.sin(ang), p = 1 / (1 + z * .55); return [q.cx - q.hw - pad + u * ow * Math.cos(ang) * p, p]; };
  for (let i = 0; i < n; i++) { const [x0, p] = X(i / n), [x1] = X((i + 1) / n), top = eye + (q.gy - oh + pad - eye) * p; c.drawImage(art, i * k, 0, k, art.height, x0, top, x1 - x0 + .7, oh * p); }
  c.restore();
}
function gateFront(g) {
  layer(g, 'gate', g => {
    const { c, W, H } = g, T = THEMES[g.th], q = gateGeo(g), { cx, gy, hw, pw } = q, m = Math.min(W, H);
    /* السياج النباتي */
    const hh = q.oh * .56;
    for (const s of [-1, 1]) {
      for (let pass = 0; pass < 2; pass++) for (let x = 0, i = 0; x < W / 2; x += hw * .23, i++) { const px = cx + s * (hw + pw + x), r = hw * (.25 + rnd(i + s + 4) * .07); c.fillStyle = T.hedge[pass ? 0 : 1]; c.beginPath(); c.arc(px, gy - hh + (pass ? -r * .1 : r * .16), r * (pass ? .86 : 1), 0, TAU); c.fill(); }
      const x0 = s < 0 ? 0 : cx + hw, w = W / 2 - hw; c.fillStyle = vgrad(c, gy - hh, gy, [T.hedge[0], T.hedge[1], T.hedge[2]]); c.fillRect(x0, gy - hh, w, hh + 4);
      for (let i = 0; i < 90; i++) { const x = cx + s * (hw + pw + rnd(i + 60 + s) * (W / 2)), y = gy - rnd(i + 80 + s) * hh * 1.12; if (i % 3) leaf(g, c, x, y, hw * .055, rnd(i) * 6, .55); else blossom(g, c, x, y, hw * (.05 + rnd(i) * .045), i, i); }
    }
    /* الأرض والممر */
    c.fillStyle = vgrad(c, gy, H, [T.hills[2], T.hills[3]]); c.beginPath(); c.moveTo(0, gy - 1); c.lineTo(W, gy - 1); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    c.fillStyle = vgrad(c, gy, H, [T.stone[1], T.stone[0]]); c.beginPath(); c.moveTo(cx - hw * .82, gy - 1); c.lineTo(cx + hw * .82, gy - 1); c.bezierCurveTo(cx + hw, gy + (H - gy) * .5, cx + hw * 1.5, H * .98, cx + hw * 1.8, H); c.lineTo(cx - hw * 1.8, H); c.bezierCurveTo(cx - hw * 1.5, H * .98, cx - hw, gy + (H - gy) * .5, cx - hw * .82, gy - 1); c.fill();
    c.save(); c.clip(); c.strokeStyle = T.stone[2]; c.globalAlpha = .55; c.lineWidth = Math.max(1, m * .002); for (let r = 0; r < 6; r++) { const y = gy + (H - gy) * ((r + 1) / 6) ** 1.35; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); const yp = gy + (H - gy) * (r / 6) ** 1.35; for (let k = -4; k <= 4; k++) { const f = (k + (r % 2) * .5) * hw * .36; c.beginPath(); c.moveTo(cx + f * (1 + r * .17), yp); c.lineTo(cx + f * (1.17 + r * .17), y); c.stroke(); } } c.restore();
    for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, y = gy + (H - gy) * (.12 + rnd(i) * .85), x = cx + s * (hw * 1.25 + (y - gy) * .5 + rnd(i + 9) * W * .35); tuft(g, c, x, y, m * .035, i + 4); if (i % 2) blossom(g, c, x + 6, y, m * .012, i, i); }
    /* القوس */
    const R = hw + pw, ro = q.oh - q.sh; c.save(); c.translate(cx, gy);
    c.beginPath(); c.moveTo(-R, -q.sh); c.ellipse(0, -q.sh, R, ro + pw, 0, Math.PI, 0); c.lineTo(hw, -q.sh); c.ellipse(0, -q.sh, hw, ro, 0, 0, Math.PI, true); c.closePath(); c.fillStyle = vgrad(c, -q.oh - pw, -q.sh, [T.stone[0], T.stone[1]]); c.fill(); c.strokeStyle = T.stone[2]; c.lineWidth = hw * .015; c.stroke();
    c.strokeStyle = GOLD[g.th][1]; c.lineWidth = hw * .014; c.beginPath(); c.ellipse(0, -q.sh, hw + pw * .3, ro + pw * .3, 0, Math.PI, 0); c.stroke();
    /* الأعمدة */
    for (const s of [-1, 1]) {
      const x = s < 0 ? -R : hw, lg = c.createLinearGradient(x, 0, x + pw, 0); lg.addColorStop(0, T.stone[0]); lg.addColorStop(.6, T.stone[1]); lg.addColorStop(1, T.stone[2]); c.fillStyle = lg; c.fillRect(x, -q.sh, pw, q.sh);
      c.fillStyle = T.stone[2]; c.globalAlpha = .5; for (let i = 1; i < 4; i++) c.fillRect(x + pw * i / 4 - hw * .006, -q.sh + pw * .4, hw * .012, q.sh - pw * .9); c.globalAlpha = 1;
      for (const [y, h, e] of [[-pw * .42, .42, .16], [-q.sh - pw * .06, .3, .16]]) { c.fillStyle = vgrad(c, y, y + pw * h, [T.stone[0], T.stone[1]]); rrect(c, x - pw * e, y, pw * (1 + e * 2), pw * h, pw * .06); c.fill(); c.strokeStyle = T.stone[2]; c.lineWidth = hw * .01; c.stroke(); }
    }
    c.restore();
  });
}
function garland(g, t) {
  const q = gateGeo(g), { c } = g, R = q.hw + q.pw * .55, ro = q.oh - q.sh + q.pw * .55, n = 38, L = [];
  for (let i = 0; i < n; i++) { const a = Math.PI * (1 + i / (n - 1)); L.push([q.cx + Math.cos(a) * R, q.gy - q.sh + Math.sin(a) * ro, Math.abs(i / (n - 1) - .5) * 2]); }
  for (const s of [-1, 1]) for (let i = 1; i < 9; i++) L.push([q.cx + s * (R + Math.sin(i * 1.5) * q.pw * .28), q.gy - q.sh + i * q.sh * .085, 1 + i * .08]);
  L.forEach(([x, y, d], i) => { const k = back(seg(t, .5 + (1.6 - Math.min(1.6, d)) * .9, 1.5 + (1.6 - Math.min(1.6, d)) * .9)); if (k > 0) for (let j = 0; j < 2; j++) leaf(g, c, x + (rnd(i + j) - .5) * q.pw * .8, y + (rnd(i + j + 9) - .5) * q.pw * .8, q.hw * .095 * k, rnd(i * 2 + j) * 6 + Math.sin(t + i) * .06); });
  L.forEach(([x, y, d], i) => { const b = .8 + (1.6 - Math.min(1.6, d)) * .9 + rnd(i) * .3, k = back(seg(t, b, b + .8)), r = q.hw * (.075 + rnd(i + 4) * .06); blossom(g, c, x + (rnd(i + 70) - .5) * q.pw * .7, y + (rnd(i + 90) - .5) * q.pw * .7, r * k, i, i + Math.sin(t * .9 + i) * .08); });
}
function plaque(g, t, title, school) {
  if (!title && !school) return; const q = gateGeo(g), { c, W } = g, T = THEMES[g.th], a = eo(seg(t, 1.2, 2.2)); if (a <= 0) return;
  const y = q.gy - q.oh - q.pw * 2, fs = q.hw * .27; c.save(); c.globalAlpha *= a; c.translate(q.cx, y + (1 - a) * 14); c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle';
  let f1 = fs; c.font = `700 ${f1}px "Aref Ruqaa"`; let w1 = title ? c.measureText(title).width : 0; let f2 = fs * .48; c.font = `700 ${f2}px Tajawal`; let w2 = school ? c.measureText(school).width : 0;
  const lim = W * .86 - fs, sc = Math.min(1, lim / Math.max(w1, w2, 1)); f1 *= sc; f2 *= sc; w1 *= sc; w2 *= sc; const bw = Math.max(w1, w2) + fs * 1.8, bh = (title ? fs * 1.5 : 0) + (school ? fs * .85 : 0) + fs * .3;
  c.fillStyle = `rgba(${T.dim},.18)`; rrect(c, -bw / 2, -bh / 2 + fs * .12, bw, bh, fs * .5); c.fill(); c.fillStyle = T.paper[0]; rrect(c, -bw / 2, -bh / 2, bw, bh, fs * .5); c.fill(); c.strokeStyle = GOLD[g.th][1]; c.lineWidth = Math.max(1, fs * .04); rrect(c, -bw / 2 + fs * .12, -bh / 2 + fs * .12, bw - fs * .24, bh - fs * .24, fs * .4); c.stroke();
  c.fillStyle = T.accent; if (title) { c.font = `700 ${f1}px "Aref Ruqaa"`; c.fillText(title, 0, school ? -fs * .34 : 0); } c.fillStyle = T.ink; if (school) { c.font = `700 ${f2}px Tajawal`; c.fillText(school, 0, title ? fs * .66 : 0); } c.restore();
}

/* ---------- تركيب المشهد ----------
   t: زمن المشهد. st: {names, visited(i)=>0..1, title, school, icon, base} */
const INTRO = 10.2;
const ICONS = ['star', 'cap', 'medal', 'heart', 'trophy', 'bulb'];
function world(g, t, st) {
  const w = st.calm ?? t, { c, W, H } = g, cam = eio(seg(t, 4.3, 7.4)), q = gateGeo(g), fx = q.cx, fy = q.gy - q.oh * .5;
  const z = lerp(1.14, 1, cam);
  c.save(); if (cam < 1) { c.translate(fx, H * .5); c.scale(z, z); c.translate(-fx, -H * .5); }
  gardenBack(g); clouds(g, w);
  const list = st.names, ps = plots(g, list.length), n = list.length;
  if (t > 5.6) ps.map((p, i) => [p, i]).forEach(([p, i]) => { const d = 6 + i * Math.min(.16, 1.6 / n); plant(g, p, i + st.base, seg(t, d, d + 1.25), st.visited(i), t, list[i], .55 + Math.sin(t * 1.3 + i) * .25); });
  c.restore();
  /* رموز الإنجاز */
  const icons = [st.icon, ...ICONS.filter(k => k !== st.icon)].slice(0, 5), order = [3, 1, 0, 2, 4], P = portrait(g), ir = Math.min(W * .058, H * .05);
  if (t > 6.6) order.forEach((id, i) => {
    const k = seg(t, 6.8 + i * .22, 8.4 + i * .22), e = eo(k), x = W * (P ? .14 + i * .18 : .26 + i * .12), y0 = H * (P ? .3 : .25) - Math.sin((i + .5) / 5 * Math.PI) * H * .07;
    bubble(g, icons[id], x, lerp(H * .55, y0, e) + Math.sin(t * 1.1 + i * 1.3) * H * .008, ir * (id ? 1 : 1.3) * back(seg(k, 0, .7)), seg(k, 0, .4));
  });
  if (cam < 1) {
    /* وهج خلف البوابة ثم البوابة نفسها، والكاميرا تعبر من خلالها */
    const zoom = Math.exp(cam * 1.75), ga = 1 - seg(cam, .72, 1), op = eio(seg(t, 2.2, 5));
    c.save(); c.globalAlpha = ga; c.translate(fx, fy); c.scale(zoom, zoom); c.translate(-fx, -fy);
    const gl = c.createRadialGradient(fx, fy, 0, fx, fy, q.hw * 1.25); gl.addColorStop(0, `rgba(255,252,236,${.25 + .6 * Math.sin(op * Math.PI)})`); gl.addColorStop(1, 'rgba(255,252,236,0)'); c.fillStyle = gl; c.fillRect(fx - q.hw, fy - q.oh * .6, q.hw * 2, q.oh * 1.1);
    door(g, q, -1, op * 1.3); door(g, q, 1, op * 1.3); gateFront(g); garland(g, Math.max(t, w)); plaque(g, t, st.title, st.school);
    sparkles(g, w, 16, fx - q.hw * 1.6, q.gy - q.oh * 1.3, q.hw * 3.2, q.oh * 1.2, seg(t, 1, 3)); c.restore();
  }
  for (let i = 0; i < 5; i++) { const s = i * 2.4, a = seg(t, 1.5 + i * .5, 3 + i * .5); if (a > 0) { c.save(); c.globalAlpha = a; butterfly(g, c, W * (.5 + .42 * Math.sin(w * .13 * (1 + i * .13) + s)), H * (.4 + .24 * Math.sin(w * .21 + s * 1.7)) + Math.sin(w * 2.2 + i) * 6, Math.min(W, H) * .02, w, i); c.restore(); } }
  petalRain(g, w, 26, seg(t, .6, 2)); if (t > 6) sparkles(g, t, 12, 0, H * .42, W, H * .5, seg(t, 6, 8) * .8);
  if (t < 1.1) { c.fillStyle = THEMES[g.th].paper[0]; c.globalAlpha = 1 - eo(seg(t, 0, 1.1)); c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}

/* تفتّح الزهرة ثم ظهور الشهادة. u: الزمن منذ اللمس، k: شدة الظهور (للإغلاق) */
const FOCUS = 10.6;
function blurred(g, draw) {
  const d = 7, w = Math.ceil(g.W / d), h = Math.ceil(g.H / d);
  const a = cached('blurA', 1, 1, () => { }), b = cached('blurB', 1, 1, () => { });
  if (a.width !== w || a.height !== h) { a.width = w; a.height = h; } const q = a.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.clearRect(0, 0, w, h);
  q.drawImage(g.c.canvas, 0, 0, w, h);
  const w2 = Math.ceil(w / 2.5), h2 = Math.ceil(h / 2.5); if (b.width !== w2 || b.height !== h2) { b.width = w2; b.height = h2; } const p = b.getContext('2d'); p.imageSmoothingQuality = 'high'; p.drawImage(a, 0, 0, w2, h2);
  q.imageSmoothingQuality = 'high'; q.drawImage(b, 0, 0, w, h); return a;
}
function focus(g, t, u, k, item) {
  const { c, W, H } = g, T = THEMES[g.th], m = Math.min(W, H), dim = eo(seg(u, 0, .9)) * k;
  if (dim > 0) { const bl = blurred(g); c.save(); c.imageSmoothingQuality = 'high'; c.globalAlpha = dim; c.drawImage(bl, 0, 0, W, H); c.globalAlpha = dim * .34; c.fillStyle = T.petals[0][1]; c.fillRect(0, 0, W, H); c.globalAlpha = dim * .2; c.fillStyle = `rgb(${T.dim})`; c.fillRect(0, 0, W, H); c.restore(); }
  c.save(); c.globalAlpha = k;
  const pt = g.pad?.top || 0, pb = g.pad?.bottom || 0, cx = W / 2, area = { x: W * .02, y: pt + H * .02, w: W * .96, h: H - pt - pb - H * .04 }, cs = Cert.size(item.data), sc = Math.min(area.w / cs.w, area.h / cs.h), cw = cs.w * sc, ch = cs.h * sc, x0 = cx - cw / 2, y0 = area.y + (area.h - ch) / 2;
  const R = m * .3, cy = area.y + area.h * .45, go = seg(u, 3, 4.3), e = eio(go);
  /* أشعة الاحتفال */
  const ray = seg(u, 3.4, 5) * .55; if (ray > 0) { c.save(); c.translate(cx, H / 2); c.rotate(u * .05); const RR = Math.hypot(W, H) * .55, q = c.createRadialGradient(0, 0, 0, 0, 0, RR); q.addColorStop(0, `rgba(255,250,228,${ray})`); q.addColorStop(1, 'rgba(255,250,228,0)'); c.fillStyle = q; c.beginPath(); for (let i = 0; i < 14; i++) { const a = i * TAU / 14; c.moveTo(0, 0); c.arc(0, 0, RR, a, a + .17); } c.fill(); c.restore(); }
  if (u > 4.3) petalRain(g, t, 34, seg(u, 4.3, 5.7), 1.5);
  /* هالة الزهرة */
  const ha = eo(seg(u, .2, 1.1)) * (1 - seg(u, 3.2, 4)); if (ha > 0) { const r = R * (.7 + .3 * back(seg(u, .2, 1.3))), q = c.createRadialGradient(cx, cy, 0, cx, cy, r); q.addColorStop(0, 'rgba(255,255,255,.85)'); q.addColorStop(.6, `rgba(${T.sun},.42)`); q.addColorStop(.97, 'rgba(255,255,255,.26)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.save(); c.globalAlpha *= ha; c.fillStyle = q; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill(); c.restore(); }
  const emb = Cert.emblem(item.data, x0, y0, sc), hr = R * .5, hy = cy + R * .02, stem = R * .72, grow = eo(seg(u, .3, 1.1)), sf = 1 - seg(u, 2.9, 3.4);
  if (go > 0) { const s = lerp(.72, 1, eo(go)); c.save(); c.globalAlpha *= seg(go, 0, .55); c.translate(cx, y0 + ch / 2 + (1 - eo(go)) * H * .06); c.scale(s, s); c.translate(-cx, -(y0 + ch / 2)); c.fillStyle = `rgba(${T.dim},.2)`; rrect(c, x0 + 4, y0 + ch * .012, cw, ch, 26 * sc); c.fill(); Cert.draw(c, x0, y0, sc, g.S, item.data, u - 3.9, true); c.restore(); }
  if (grow > 0 && sf > 0) {
    c.save(); c.globalAlpha *= sf; c.strokeStyle = T.leaf[1]; c.lineWidth = R * .04; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx + R * .02, hy + stem * grow); c.quadraticCurveTo(cx - R * .02, hy + stem * .5, cx, hy); c.stroke();
    const l = back(seg(u, .8, 1.6)); leaf(g, c, cx - R * .16 * l, hy + stem * .66, R * .19 * l, -.95); leaf(g, c, cx + R * .17 * l, hy + stem * .46, R * .19 * l, .95); c.restore();
  }
  const keep = !item.data.logo; if (grow > 0 && (go < 1 || keep)) {
    const x = lerp(cx, emb.x, e), y = lerp(hy, emb.y, e) - Math.sin(e * Math.PI) * R * .12, r = lerp(hr * grow, emb.r, e), a = keep ? 1 : 1 - seg(go, .5, 1);
    if (go < 1 || u < 4.4) { c.save(); c.globalAlpha *= a; c.translate(x, y); lotus(c, r, eo(seg(u, .8, 2.6)), T.petals[item.kind % 4], T.leaf); c.restore(); }
  }
  /* بطاقة الاسم */
  const pa = back(seg(u, 1.2, 1.8)) * (1 - seg(u, 2.9, 3.3)); if (pa > 0) { c.save(); c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; let fs = R * .2; c.font = `700 ${fs}px Amiri`; const w0 = c.measureText(item.data.name).width; fs *= Math.min(1, W * .78 / w0); c.font = `700 ${fs}px Amiri`; const w = Math.min(w0, W * .78) + fs * 2; c.translate(cx, cy + R * 1.02); c.scale(pa, pa); c.fillStyle = `rgba(${T.dim},.25)`; rrect(c, -w / 2, -fs * .95 + 4, w, fs * 2, fs); c.fill(); c.fillStyle = '#fffdfa'; rrect(c, -w / 2, -fs * .95, w, fs * 2, fs); c.fill(); c.fillStyle = T.ink; c.fillText(item.data.name, 0, fs * .06); c.restore(); }
  /* بتلات وبريق حول الزهرة ثم انفجار احتفالي عند ظهور الشهادة */
  const near = seg(u, .9, 1.6) * (1 - seg(u, 3, 3.6)); if (near > 0) { sparkles(g, t * 1.3, 14, cx - R * .85, cy - R * .85, R * 1.7, R * 1.6, near, .9); for (let i = 0; i < 16; i++) { const a = i * 2.4 + u * .35, d = R * (.5 + rnd(i) * .45) * eo(seg(u, .9, 2.4)); loosePetal(g, c, cx + Math.cos(a) * d, cy + Math.sin(a) * d * .9, R * .045, a * 2, i, near * .9); } }
  const b = u - 3.7; if (b > 0) {
    const fall = seg(b, 0, .4);
    for (let i = 0; i < 64; i++) { const a = -Math.PI / 2 + (rnd(i) - .5) * 3.6, v = m * (.5 + rnd(i + 9) * .75), dr = (1 - Math.exp(-b * 1.6)) / 1.6, x = cx + Math.cos(a) * v * dr * 1.25 + Math.sin(b * 1.5 + i) * m * .02, y = y0 + ch * .3 + Math.sin(a) * v * dr + m * .085 * b * b * (.6 + rnd(i + 3) * .5), al = fall * (1 - seg(b, 3.6, 6)); if (al > 0 && y < H + 20) loosePetal(g, c, x, y, m * (.009 + rnd(i + 5) * .01), b * (1 + rnd(i) * 2) + i, i, al); }
    const sa = seg(b, .2, 1.2) * .95; sparkles(g, t, 11, 0, H * .04, Math.max(x0, W * .06), H * .9, sa, 1.5); sparkles(g, t + 40, 11, Math.min(x0 + cw, W * .94), H * .04, Math.max(x0, W * .06), H * .9, sa, 1.5); sparkles(g, t + 80, 9, x0, y0 - ch * .02, cw, ch * .1, sa, 1.1);
    const side = x0; if (side > m * .16) [item.icon, ...ICONS.filter(k => k !== item.icon)].slice(0, 4).forEach((n, i) => { const s = i % 2 ? 1 : -1, ka = seg(b, .5 + i * .25, 1.5 + i * .25); bubble(g, n, cx + s * (cw / 2 + side * .5), H * (i < 2 ? .34 : .63) + Math.sin(t + i * 2) * H * .012, Math.min(side * .24, m * .062) * back(ka), ka); });
  }
  c.restore();
}

/* الفيلم الكامل: المقدمة ثم شهادة كل طالبة */
const filmLength = n => INTRO + n * FOCUS + .6;
function film(g, T, F) {
  const i = clamp(Math.floor((T - INTRO) / FOCUS), 0, F.idx.length - 1), u = T - INTRO - i * FOCUS, per = perPage(g);
  const all = F.items, cur = F.idx[i], base = Math.floor(cur / per) * per, page = all.slice(base, base + per), done = new Set(F.idx.slice(0, i));
  world(g, T, { names: page.map(x => x.data.name), base, visited: j => done.has(base + j) ? 1 : (base + j === cur && u > .4 ? 1 : 0), title: F.title, school: F.school, icon: F.icon });
  if (u > 0) { const last = i === F.idx.length - 1, k = last ? 1 : 1 - seg(u, FOCUS - .6, FOCUS); focus(g, T, u, k, { ...all[cur], icon: F.icon }); if (last) { const o = seg(u, FOCUS - .1, FOCUS + .6); if (o > 0) { g.c.globalAlpha = o; g.c.fillStyle = THEMES[g.th].paper[0]; g.c.fillRect(0, 0, g.W, g.H); g.c.globalAlpha = 1; } } }
}
