/* يعطي الصفحة عنوان Supabase ومفتاحه العلني فقط. يرفض أي مفتاح سرّي وُضع هنا بالخطأ. */
const secret = k => { if (/^sb_secret_/.test(k)) return true; try { return JSON.parse(Buffer.from(k.split('.')[1], 'base64url')).role !== 'anon'; } catch { return !/^sb_publishable_/.test(k); } };
module.exports = (req, res) => {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, ''), key = (process.env.SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (key && secret(key)) console.error('SUPABASE_PUBLISHABLE_KEY ليس مفتاحاً علنياً، فلم يُرسل إلى الصفحة.');
  const ok = url && key && !secret(key);
  res.setHeader('Content-Type', 'text/javascript; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(`window.TAKREEM=${ok ? JSON.stringify({ url, key }).replace(/</g, '\\u003c') : 'null'};`);
};
