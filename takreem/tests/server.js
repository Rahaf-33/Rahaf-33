/* للاختبار المحلي فقط: يخدم الصفحة ودوال api كما تفعل Vercel، ويجمع خدمات tests/stack.sh خلف عنوان واحد كما تفعل Supabase،
   ويستقبل رسائل البريد (GET /__mail)، ويقلّد رد Claude ما لم يوجد مفتاح حقيقي في ANTHROPIC_API_KEY. */
const http = require('http'), fs = require('fs'), path = require('path'), net = require('net'), ROOT = path.join(__dirname, '..'), PORT = 8130;
for (const l of fs.readFileSync(path.join(__dirname, '.local.env'), 'utf8').split('\n')) { const i = l.indexOf('='); if (i > 0) process.env[l.slice(0, i)] ??= l.slice(i + 1); }
process.env.SUPABASE_URL ??= 'http://localhost:' + PORT;
const mock = !process.env.ANTHROPIC_API_KEY; if (mock) { process.env.ANTHROPIC_API_KEY = 'local-mock'; process.env.ANTHROPIC_BASE_URL = `http://localhost:${PORT}/__claude`; }
const mail = [], asked = [], MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const CSP = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'))).headers[0].headers;
const body = req => new Promise(r => { const c = []; req.on('data', x => c.push(x)); req.on('end', () => r(Buffer.concat(c))); });
const UP = { '/auth/v1': 59999, '/rest/v1': 53000, '/storage/v1': 55000 };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), up = Object.keys(UP).find(k => u.pathname.startsWith(k + '/'));
  if (up) {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': req.headers['access-control-request-headers'] || '*', 'access-control-allow-methods': '*' };
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
    const p = http.request({ host: '127.0.0.1', port: UP[up], method: req.method, path: req.url.slice(up.length), headers: { ...req.headers, 'x-forwarded-host': 'localhost:' + PORT } }, r => { res.writeHead(r.statusCode, { ...r.headers, ...cors }); r.pipe(res); });
    p.on('error', () => { res.writeHead(502); res.end(); }); return req.pipe(p);
  }
  if (u.pathname === '/__mail') return res.end(JSON.stringify(mail)); if (u.pathname === '/__asked') return res.end(JSON.stringify(asked));
  if (u.pathname === '/__claude/v1/messages') {
    const q = JSON.parse(await body(req)); asked.push(q); const n = (q.messages[0].content.match(/"i":\d+/g) || []).length; await new Promise(r => setTimeout(r, 200));
    res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: q.model, stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify({ phrases: Array.from({ length: n }, (_, i) => ({ i, text: `عبارة محلية ${Math.random().toString(36).slice(2, 6)} <b>تشيد</b> باجتهادكِ الجميل وسعيكِ الذي أثمر تفوقاً يليق بكِ، ونرجو لكِ دوام الرفعة والنجاح.` })) }) }] }));
  }
  if (/^\/api\/(config|phrases)$/.test(u.pathname)) { const t = (await body(req)).toString(); if (/json/.test(req.headers['content-type'] || '')) try { req.body = JSON.parse(t); } catch { } return require(path.join(ROOT, u.pathname + '.js'))(req, res); }
  const f = path.normalize(path.join(ROOT, u.pathname === '/' ? 'index.html' : u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  for (const h of CSP) if (h.key !== 'Strict-Transport-Security') res.setHeader(h.key, h.value); res.setHeader('content-type', (MIME[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8'); fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log('http://localhost:' + PORT, mock ? '(ردود Claude مقلّدة)' : '(Claude حقيقي)'));
net.createServer(s => { let d = '', data = false; s.write('220 x\r\n'); s.on('error', () => { }); s.on('data', c => { d += c; for (;;) { if (data) { const e = d.indexOf('\r\n.\r\n'); if (e < 0) return; mail.push(d.slice(0, e).replace(/=\r\n/g, '').replace(/=3D/g, '=').replace(/&amp;/g, '&')); d = d.slice(e + 5); data = false; s.write('250 ok\r\n'); continue; } const e = d.indexOf('\r\n'); if (e < 0) return; const l = d.slice(0, e); d = d.slice(e + 2); if (/^DATA/i.test(l)) { data = true; s.write('354 go\r\n'); } else if (/^QUIT/i.test(l)) { s.end('221 bye\r\n'); return; } else s.write('250 ok\r\n'); } }); }).listen(2525, '127.0.0.1');
