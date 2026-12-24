/* الحفظ: نسخة فورية في المتصفح، ونسخة خاصة بحساب المعلمة تظهر على كل أجهزتها. كل مجموعة تكريم سجلّ مستقل. */
const Store = (() => {
  const KEY = 'takreem.v1'; let items = {}, col = null, dirty = new Set(), timer, busy = false, onState = () => { }, onRemote = () => { };
  try { items = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
  let localOk = true; const local = () => { try { localStorage.setItem(KEY, JSON.stringify(items)); localOk = true; } catch { localOk = false; } };
  const state = () => onState(col ? (dirty.size ? 'جارٍ الحفظ…' : 'محفوظ في حسابك') : localOk ? 'محفوظ على هذا الجهاز' : 'تعذّر الحفظ');
  async function flush() {
    if (!col || busy) return; busy = true;
    try { for (const id of [...dirty]) { dirty.delete(id); try { await col.doc(id).set(JSON.parse(JSON.stringify(items[id]))); } catch (e) { dirty.add(id); throw e; } } }
    catch { onState('محفوظ على هذا الجهاز؛ تعذّر الوصول إلى حسابك'); busy = false; return; }
    busy = false; dirty.size ? flush() : state();
  }
  function put(it) { it.updated = Date.now(); items[it.id] = it; dirty.add(it.id); clearTimeout(timer); timer = setTimeout(() => { local(); state(); flush(); }, 350); }
  async function pull() {
    if (!col) return; try {
      const snap = await col.get(); let ch = false; const seen = new Set();
      for (const d of snap.docs) { const v = JSON.parse(JSON.stringify(d.data())); seen.add(d.id); if (!items[d.id] || (v.updated || 0) > (items[d.id].updated || 0)) { items[d.id] = v; ch = true; } else if (v.updated < items[d.id].updated) dirty.add(d.id); }
      if (!snap.metadata?.fromCache) for (const id in items) if (!seen.has(id)) dirty.add(id);
      if (ch) { local(); onRemote(); } state(); flush();
    } catch { onState('محفوظ على هذا الجهاز؛ تعذّر الوصول إلى حسابك'); }
  }
  async function connect() { if (!window.claude?.use) return; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); const id = await user?.id(); if (!db || !id) return; col = db.collection('data/users/' + id); await pull(); document.addEventListener('visibilitychange', () => document.hidden || pull()); }
  addEventListener('pagehide', local);
  return { put, connect, now: local, state, get: id => items[id], all: kind => Object.values(items).filter(x => x.kind === kind && !x.deleted).sort((a, b) => (b.created || 0) - (a.created || 0)), remove(id) { items[id].deleted = true; put(items[id]); }, restore(id) { delete items[id].deleted; put(items[id]); }, set onState(f) { onState = f; }, set onRemote(f) { onRemote = f; } };
})();
