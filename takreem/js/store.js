/* الحفظ: لكل معلمة مساحة مستقلة. من لها حساب تُحفظ مساحتها فيه، ومن بلا حساب تُحفظ على جهازها باسمها.
   الاسم يفصل العمل بين المعلمات على الجهاز المشترك، وليس كلمة مرور. */
const Store = (() => {
  const OLD = 'takreem.v1', WHO = 'takreem.who';
  let key = null, who = '', items = {}, col = null, dirty = new Set(), timer, busy = false, localOk = true, session = 0, onState = () => { }, onRemote = () => { };
  const norm = s => String(s || '').normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim().toLowerCase();
  const nameKey = n => OLD + '.t.' + norm(n), read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
  const write = (k, v) => { try { Object.keys(v).length ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); return true; } catch { return false; } };
  const remember = n => { try { n ? sessionStorage.setItem(WHO, n) : sessionStorage.removeItem(WHO); } catch { } };
  const local = () => { if (key) localOk = write(key, items); };
  const state = () => onState(!key ? '' : col ? (dirty.size ? 'جارٍ الحفظ…' : 'محفوظ في حسابك') : localOk ? 'محفوظ على هذا الجهاز' : 'تعذّر الحفظ على هذا الجهاز');
  const OFF = () => onState(localOk ? 'محفوظ على هذا الجهاز؛ تعذّر الوصول إلى حسابك' : 'تعذّر الحفظ');
  async function flush() {
    if (!col || busy) return; busy = true;
    try { for (const id of [...dirty]) { dirty.delete(id); try { await col.doc(id).set(JSON.parse(JSON.stringify(items[id]))); } catch (e) { dirty.add(id); throw e; } } }
    catch { OFF(); busy = false; return; }
    busy = false; dirty.size ? flush() : state();
  }
  function put(it) { if (!key) return; it.updated = Date.now(); items[it.id] = it; if (col) dirty.add(it.id); clearTimeout(timer); timer = setTimeout(() => { local(); state(); flush(); }, 350); }
  async function pull() {
    if (!col) return; try {
      const snap = await col.get(); let ch = false; const seen = new Set();
      for (const d of snap.docs) { const v = JSON.parse(JSON.stringify(d.data())); seen.add(d.id); if (!items[d.id] || (v.updated || 0) > (items[d.id].updated || 0)) { items[d.id] = v; ch = true; } else if (v.updated < items[d.id].updated) dirty.add(d.id); }
      if (!snap.metadata?.fromCache) for (const id in items) if (!seen.has(id)) dirty.add(id);
      if (ch) { local(); onRemote(); } state(); flush();
    } catch { OFF(); }
  }
  function use(k) { clearTimeout(timer); key = k; items = read(k); dirty.clear(); session++; }
  /* عمل محفوظ على الجهاز خارج مساحة المعلمة الحالية: النسخة القديمة المشتركة، ومساحة الاسم نفسه قبل الدخول بالحساب */
  const sources = () => [OLD, col && items.profile?.teacher ? nameKey(items.profile.teacher) : null].filter(k => k && k !== key);
  const loose = () => sources().flatMap(k => Object.values(read(k)).filter(x => x.id !== 'profile' && !x.deleted && !items[x.id]).map(x => [k, x]));
  function take(test = () => true) {
    const L = loose().filter(([, x]) => test(x)); for (const [, x] of L) { items[x.id] = x; if (col) dirty.add(x.id); }
    local(); if (localOk) for (const [k, x] of L) { const o = read(k); delete o[x.id]; write(k, o); } state(); flush(); return L.length;
  }
  function open(name) {
    use(nameKey(name)); who = name.trim(); remember(who); take(x => norm(x.teacher) === norm(who)); local(); state();
  }
  async function connect() {
    if (!window.claude?.use) return false; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); const id = await user?.id(); if (!id) return false;
    return () => { use(OLD + '.u.' + id); who = ''; col = db ? db.collection('data/users/' + id) : null; document.addEventListener('visibilitychange', () => document.hidden || pull()); return pull(); };
  }
  addEventListener('pagehide', local);
  return {
    put, connect, open, take, state, now: local, loose: () => loose().length, get session() { return session; }, get ready() { return !!key; }, get who() { return who; },
    last: () => { try { return sessionStorage.getItem(WHO) || ''; } catch { return ''; } },
    exit() { clearTimeout(timer); local(); key = null; who = ''; items = {}; session++; remember(''); state(); },
    /* تغيير اسم المعلمة ينقل مساحتها معه؛ يُرفض إن كان للاسم الجديد عمل محفوظ */
    rename(n) { if (!who) return true; const k = nameKey(n); if (k !== key) { if (Object.keys(read(k)).length) return false; const old = key; key = k; local(); if (localOk) write(old, {}); } who = n; remember(n); return true; },
    get: id => items[id], all: kind => Object.values(items).filter(x => x.kind === kind && !x.deleted).sort((a, b) => (b.created || 0) - (a.created || 0)),
    remove(id) { items[id].deleted = true; put(items[id]); }, restore(id) { if (!items[id]) return; delete items[id].deleted; put(items[id]); }, set onState(f) { onState = f; }, set onRemote(f) { onRemote = f; }
  };
})();
