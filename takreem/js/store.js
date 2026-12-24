/* الحفظ السحابي: مشاريع المعلمة وقوالبها وبياناتها في Supabase. لا يُحفظ أي عمل في المتصفح، والعزل تفرضه قاعدة البيانات (supabase/schema.sql).
   rev رقم نسخة يضبطه الخادم؛ إن عُدّل المشروع من جهاز آخر في الوقت نفسه يُحفظ هذا التعديل نسخةً مستقلة بدل أن يمحو أحدهما الآخر. */
const Store = (() => {
  let sb, uid = null, items = {}, revs = {}, dirty = new Set(), gone = new Set(), timer, running = null, wait = 0, failed = false, session = 0, logoPath = new Map(), logoData = new Map();
  const on = { state() { }, remote() { }, conflict() { }, idle: () => true };
  const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v, same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
  const pending = () => dirty.size + gone.size > 0 || !!running;
  const state = () => on.state(!uid ? '' : failed ? 'لم يُحفظ بعد، جارٍ إعادة المحاولة…' : pending() ? 'جارٍ الحفظ…' : 'محفوظ في حسابكِ');
  const must = ({ data, error }) => { if (error) throw error; return data; };
  const T = () => sb.from('projects');

  /* الشعار ملف في حاوية خاصة، ومساره وحده في السجل */
  async function putLogo(url) {
    if (logoPath.has(url)) return logoPath.get(url);
    const bin = Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0)), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bin))].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join(''), path = `${uid}/${h}.png`;
    const { error } = await sb.storage.from('logos').upload(path, new Blob([bin], { type: 'image/png' }), { contentType: 'image/png' });
    if (error && !/exist|duplicate/i.test(error.message)) throw error; logoPath.set(url, path); logoData.set(path, url); return path;
  }
  async function getLogos(list) {
    await Promise.all([...new Set(list.map(x => x.logoPath).filter(p => p && !logoData.has(p)))].map(async p => {
      const { data } = await sb.storage.from('logos').download(p); if (!data) return;
      const url = await new Promise((r, j) => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = j; f.readAsDataURL(data); }); logoData.set(p, url); logoPath.set(url, p);
    }));
    for (const x of list) if (x.logoPath) x.logo = logoData.get(x.logoPath) || '';
  }
  /* logoPath يبقى إن تعذّر تنزيل الشعار، ويُمسح إن أزالته المعلمة */
  async function pack(it) { const { id, kind, title, logo, ...r } = it; r.logoPath = logo ? await putLogo(logo) : r.logoPath && !logoData.has(r.logoPath) ? r.logoPath : ''; return r; }
  const unpack = r => ({ ...r.data, id: r.id, kind: r.kind, title: r.title, logo: '', created: r.data.created || Date.parse(r.created_at) });
  const prof = r => ({ ...r.prefs, id: 'profile', kind: 'profile', teacher: r.name, school: r.school, logo: '' });

  async function saveOne(id) {
    const it = JSON.parse(JSON.stringify(items[id])), data = await pack(it);
    if (id === 'profile') { const { teacher, school, updated, ...prefs } = data; must(await sb.from('profiles').upsert({ user_id: uid, name: (teacher || '').slice(0, 120), school: (school || '').slice(0, 200), prefs })); return; }
    const row = { user_id: uid, kind: it.kind, title: (it.title || '').slice(0, 200), data };
    if (revs[id]) { const r = must(await T().update(row).eq('id', id).eq('rev', revs[id]).select('rev')); if (r.length) { revs[id] = r[0].rev; return; } }
    const [now] = must(await T().select('*').eq('id', id));
    if (!now) { revs[id] = must(await T().insert({ id, ...row }).select('rev'))[0].rev; return; }
    if (same(now.data, data) && now.title === row.title) { revs[id] = now.rev; return; }
    /* تعارض بين جهازين */
    const mine = items[id], copy = crypto.randomUUID(); if (!mine) return; const other = unpack(now); await getLogos([other]);
    mine.id = copy; mine.title = ((mine.title || on.name?.(mine) || '') + ' (نسخة ثانية)').slice(0, 200); items[copy] = mine; items[id] = other; revs[id] = now.rev; dirty.delete(id); dirty.add(copy); on.conflict(id, copy);
  }
  async function run() {
    const ses = session;
    while (ses === session && (dirty.size || gone.size)) {
      const del = gone.values().next().value;
      if (del) { if (revs[del]) must(await T().delete().eq('id', del).select('id')); if (ses !== session) return; delete revs[del]; gone.delete(del); continue; }
      const id = dirty.values().next().value; dirty.delete(id); if (!items[id]) continue;
      try { await saveOne(id); } catch (e) { if (ses === session && items[id]) dirty.add(id); throw e; }
    }
  }
  function flush() {
    clearTimeout(timer); if (running) return running; if (!uid || !(dirty.size || gone.size)) return Promise.resolve(true); const ses = session;
    running = run().then(() => { failed = false; wait = 0; return true; }, e => { console.error('save', e?.code || '', e?.message); if (ses === session) { failed = true; wait = Math.min(30000, (wait || 1500) * 2); timer = setTimeout(flush, wait); } return false; }).finally(() => { running = null; state(); });
    state(); return running;
  }
  const soon = () => { state(); if (!failed) { clearTimeout(timer); timer = setTimeout(flush, 700); } };
  function put(it) { if (!uid) return; it.updated = Date.now(); items[it.id] = it; gone.delete(it.id); dirty.add(it.id); soon(); }

  /* جلب ما تغيّر من جهاز آخر */
  async function pull() {
    if (!uid || pending() || !on.idle()) return; const ses = session;
    try {
      const L = must(await T().select('id,rev')), seen = new Set(L.map(x => x.id)), ids = L.filter(x => revs[x.id] !== x.rev).map(x => x.id), rows = [];
      for (let i = 0; i < ids.length; i += 50) rows.push(...must(await T().select('*').in('id', ids.slice(i, i + 50))));
      const got = rows.map(unpack); await getLogos(got); if (ses !== session || pending() || !on.idle()) return; let ch = false;
      got.forEach((x, i) => { items[x.id] = x; revs[x.id] = rows[i].rev; ch = true; });
      for (const id in revs) if (!seen.has(id)) { delete revs[id]; delete items[id]; ch = true; }
      if (ch) on.remote();
    } catch { }
  }
  async function open(id) {
    if (uid === id && pending()) { failed = false; return flush(); }
    close(); uid = id; const ses = session, rows = [];
    try {
      const p = must(await sb.from('profiles').select('*')); for (let from = 0; ; from += 200) { const r = must(await T().select('*').order('id').range(from, from + 199)); rows.push(...r); if (r.length < 200) break; }
      const got = rows.map(unpack), me = p[0] ? prof(p[0]) : { id: 'profile', kind: 'profile', teacher: '', school: '' }; await getLogos([...got, me]); if (ses !== session) return;
      items = { profile: me }; got.forEach((x, i) => { items[x.id] = x; revs[x.id] = rows[i].rev; }); state();
    } catch (e) { if (ses === session) close(); throw e; }
  }
  function close() { clearTimeout(timer); uid = null; items = {}; revs = {}; dirty.clear(); gone.clear(); logoPath.clear(); logoData.clear(); failed = false; wait = 0; session++; state(); }
  document.addEventListener('visibilitychange', () => document.hidden ? flush() : pull()); addEventListener('online', () => { failed = false; flush().then(pull); }); setInterval(() => document.hidden || pull(), 20000);
  addEventListener('beforeunload', e => { if (uid && pending()) { flush(); e.preventDefault(); } });
  return {
    init(c) { sb = c; }, on, put, open, close, flush, pull, pending, get session() { return session; }, get ready() { return !!uid; }, get uid() { return uid; },
    get: id => items[id], all: kind => Object.values(items).filter(x => x.kind === kind).sort((a, b) => (b.created || 0) - (a.created || 0)),
    remove(id) { const it = items[id]; delete items[id]; dirty.delete(id); gone.add(id); soon(); return it; }, restore: put
  };
})();
