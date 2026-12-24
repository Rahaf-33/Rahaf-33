/* يتحقق من العزل بمهاجمة واجهات Supabase مباشرة بحسابين، دون المرور بالصفحة.
   محلياً: ينشئ الحسابين بنفسه. على مشروع حقيقي: SUPABASE_URL وSUPABASE_PUBLISHABLE_KEY وA_EMAIL وA_PASS وB_EMAIL وB_PASS لحسابين مؤكدين. */
const fs = require('fs'), path = require('path'), env = process.env, local = !env.A_EMAIL;
if (local) { env.SUPABASE_URL ??= 'http://localhost:8130'; env.SUPABASE_PUBLISHABLE_KEY ??= fs.readFileSync(path.join(__dirname, '.local.env'), 'utf8').match(/KEY=(.*)/)[1]; }
const URL_ = env.SUPABASE_URL.replace(/\/+$/, ''), KEY = env.SUPABASE_PUBLISHABLE_KEY; let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x); };
const call = async (tok, method, p, body, h = {}) => { const r = await fetch(URL_ + p, { method, headers: { apikey: KEY, ...(tok ? { Authorization: 'Bearer ' + tok } : {}), 'Content-Type': 'application/json', Prefer: 'return=representation', ...h }, body: body instanceof Buffer ? body : body && JSON.stringify(body) }), t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j }; };
const user = async k => {
  let email = env[k + '_EMAIL'], password = env[k + '_PASS'];
  if (local) { email = `${k.toLowerCase()}${Date.now()}@example.com`; password = 'Test-pass-' + Date.now(); await call(null, 'POST', '/auth/v1/signup', { email, password, data: { name: 'معلمة ' + k } }); const m = (await (await fetch(URL_ + '/__mail')).json()).findLast(x => x.includes(email)); await fetch(m.match(/http:\/\/localhost:8130\/auth\/v1\/verify[^"\s>)]+/)[0], { redirect: 'manual' }); }
  const r = await call(null, 'POST', '/auth/v1/token?grant_type=password', { email, password }); if (!r.j.access_token) throw new Error('login ' + k + ' ' + JSON.stringify(r.j)); return { t: r.j.access_token, id: r.j.user.id };
};
const none = r => r.s >= 400 || (Array.isArray(r.j) && r.j.length === 0), P = '/rest/v1/projects', PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
(async () => {
  const A = await user('A'), B = await user('B'), mk = await call(A.t, 'POST', P, { kind: 'batch', title: 'سري', data: { students: [{ name: 'طالبة أ' }] } }), id = mk.j[0]?.id, one = P + '?id=eq.' + id;
  ok('A تنشئ مشروعها', mk.s === 201 && mk.j[0].user_id === A.id, JSON.stringify(mk));
  ok('B لا تقرأ مشاريع A في القائمة', !(await call(B.t, 'GET', P)).j.some(x => x.user_id !== B.id));
  ok('B لا تقرأ مشروع A برقمه', none(await call(B.t, 'GET', one)));
  ok('B لا تعدّل مشروع A', none(await call(B.t, 'PATCH', one, { title: 'مخترق' })));
  ok('B لا تحذف مشروع A', none(await call(B.t, 'DELETE', one)));
  ok('B لا تنشئ سجلاً باسم A', (await call(B.t, 'POST', P, { kind: 'batch', data: {}, user_id: A.id })).s >= 400);
  ok('B لا تستبدل مشروع A بالرقم نفسه', (await call(B.t, 'POST', P, { id, kind: 'batch', data: {} }, { Prefer: 'resolution=merge-duplicates,return=representation' })).s >= 400);
  const own = (await call(B.t, 'POST', P, { kind: 'batch', data: {} })).j[0]; const give = await call(B.t, 'PATCH', P + '?id=eq.' + own.id, { user_id: A.id });
  ok('لا يمكن نقل سجل إلى حساب آخر', give.s >= 400 || give.j[0]?.user_id === B.id, JSON.stringify(give)); await call(B.t, 'DELETE', P + '?id=eq.' + own.id);
  ok('B لا تقرأ بيانات حساب A', none(await call(B.t, 'GET', '/rest/v1/profiles?user_id=eq.' + A.id)));
  ok('B لا تعدّل بيانات حساب A', none(await call(B.t, 'PATCH', '/rest/v1/profiles?user_id=eq.' + A.id, { name: 'x' })));
  ok('الزائرة بلا دخول لا تقرأ المشاريع', none(await call(KEY.startsWith('sb_') ? null : KEY, 'GET', P)) && none(await call(null, 'GET', '/rest/v1/profiles')));
  ok('الزائرة لا تنشئ مشروعاً', (await call(null, 'POST', P, { kind: 'batch', data: {} })).s >= 400);
  ok('رمز دخول مزوّر مرفوض', (await call(A.t.slice(0, -6) + 'AAAAAA', 'GET', P)).s === 401);
  const f = `/storage/v1/object/logos/${A.id}/t.png`, img = { 'Content-Type': 'image/png' };
  const upA = await call(A.t, 'POST', f, PNG, img); ok('A ترفع شعارها', upA.s === 200, JSON.stringify(upA));
  ok('A تقرأ شعارها', (await call(A.t, 'GET', f.replace('object/', 'object/authenticated/'))).s === 200);
  ok('B لا تقرأ شعار A', (await call(B.t, 'GET', f.replace('object/', 'object/authenticated/'))).s >= 400);
  ok('الشعار ليس علنياً', (await fetch(URL_ + f.replace('object/', 'object/public/'))).status >= 400);
  ok('B لا ترى ملفات A', none(await call(B.t, 'POST', '/storage/v1/object/list/logos', { prefix: A.id + '/' })));
  ok('B لا ترفع في مجلد A', (await call(B.t, 'POST', f.replace('t.png', 'x.png'), PNG, img)).s >= 400);
  await call(B.t, 'DELETE', f, undefined); ok('B لا تحذف شعار A', (await call(A.t, 'GET', f.replace('object/', 'object/authenticated/'))).s === 200); await call(A.t, 'DELETE', f, undefined);
  ok('العدّاد غير قابل للقراءة أو التصفير', none(await call(A.t, 'GET', '/rest/v1/ai_usage')) && none(await call(A.t, 'DELETE', '/rest/v1/ai_usage?user_id=eq.' + A.id)));
  if (local) { let n = 0; while ((await call(A.t, 'POST', '/rest/v1/rpc/take_ai', { n: 10 })).j === true && n < 40) n++; ok('الحصة اليومية تتوقف عند 200', n === 20, n); ok('حصة A لا تؤثر على B', (await call(B.t, 'POST', '/rest/v1/rpc/take_ai', { n: 1 })).j === true); }
  ok('حصة سالبة مرفوضة', (await call(B.t, 'POST', '/rest/v1/rpc/take_ai', { n: -5 })).s >= 400); ok('الزائرة لا تستخدم الحصة', (await call(null, 'POST', '/rest/v1/rpc/take_ai', { n: 1 })).s >= 400);
  const end = (await call(A.t, 'GET', one)).j[0]; ok('مشروع A كما تركته بعد كل المحاولات', end?.title === 'سري' && end.rev === 1 && end.data.students[0].name === 'طالبة أ'); await call(A.t, 'DELETE', one);
  console.log(bad ? 'FAILED ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
