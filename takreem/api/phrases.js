/* عبارات التكريم بالذكاء الاصطناعي. مفتاح Claude يبقى في الخادم، ولا تعمل إلا لمستخدمة مسجّلة الدخول وضمن حصتها اليومية.
   نص الطلب يُبنى هنا من حقول محددة، فلا يمكن استخدام الدالة لغير العبارات، ولا تُرسل إليها أسماء الطالبات. */
const { TYPES, aiPrompt } = require('../js/phrases.js');
const SCHEMA = { type: 'object', additionalProperties: false, required: ['phrases'], properties: { phrases: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['i', 'text'], properties: { i: { type: 'integer' }, text: { type: 'string' } } } } } };
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
module.exports = async (req, res) => {
  const send = (code, body) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); };
  if (req.method !== 'POST') return send(405, { code: 'method' });
  const auth = req.headers.authorization || ''; if (!/^Bearer \S+$/.test(auth)) return send(401, { code: 'session_expired' });
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, ANTHROPIC_API_KEY } = process.env; if (!ANTHROPIC_API_KEY || !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return send(503, { code: 'not_configured' });
  const q = req.body && typeof req.body === 'object' ? req.body : {}, list = Array.isArray(q.list) ? q.list : [];
  if (!Object.hasOwn(TYPES, q.type) || !list.length || list.length > 10) return send(400, { code: 'bad_request' });
  const b = { type: q.type, custom: str(q.custom, 120), occasion: str(q.occasion, 200), reason: str(q.reason, 600), stage: str(q.stage, 60), cls: str(q.cls, 60), extra: str(q.extra, 600), tone: str(q.tone, 10), len: str(q.len, 2) };
  const avoid = (Array.isArray(q.avoid) ? q.avoid : []).slice(-12).map(x => str(x, 700)).filter(Boolean);
  try {
    /* قاعدة البيانات تتحقق من الجلسة وتخصم من الحصة */
    const r = await fetch(SUPABASE_URL.trim().replace(/\/+$/, '') + '/rest/v1/rpc/take_ai', { method: 'POST', headers: { apikey: SUPABASE_PUBLISHABLE_KEY.trim(), Authorization: auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ n: list.length }) });
    if (r.status === 401 || r.status === 403) return send(401, { code: 'session_expired' });
    if (!r.ok) throw new Error('quota ' + r.status);
    if (await r.json() !== true) return send(429, { code: 'daily_limit' });
    const Anthropic = require('@anthropic-ai/sdk').default, client = new Anthropic({ timeout: 50000, maxRetries: 0 });
    const m = await client.beta.messages.create({
      model: 'claude-opus-5-6', max_tokens: 16000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{ role: 'user', content: aiPrompt(b, list.map(s => ({ ach: str(s?.ach, 300) })), avoid) }]
    });
    if (m.stop_reason !== 'end_turn') { console.error('phrases stop', m.stop_reason); return send(502, { code: 'no_answer' }); }
    return send(200, { phrases: JSON.parse(m.content.filter(c => c.type === 'text').map(c => c.text).join('')).phrases });
  } catch (e) {
    console.error('phrases', e?.status || '', e?.name, e?.status ? '' : e?.message);
    return send(e?.status === 429 || e?.status === 529 ? 429 : 502, { code: e?.status === 429 || e?.status === 529 ? 'rate_limited' : 'failed' });
  }
};
