/* لوحة المعلمة: الرئيسية، المحرر بخطواته الأربع، والتصدير. */
{
const $ = i => document.getElementById(i), view = $('view'), esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
const uid = () => crypto.randomUUID(), sleep = ms => new Promise(r => setTimeout(r, ms));
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const STAGES = ['رياض الأطفال', 'المرحلة الابتدائية', 'المرحلة المتوسطة', 'المرحلة الثانوية', 'المرحلة الجامعية'], STEPS = ['البيانات', 'العبارات', 'الشكل والنصوص', 'الاعتماد والعرض'];
const TEXTS = { title: ['عنوان الشهادة', 'شهادة تكريم'], intro: ['السطر الذي يسبق الاسم', 'بكل الفخر والاعتزاز تُمنح هذه الشهادة للطالبة'], teacherLabel: ['لقب المعلمة', 'معلمتكِ'], dateLabel: ['عنوان التاريخ', 'تاريخ التكريم'], closing: ['الخاتمة', 'مع خالص التهاني وأطيب الأمنيات'], gate: ['اللوحة فوق البوابة', 'حديقة التكريم'], hint: ['إرشاد الحديقة', 'ابحثي عن اللافتة التي تحمل اسمكِ، والمسي زهرتكِ لتتفتح وتكشف شهادتكِ'], done: ['عبارة اكتمال الحديقة', 'أزهرت الحديقة بإنجازاتكن'] };
let S = { view: 'boot', id: null, step: 0, pv: 0, q: '' }, B = null, aiBusy = null;
const profile = () => Store.get('profile') || { id: 'profile', kind: 'profile' };

/* ---------- البيانات ---------- */
const student = (name = '') => ({ id: uid(), name, ach: '', phrase: '', src: '', ok: '', hist: [] });
const LOOK = ['theme', 'orient', 'nameFont', 'nameScale', 'sound', 'tone', 'len', 'logo', 'cal'], CONTENT = ['type', 'custom', 'occasion', 'reason', 'extra', 'showReason', 'showExtra', 'showGrade'], WHO = ['teacher', 'school', 'stage', 'cls'];
function blank(from = {}, keep = [...WHO, ...LOOK, ...CONTENT]) {
  const p = profile(), b = { theme: 'pink', orient: 'port', nameFont: 'amiri', nameScale: 1, sound: 'nature', tone: 'warm', len: 'm', logo: '', cal: 'both', type: '', custom: '', occasion: '', reason: '', extra: '', showReason: true, showExtra: true, showGrade: true, teacher: '', school: '', stage: '', cls: '' };
  for (const k of [...WHO, 'logo', 'theme', 'cal']) if (p[k] != null) b[k] = p[k]; for (const k of keep) if (from[k] != null && from[k] !== '') b[k] = from[k];
  return { ...b, id: uid(), kind: 'batch', created: Date.now(), date: today(), ok: '', students: [student()], texts: { ...Object.fromEntries(Object.entries(TEXTS).map(([k, v]) => [k, v[1]])), ...from.texts } };
}
const titleOf = b => b.title || [typeName(b) || 'تكريم بلا نوع بعد', b.occasion].filter(Boolean).join(' - ');
const typeName = b => b.type ? (b.type === 'other' ? b.custom || TYPES.other.t : TYPES[b.type].t) : '';
const named = b => b.students.filter(s => s.name.trim());
/* اعتماد العبارة مرتبط بنصها وبسبب التكريم، فأي تعديل لاحق يلغيه تلقائياً */
const phraseSig = (b, s) => hash([s.phrase.trim(), b.type, b.custom, b.occasion, b.reason, s.ach].join('|')), phraseOk = (b, s) => !!s.phrase.trim() && s.ok === phraseSig(b, s);
const dataSig = b => hash(JSON.stringify([...WHO, ...CONTENT, 'date', 'cal'].map(k => b[k])) + JSON.stringify(Object.keys(TEXTS).map(k => b.texts[k])) + named(b).map(s => s.name + s.phrase + s.ach).join('|'));
const missing = b => [[!b.teacher.trim(), 'اسم المعلمة', 0], [!b.school.trim(), 'اسم المدرسة', 0], [!named(b).length, 'اسم طالبة واحدة على الأقل', 0], [!b.type || (b.type === 'other' && !b.custom.trim()), 'نوع التكريم', 0], [!b.reason.trim() && !named(b).every(s => s.ach.trim()), 'سبب التكريم', 0], [!b.stage && !b.cls.trim(), 'المرحلة أو الصف', 0], [!b.date, 'تاريخ التكريم', 0]];
const complete = b => missing(b).every(m => !m[0]), phrasesOk = b => named(b).length > 0 && named(b).every(s => phraseOk(b, s)), approved = b => complete(b) && phrasesOk(b) && b.ok === dataSig(b);
const save = () => { if (B) Store.put(B); };

function dateText(b) {
  if (!b.date) return ['', '']; const [y, m, d] = b.date.split('-').map(Number), D = new Date(y, m - 1, d, 12), f = (ca, x) => new Intl.DateTimeFormat(`ar-SA-u-ca-${ca}-nu-arab`, { day: 'numeric', month: 'long', year: 'numeric' }).format(D).replace(/\s*(هـ|م|ميلادي)\s*$/, '') + ' ' + x;
  const G = f('gregory', 'م'), H = f('islamic-umalqura', 'هـ'); return b.cal === 'greg' ? [G, ''] : b.cal === 'hijri' ? [H, ''] : [H, G];
}
const imgs = new Map(); function logoImg(src) { if (!src) return null; let i = imgs.get(src); if (!i) { i = new Image(); i.onload = () => { Cert.epoch++; if (S.view === 'home') thumbs(); else preview(); }; i.src = src; imgs.set(src, i); } return i.complete && i.naturalWidth ? i : null; }
function certData(b, s, i) {
  const [d1, d2] = dateText(b), grade = b.showGrade ? [b.stage, b.cls].filter(Boolean).join(' - ') : '', why = b.showReason ? [b.occasion, s?.ach || b.reason].filter(x => x?.trim()).join(' - ') : '';
  return { th: b.theme, orient: b.orient, nameFont: b.nameFont, nameScale: +b.nameScale || 1, kind: Math.max(0, i), logo: logoImg(b.logo), name: s?.name.trim() || 'اسم الطالبة', ghost: !s?.name.trim(), school: b.school.trim(), type: typeName(b), grade, reason: why, phrase: s?.phrase.trim() || '', extra: b.showExtra ? b.extra.trim() : '', title: b.texts.title, intro: b.texts.intro, teacherLabel: b.texts.teacherLabel, teacher: b.teacher.trim(), dateLabel: b.texts.dateLabel, date: d2 ? d1 : d1, date2: d2, closing: b.texts.closing };
}
const filmOf = (b, idx) => { const L = named(b); return { th: b.theme, items: L.map((s, i) => ({ kind: i, data: certData(b, s, i) })), idx: idx ?? [...L.keys()], title: b.texts.gate, school: b.school.trim(), icon: TYPES[b.type]?.icon || 'star', sound: b.sound, hint: b.texts.hint, doneText: b.texts.done }; };

/* ---------- الرسائل ---------- */
let toastT; function toast(msg, act, fn) { const t = $('toast'); t.textContent = msg; if (act) { const x = document.createElement('button'); x.textContent = act; x.onclick = () => { t.classList.remove('on'); fn(); }; t.append(x); } t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), act ? 8000 : 4500); }
function dialog(html) { const d = $('dlg'); d.innerHTML = `<div>${html}</div>`; if (!d.open) d.showModal(); return d; }

/* ---------- الدخول ---------- */
function auth(k) {
  S = { ...S, view: 'auth', id: null, q: '' }; B = null; document.body.dataset.th = 'pink'; bar();
  view.innerHTML = `<section class="hero tall"><canvas id="hero" aria-hidden="true"></canvas>${Account.html(k)}</section>`; Account.after(); hero();
}
const plain = t => { S.view = 'boot'; view.innerHTML = `<p class="empty wrap" style="margin-top:40px">${t}</p>`; bar(); };
const bar = () => document.body.classList.toggle('out', !Store.ready || S.view === 'auth' || S.view === 'boot');
/* تُفتح مساحة العمل بعد التحقق من الجلسة وتحميل أعمال صاحبتها */
let opening = null;
async function enter(u) {
  if (Store.uid && Store.uid !== u.id) return location.reload(); if (Store.uid === u.id && S.view !== 'auth' && S.view !== 'boot' || opening === u.id) return;
  opening = u.id; plain('جارٍ فتح مساحتكِ…');
  try { await Store.open(u.id); if (opening !== u.id) return; go('home'); }
  catch (e) { console.error('open', e?.code || '', e?.message); if (opening === u.id) plain('تعذّر تحميل أعمالكِ. تأكدي من الإنترنت.<br><br><button class="btn" data-act="reload">إعادة المحاولة</button>'); } finally { opening = null; }
}
function leave() {
  opening = null; aiBusy?.ctl.abort(); aiBusy = null; $('toast').classList.remove('on'); if ($('dlg').open) $('dlg').close(); if (Stage.on) Stage.stop();
  const lost = Store.ready && Store.pending(); if (!lost) Store.close(); auth('in'); if (lost) $('u-msg').textContent = 'انتهت الجلسة قبل حفظ آخر تعديل. سجّلي الدخول بالحساب نفسه ليكتمل حفظه.'; scrollTo(0, 0);
}

/* ---------- الرئيسية ---------- */
let heroRaf;
function home() {
  const all = Store.all('batch'), tp = Store.all('template'), q = S.q.trim(), L = all.filter(b => !q || [b.title, b.school, b.teacher, typeName(b), b.reason, b.occasion, ...b.students.map(s => s.name)].join(' ').includes(q));
  document.body.dataset.th = profile().theme || 'pink';
  const me = esc(profile().teacher || ''), count = all.length === 1 ? 'لديكِ مشروع تكريم واحد.' : all.length === 2 ? 'لديكِ مشروعا تكريم.' : `لديكِ ${all.length} ${all.length <= 10 ? 'مشاريع' : 'مشروع'} تكريم.`; bar();
  view.innerHTML = `<section class="hero"><canvas id="hero" aria-hidden="true"></canvas><div><h1>${all.length ? 'أهلاً' : 'مرحباً'}${me ? ' ' + me : ''}</h1><p>${all.length ? count : 'هذه مساحتكِ الخاصة، لا يراها غيركِ. أضيفي أسماء طالباتكِ واعتمدي العبارات، ثم افتحي البوابة لتتفتح كل زهرة عن شهادة صاحبتها.'}</p><button class="btn big" data-act="new">${all.length ? 'تكريم جديد' : 'ابدئي أول شهادة'}</button></div></section>
  <div class="wrap"><div class="row"><h2>آخر الأعمال</h2>${all.length > 3 ? `<input id="q" class="search" type="search" placeholder="ابحثي باسم أو نوع" value="${esc(S.q)}" aria-label="بحث">` : ''}</div>
  ${all.length ? `<div class="cards">${L.map(b => `<article class="card"><button class="thumb" data-act="open" data-id="${b.id}" aria-label="فتح المجموعة" style="background:${THEMES[b.theme].tint}"><canvas data-thumb="${b.id}"></canvas></button><div class="in"><span class="chip ${approved(b) ? 'y' : ''}">${approved(b) ? 'معتمدة' : 'مسودة'}</span><h3>${esc(titleOf(b))}</h3><small>${named(b).length ? esc(named(b).slice(0, 2).map(s => s.name.trim()).join('، ') + (named(b).length > 2 ? ` و${named(b).length - 2} غيرهن` : '')) : 'لم تُضف أسماء'}</small><small>${esc(dateText(b)[0])}</small><div class="row">${approved(b) ? `<button class="btn sm" data-act="play" data-id="${b.id}">تشغيل المشهد</button>` : `<button class="btn sm" data-act="open" data-id="${b.id}">متابعة</button>`}<button class="btn ghost sm" data-act="more" data-id="${b.id}">خيارات</button></div></div></article>`).join('') || '<p class="empty">لا توجد نتائج مطابقة.</p>'}</div>` : `<p class="empty">ستظهر هنا كل مجموعة تكريم تنشئينها، ويمكنكِ العودة إليها لتعديلها أو إعادة عرضها متى شئتِ.</p>`}
  <h2 style="margin-top:36px">القوالب</h2>${tp.length ? `<div class="cards">${tp.map(b => `<article class="card"><div class="in"><h3>${esc(b.label)}</h3><small>${esc([typeName(b), 'الثيم ' + THEMES[b.theme].name].filter(Boolean).join('، '))}</small><small>${esc(b.reason)}</small><div class="row"><button class="btn sm" data-act="useT" data-id="${b.id}">استخدام القالب</button><button class="btn ghost sm" data-act="del" data-id="${b.id}">حذف</button></div></div></article>`).join('')}</div>` : '<p class="empty">احفظي أي مجموعة قالباً من «خيارات» لتبدئي بها تكريماً جديداً بأسماء جديدة، بالنصوص والشكل نفسيهما.</p>'}</div>`;
  thumbs();
  hero();
}
function thumbs() {
  for (const cv of view.querySelectorAll('[data-thumb]')) { const b = Store.get(cv.dataset.thumb), s = named(b)[0], d = certData(b, s, 0), z = Cert.size(d), k = 420 / z.w; cv.width = 420; cv.height = z.h * k; Cert.draw(cv.getContext('2d'), 0, 0, k, 1, d); }
}
function hero() {
  cancelAnimationFrame(heroRaf); const cv = $('hero'); if (!cv) return; const c = cv.getContext('2d'), t0 = performance.now(), still = matchMedia('(prefers-reduced-motion:reduce)').matches; let n = 0;
  const f = () => { if (!cv.isConnected) return; heroRaf = requestAnimationFrame(f); if (Stage.on || document.hidden || scrollY > cv.clientHeight || (n++ % 2)) return; const W = cv.clientWidth, H = cv.clientHeight, S = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * S)) { cv.width = Math.round(W * S); cv.height = Math.round(H * S); } else if (still && n > 9) return;
    const t = (performance.now() - t0) / 1000 + 1.1, g = { c, W, H, S, th: document.body.dataset.th, pad: {} }; c.setTransform(S, 0, 0, S, 0, 0); const wt = still ? 3.2 : t < 3.6 ? t : 3.6 + .55 * (1 - Math.cos((t - 3.6) * .35)) / 2; world(g, wt, { names: [], base: 0, visited: () => 0, title: '', school: '', icon: 'star', calm: t }); };
  f();
}

/* ---------- المحرر ---------- */
const field = (k, label, extra = '', note = '') => `<label class="f">${label}<input id="f-${k}" data-k="${k}" value="${esc(B[k])}" ${extra}>${note ? `<small>${note}</small>` : ''}</label>`;
const check = (k, label) => `<label class="row"><input type="checkbox" id="f-${k}" data-k="${k}" ${B[k] ? 'checked' : ''}>${label}</label>`;
const select = (k, label, opts) => `<label class="f">${label}<select id="f-${k}" data-k="${k}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${B[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const PANES = [
  () => `<section class="box"><h2>المعلمة والمدرسة</h2><div class="two">${field('teacher', 'اسم المعلمة', 'autocomplete="off"')}${field('school', 'اسم المدرسة', 'autocomplete="off"')}${select('stage', 'المرحلة الدراسية', [['', 'اختاري المرحلة'], ...STAGES.map(s => [s, s])])}${field('cls', 'الصف أو الفصل', 'placeholder="مثل: الصف الخامس (ب)" autocomplete="off"')}</div></section>
  <section class="box"><h2>الطالبات</h2><p class="note">لكل طالبة زهرة وشهادة مستقلة. الإنجاز الخاص اختياري، ويُستخدم بدلاً من السبب العام في شهادتها.</p><div id="studs" class="pane" style="gap:10px"></div><div class="row"><button class="btn ghost sm" data-act="addS">إضافة طالبة</button></div><details><summary>لصق قائمة أسماء</summary><div class="pane" style="gap:10px"><textarea id="bulk" rows="5" placeholder="اسم واحد في كل سطر" aria-label="قائمة الأسماء"></textarea><button class="btn sm" data-act="bulk" style="justify-self:start">إضافة الأسماء</button></div></details></section>
  <section class="box"><h2>التكريم</h2><div class="types" role="group" aria-label="نوع التكريم">${Object.entries(TYPES).map(([k, t]) => `<button class="opt" data-act="type" data-v="${k}" aria-pressed="${B.type === k}"><canvas width="64" height="64" data-sym="${t.icon}"></canvas>${t.t}</button>`).join('')}</div>${B.type === 'other' ? field('custom', 'اكتبي نوع التكريم', 'autocomplete="off"') : ''}${field('occasion', 'المناسبة (اختياري)', 'placeholder="مثل: حفل نهاية الفصل الأول" autocomplete="off"')}
  <label class="f">سبب التكريم والإنجاز<textarea id="f-reason" data-k="reason" rows="2" placeholder="مثل: حصولها على المركز الأول في الرياضيات">${esc(B.reason)}</textarea></label><div class="two">${field('date', 'تاريخ التكريم', 'type="date"')}${select('cal', 'طريقة كتابة التاريخ', [['both', 'هجري وميلادي'], ['hijri', 'هجري'], ['greg', 'ميلادي']])}</div>
  <label class="f">تفاصيل إضافية (اختياري)<textarea id="f-extra" data-k="extra" rows="2">${esc(B.extra)}</textarea></label></section>
  <button class="btn big" data-act="toPhrases">التالي: كتابة العبارات</button>`,
  () => { const L = named(B); return `<section class="box"><h2>عبارات التكريم</h2>${L.length && B.type ? `<div class="two">${select('tone', 'الأسلوب', Object.entries(TONES))}${select('len', 'الطول', Object.entries(LENS).map(([k, v]) => [k, v[0]]))}</div><p class="note">تُكتب عبارة مختلفة لكل طالبة وفق نوع التكريم وسببه. راجعيها، وعدّلي ما شئتِ، ثم اعتمديها. لا تُرسل أسماء الطالبات إلى الذكاء الاصطناعي.</p><div class="row">${aiBusy ? '<b role="status">تُكتب العبارات الآن…</b><button class="btn ghost sm" data-act="stopAI">إيقاف</button>' : `<button class="btn" data-act="genAll">${L.some(s => s.phrase) ? 'كتابة عبارات جديدة للجميع' : 'اكتبي العبارات بالذكاء الاصطناعي'}</button><button class="btn ghost" data-act="okAll" ${L.some(s => s.phrase.trim() && !phraseOk(B, s)) ? '' : 'disabled'}>اعتماد كل العبارات</button>`}</div>` : '<p class="note">أضيفي اسم طالبة ونوع التكريم أولاً من خطوة البيانات.</p><button class="btn" data-act="step" data-v="0">إلى البيانات</button>'}</section>${L.map(s => phCard(s)).join('')}${L.length ? '<button class="btn big" data-act="step" data-v="2">التالي: الشكل والنصوص</button>' : ''}`; },
  () => `<section class="box"><h2>الثيم</h2><div class="two">${Object.entries(THEMES).map(([k, t]) => `<button class="th" data-act="set" data-k="theme" data-v="${k}" aria-pressed="${B.theme === k}"><i style="background:linear-gradient(90deg,${t.petals[0][1]} 0 34%,${t.paper[0]} 34% 56%,${t.hills[2]} 56% 82%,${(k === 'pink' ? GOLD.pink[1] : t.metal[1])} 82%)"></i>${t.name}</button>`).join('')}</div>
  <div class="two">${select('orient', 'اتجاه الشهادة', [['port', 'طولية'], ['land', 'عرضية']])}${select('nameFont', 'خط اسم الطالبة', [['amiri', 'أميري (نسخ)'], ['ruqaa', 'رقعة'], ['kufi', 'كوفي'], ['tajawal', 'تجوال']])}<label class="f">حجم الاسم<input type="range" id="f-nameScale" data-k="nameScale" min=".7" max="1.25" step=".05" value="${B.nameScale}"></label>${select('sound', 'صوت المشهد', [['nature', 'عصافير ونسيم'], ['music', 'نغمات هادئة'], ['none', 'بدون صوت']])}</div>
  <div class="f"><span>شعار المدرسة (اختياري)</span><div class="row"><label class="btn ghost sm" for="logo">${B.logo ? 'تغيير الشعار' : 'اختيار صورة'}</label><input type="file" id="logo" accept="image/*" style="position:absolute;opacity:0;width:1px;height:1px">${B.logo ? '<button class="btn ghost sm" data-act="noLogo">إزالة</button>' : ''}</div><small>يحل الشعار محل زهرة اللوتس أعلى الشهادة.</small></div></section>
  <section class="box"><h2>نصوص الشهادة والمشهد</h2><p class="note">كل نص قابل للتعديل، واتركي الحقل فارغاً لإخفائه.</p><div class="two">${Object.entries(TEXTS).map(([k, v]) => `<label class="f">${v[0]}<input id="t-${k}" data-t="${k}" value="${esc(B.texts[k])}"></label>`).join('')}</div><div class="row" style="gap:20px">${check('showGrade', 'إظهار المرحلة والصف')}${check('showReason', 'إظهار سبب التكريم')}${check('showExtra', 'إظهار التفاصيل الإضافية')}</div></section>
  <button class="btn big" data-act="step" data-v="3">التالي: الاعتماد والعرض</button>`,
  () => { const ok = approved(B), can = complete(B) && phrasesOk(B); return `<section class="box"><h2>المراجعة قبل العرض</h2><ul class="list">${missing(B).map(([m, t, s]) => `<li class="${m ? 'no' : ''}">${t}${m ? ` <button data-act="step" data-v="${s}">إكمال</button>` : ''}</li>`).join('')}<li class="${phrasesOk(B) ? '' : 'no'}">اعتماد عبارة كل طالبة (${named(B).filter(s => phraseOk(B, s)).length} من ${named(B).length})${phrasesOk(B) ? '' : ' <button data-act="step" data-v="1">مراجعة العبارات</button>'}</li></ul>${ok ? '' : `<button class="btn" data-act="approve" ${can ? '' : 'disabled'} style="justify-self:start">أعتمد البيانات والعبارات</button>`}</section>
  <section class="box start"><h2>${ok ? 'الشهادات معتمدة' : 'يبدأ المشهد بعد الاعتماد'}</h2><button class="btn big" data-act="play" data-id="${B.id}" ${ok ? '' : 'disabled'}>ابدئي الاحتفال</button></section>
  <section class="box"><h2>الحفظ والتصدير</h2>${ok ? '' : '<p class="note">يُتاح التصدير بعد الاعتماد.</p>'}<div class="row">${[['pdfAll', 'كل الشهادات PDF'], ['pdf1', 'شهادة المعاينة PDF'], ['png1', 'شهادة المعاينة PNG'], ['print', 'طباعة'], ['video', 'فيديو MP4']].map(([a, t]) => `<button class="btn ghost sm" data-act="${a}" ${ok ? '' : 'disabled'}>${t}</button>`).join('')}</div></section>
  <section class="box"><h2>إعادة الاستخدام</h2><div class="row"><button class="btn ghost sm" data-act="dup" data-id="${B.id}">مجموعة جديدة بالتصميم نفسه</button><button class="btn ghost sm" data-act="tpl" data-id="${B.id}">حفظ قالباً</button></div></section>`; }
];
const phCard = s => { const ok = phraseOk(B, s), stale = s.ok && !ok && s.phrase, busy = aiBusy?.ids.has(s.id); return `<article class="ph ${ok ? 'on' : ''} ${busy ? 'busy' : ''}" data-ph="${s.id}"><header><h3>${esc(s.name)}</h3>${ok ? '<span class="chip y">معتمدة</span>' : ''}<small>${busy ? 'تُكتب…' : esc(s.src)}</small></header>${stale ? '<p class="warn">تغيّرت العبارة أو بيانات التكريم بعد الاعتماد، راجعيها واعتمديها من جديد.</p>' : ''}<textarea id="p-${s.id}" data-phrase="${s.id}" aria-label="عبارة ${esc(s.name)}" placeholder="ستظهر العبارة هنا، ويمكنكِ كتابتها بنفسكِ">${esc(s.phrase)}</textarea><div class="row"><button class="btn sm ${ok ? 'ok' : ''}" data-act="okP" data-id="${s.id}" ${s.phrase.trim() && !ok ? '' : 'disabled'}>${ok ? 'تم الاعتماد' : 'اعتماد العبارة'}</button><button class="btn ghost sm" data-act="gen" data-id="${s.id}" ${aiBusy ? 'disabled' : ''}>عبارة جديدة</button>${s.hist.length ? `<button class="btn ghost sm" data-act="undoP" data-id="${s.id}">استرجاع السابقة</button>` : ''}${named(B).length > 1 && s.phrase ? `<button class="btn ghost sm" data-act="same" data-id="${s.id}">تطبيقها على الجميع</button>` : ''}</div></article>`; };
function studs() { const x = $('studs'); if (x) x.innerHTML = B.students.map((s, i) => `<div class="st"><b>${i + 1}</b><input id="s-${s.id}" data-sn="${s.id}" value="${esc(s.name)}" placeholder="اسم الطالبة" aria-label="اسم الطالبة ${i + 1}" autocomplete="off"><input id="a-${s.id}" data-sa="${s.id}" value="${esc(s.ach)}" placeholder="إنجازها الخاص (اختياري)" aria-label="الإنجاز الخاص للطالبة ${i + 1}" autocomplete="off"><button class="x" data-act="delS" data-id="${s.id}" aria-label="حذف الطالبة ${i + 1}">×</button></div>`).join(''); }
function edit() {
  cancelAnimationFrame(heroRaf); document.body.dataset.th = B.theme;
  view.innerHTML = `<nav class="steps" aria-label="خطوات التكريم"></nav><div class="wrap edit"><div class="pane" id="pane"></div><aside class="side"><div class="nav"></div><canvas id="pv" role="img" aria-label="معاينة الشهادة"></canvas></aside></div>`; pane();
}
function steps() { const d = [complete(B), phrasesOk(B), approved(B), approved(B)]; const n = view.querySelector('.steps'); if (n) n.innerHTML = STEPS.map((t, i) => `<button data-act="step" data-v="${i}" class="${d[i] ? 'd' : ''}" ${S.step === i ? 'aria-current="step"' : ''}>${t}</button>`).join(''); }
function pane() { if (S.view !== 'edit') return; $('pane').innerHTML = PANES[S.step](); studs(); steps(); for (const q of view.querySelectorAll('[data-sym]')) { const c = q.getContext('2d'); symbol(c, q.dataset.sym, 32, 32, 34, B.theme); } preview(); }
let pvT; function preview() {
  cancelAnimationFrame(pvT); pvT = requestAnimationFrame(() => {
    const cv = $('pv'); if (!cv || S.view !== 'edit') return; const L = named(B), n = Math.max(1, L.length); S.pv = clamp(S.pv, 0, n - 1); const s = L[S.pv], d = certData(B, s, S.pv), z = Cert.size(d), cw = cv.parentElement.clientWidth, w = Math.min(cw, z.h > z.w ? Math.min(460, (innerHeight - 170) * z.w / z.h > 260 ? (innerHeight - 170) * z.w / z.h : 260) : 640), px = Math.min(2, devicePixelRatio || 1);
    if (!d.phrase) d.phrase = 'هنا تظهر عبارة التكريم بعد كتابتها.'; cv.width = w * px; cv.height = w * z.h / z.w * px; cv.style.width = w + 'px'; const c = cv.getContext('2d'); c.scale(px, px); Cert.draw(c, 0, 0, w / z.w, px, d);
    view.querySelector('.side .nav').innerHTML = L.length > 1 ? `<button class="btn ghost sm" data-act="pv" data-v="-1">السابقة</button><span>${S.pv + 1} من ${L.length}</span><button class="btn ghost sm" data-act="pv" data-v="1">التالية</button>` : '<span>المعاينة</span>';
  });
}

/* ---------- الذكاء الاصطناعي ---------- */
const AI_MSG = { daily_limit: 'بلغتِ حد عبارات اليوم. اكتبي العبارة بنفسكِ أو عودي غداً.', rate_limited: 'الخدمة مزدحمة الآن. حاولي بعد قليل أو اكتبي العبارة بنفسكِ.', session_expired: 'انتهت الجلسة. سجّلي الدخول من جديد.' };
/* الطلب إلى خادم المنصة، وهو من يخاطب Claude. لا تُرسل أسماء الطالبات */
async function ask(b, part, avoid, signal) {
  const r = await fetch('api/phrases', { method: 'POST', signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await Account.token() }, body: JSON.stringify({ type: b.type, custom: b.custom, occasion: b.occasion, reason: b.reason, stage: b.stage, cls: b.cls, extra: b.extra, tone: b.tone, len: b.len, list: part.map(s => ({ ach: s.ach })), avoid: avoid.slice(-12) }) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw { code: j.code || 'failed' }; return j.phrases;
}
const setPhrase = (s, text, src) => { if (s.phrase.trim() && s.phrase !== text) s.hist = [...s.hist, [s.phrase, s.src]].slice(-6); s.phrase = text; s.src = src; s.ok = ''; };
const LIBSRC = 'من مكتبة العبارات الجاهزة', AISRC = 'كتبها الذكاء الاصطناعي';
async function generate(list) {
  if (aiBusy || !list.length) return; const b = B, ctl = new AbortController(), ses = Store.session; aiBusy = { ids: new Set(list.map(s => s.id)), ctl }; pane();
  const used = b.students.map(s => s.phrase).filter(Boolean).concat(list.flatMap(s => s.hist.map(h => h[0])));
  const lib = L => L.forEach(s => { const p = libPhrase(b.type, used); used.push(p); setPhrase(s, p, LIBSRC); });
  try {
    for (let i = 0; i < list.length; i += 10) {
      const part = list.slice(i, i + 10), r = await ask(b, part, used, ctl.signal); let bad = 0;
      if (ses !== Store.session) return;
      part.forEach((s, k) => { const x = Array.isArray(r) ? r.find(y => y?.i === k) : null, t = typeof x?.text === 'string' ? x.text.replace(/^[«"“\s]+|[»"”\s]+$/g, '').trim().slice(0, 700) : ''; if (t) { setPhrase(s, t, AISRC); used.push(t); } else bad++; aiBusy.ids.delete(s.id); });
      Store.put(b); if (B === b && S.step === 1) pane(); if (bad) toast('لم تكتمل بعض العبارات. اضغطي «عبارة جديدة» لمن بقيت بلا عبارة.');
    }
  } catch (e) {
    if (ses !== Store.session) return;
    if (e?.code === 'not_configured') { lib(list); toast('الذكاء الاصطناعي غير مفعّل في المنصة بعد، فاختيرت عبارات من المكتبة الجاهزة تناسب نوع التكريم.'); }
    else if (e?.name !== 'AbortError') toast(AI_MSG[e?.code] || 'تعذّرت كتابة العبارة. أعيدي المحاولة أو اكتبيها بنفسكِ.');
  } finally { if (aiBusy?.ctl === ctl) aiBusy = null; if (ses === Store.session) Store.put(b); if (B === b) { pane(); } }
}

/* ---------- التصدير ---------- */
const clean = s => s.replace(/[\\/:*?"<>|]+/g, ' ').trim();
async function saveFile(filename, blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
async function working(msg, fn) { const d = dialog(`<h2>${msg}</h2><progress id="pg" max="1"></progress>`); try { return await fn(v => { const p = $('pg'); if (p) p.value = v; }); } catch (e) { console.error(e); toast('تعذّر تجهيز الملف. أعيدي المحاولة.'); } finally { d.close(); } }
const cur = () => { const L = named(B), i = clamp(S.pv, 0, L.length - 1); return [certData(B, L[i], i), i]; };
async function savePdf(list, name) { const b = await working('تجهيز ملف PDF…', st => Export.pdf(list, (i, n) => st(i / n))); if (b && await saveFile(name + '.pdf', b)) toast('جُهّز ملف PDF.'); return b; }
async function savePng(i) { const L = named(B), b = await working('تجهيز الصورة…', () => Export.png(certData(B, L[i], i))); if (b && await saveFile(`شهادة ${clean(L[i].name)}.png`, b)) toast('جُهّزت الصورة.'); }
const allData = () => named(B).map((s, i) => certData(B, s, i)), fileAll = () => clean(`شهادات ${typeName(B)}`);
async function print() {
  await working('تجهيز الطباعة…', async st => { const p = $('paper'); p.textContent = ''; const L = allData(); for (let i = 0; i < L.length; i++) { const cv = Cert.render(L[i], 2480), im = new Image(); im.src = cv.toDataURL('image/jpeg', .92); await im.decode(); p.append(im); st(i / L.length); } let q = $('pgs'); if (!q) { q = document.createElement('style'); q.id = 'pgs'; document.head.append(q); } q.textContent = `@page{size:A4 ${B.orient === 'land' ? 'landscape' : 'portrait'};margin:0}`; }); window.print();
}
let vid; function videoDlg() {
  const L = named(B); dialog(`<h2>تصدير المشهد فيديو</h2><label class="f">المحتوى<select id="v-who"><option value="all">المجموعة كاملة (${L.length})</option>${L.map((s, i) => `<option value="${i}" ${L.length === 1 || i === S.pv && 0 ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label><div class="two"><label class="f">الأبعاد<select id="v-dim"><option value="1920x1080">عرضي للشاشات 16:9</option><option value="1080x1920">طولي للجوال 9:16</option></select></label><label class="f">الجودة<select id="v-q"><option value="1">عالية 1080p</option><option value=".66667">أسرع 720p</option></select></label></div><p class="note" id="v-len"></p><div class="row"><button class="btn" data-act="mkVideo">إنشاء الفيديو</button><button class="btn ghost" data-act="closeD">إغلاق</button></div>`); vLen();
}
function vLen() { const n = $('v-who')?.value === 'all' ? named(B).length : 1, s = Math.round(filmLength(n)); if ($('v-len')) $('v-len').textContent = `مدة الفيديو ${s >= 60 ? Math.floor(s / 60) + ' د و' + s % 60 + ' ث' : s + ' ثانية'}. أبقي الصفحة مفتوحة حتى يكتمل.`; }
async function mkVideo() {
  const who = $('v-who').value, [w0, h0] = $('v-dim').value.split('x').map(Number), k = +$('v-q').value, w = Math.round(w0 * k / 2) * 2, h = Math.round(h0 * k / 2) * 2, F = filmOf(B, who === 'all' ? null : [+who]), ctl = new AbortController(); vid = ctl;
  const d = dialog(`<h2>يُرسم الفيديو…</h2><progress id="pg" max="1" value="0"></progress><p class="note" id="v-p">0%</p><button class="btn ghost" data-act="closeD">إلغاء</button>`);
  try {
    const r = await Export.mp4(F, { w, h, sound: F.sound, signal: ctl.signal, onStep: v => { $('pg').value = v; $('v-p').textContent = Math.round(v * 100) + '%'; } }), url = URL.createObjectURL(r.blob), name = clean(who === 'all' ? `حفل ${typeName(B)}` : `تكريم ${named(B)[+who].name}`) + '.mp4';
    dialog(`<h2>الفيديو جاهز</h2><video controls playsinline src="${url}"></video>${!r.audio && F.sound !== 'none' ? '<p class="note">صُدّر الفيديو بلا صوت لأن هذا المتصفح لا يدعم ترميز الصوت.</p>' : ''}${r.codec !== 'avc' ? '<p class="note">هذا المتصفح لا يدعم ترميز H.264، وقد لا يعمل الملف على بعض الأجهزة. للحصول على أوسع توافق أنشئيه من Safari أو Chrome.</p>' : ''}<div class="row"><button class="btn" id="v-save">حفظ الفيديو</button><button class="btn ghost" data-act="closeD">إغلاق</button></div>`); $('v-save').onclick = async () => { if (await saveFile(name, r.blob)) toast('حُفظ الفيديو.'); };
  } catch (e) { if (e?.code === 'cancelled') return; console.error(e); d.close(); toast(e?.code === 'no_codec' ? 'هذا المتصفح لا يدعم إنشاء الفيديو. جرّبي Safari أو Chrome بإصدار حديث.' : 'تعذّر إنشاء الفيديو. جرّبي جودة 720p أو طالبة واحدة.'); }
}
$('dlg').addEventListener('close', () => { vid?.abort(); vid = null; const v = $('dlg').querySelector('video'); if (v) URL.revokeObjectURL(v.src); $('dlg').textContent = ''; });

/* ---------- الأفعال ---------- */
function go(v, id, step = 0) { S = { ...S, view: v, id, step, pv: 0 }; B = id ? Store.get(id) : null; if (v === 'edit' && !B) return go('home'); v === 'home' ? home() : edit(); scrollTo(0, 0); }
const byId = id => B.students.find(s => s.id === id), refresh = () => { save(); pane(); };
function play(id) { const b = Store.get(id); if (!approved(b)) return; if (B !== b) { B = b; } const back = S.view; $('toast').classList.remove('on'); Stage.start(filmOf(b), { save: i => dialog(`<h2>حفظ شهادة ${esc(named(b)[i].name)}</h2><div class="row"><button class="btn" data-act="one" data-f="pdf" data-v="${i}">PDF</button><button class="btn" data-act="one" data-f="png" data-v="${i}">صورة PNG</button><button class="btn ghost" data-act="closeD">إغلاق</button></div>`), exit: () => { if (back === 'home') { B = null; home(); } } }); }
const ACT = {
  home: () => Store.ready && S.view !== 'auth' && S.view !== 'boot' && go('home'), auth: d => auth(d.v), reload: () => location.reload(),
  logout: async () => { if ($('dlg').open) $('dlg').close(); aiBusy?.ctl.abort(); if (Store.pending() && !await Promise.race([Store.flush(), sleep(6000).then(() => false)]) && Store.pending()) return dialog('<h2>لم يُحفظ آخر تعديل</h2><p>تعذّر الاتصال، والخروج الآن يفقدكِ آخر ما كتبتِه.</p><div class="row"><button class="btn" data-act="closeD">البقاء</button><button class="btn ghost" data-act="outNow">الخروج دون حفظ</button></div>'); ACT.outNow(); },
  outNow: async () => { Store.close(); await Account.out(); leave(); },
  ren: d => { const b = Store.get(d.id); dialog(`<h2>إعادة التسمية</h2><label class="f">اسم المشروع<input id="rn" maxlength="150" value="${esc(titleOf(b))}"></label><div class="row"><button class="btn" data-act="renOk" data-id="${d.id}">حفظ</button><button class="btn ghost" data-act="closeD">إلغاء</button></div>`); $('rn').select(); },
  renOk: d => { const b = Store.get(d.id); b.title = $('rn').value.trim(); Store.put(b); $('dlg').close(); home(); },
  new: () => { const b = blank(); Store.put(b); go('edit', b.id); }, open: d => go('edit', d.id, approved(Store.get(d.id)) ? 3 : 0), play: d => play(d.id),
  more: d => dialog(`<h2>خيارات المجموعة</h2><div class="pane"><button class="btn ghost" data-act="open" data-id="${d.id}">فتح وتعديل</button><button class="btn ghost" data-act="ren" data-id="${d.id}">إعادة التسمية</button><button class="btn ghost" data-act="dup" data-id="${d.id}">مجموعة جديدة بالتصميم نفسه</button><button class="btn ghost" data-act="tpl" data-id="${d.id}">حفظ قالباً</button><button class="btn ghost" data-act="del" data-id="${d.id}">حذف المجموعة</button><button class="btn" data-act="closeD">إغلاق</button></div>`),
  dup: d => { const b = blank(Store.get(d.id)); Store.put(b); $('dlg').close(); go('edit', b.id); toast('أُنشئت مجموعة جديدة. أضيفي الأسماء وحدّثي السبب إن لزم.'); },
  useT: d => { const b = blank(Store.get(d.id)); Store.put(b); go('edit', b.id); },
  tpl: d => { const b = Store.get(d.id); dialog(`<h2>حفظ قالباً</h2><label class="f">اسم القالب<input id="tn" value="${esc([typeName(b), b.occasion].filter(Boolean).join(' - ') || 'قالب جديد')}"></label><p class="note">يحفظ القالب نوع التكريم والنصوص والشكل، بلا أسماء الطالبات.</p><div class="row"><button class="btn" data-act="tplOk" data-id="${d.id}">حفظ</button><button class="btn ghost" data-act="closeD">إلغاء</button></div>`); },
  tplOk: d => { const b = Store.get(d.id), { students, ok, date, title, ...r } = b; Store.put({ ...JSON.parse(JSON.stringify(r)), id: uid(), kind: 'template', created: Date.now(), label: $('tn').value.trim() || 'قالب' }); $('dlg').close(); if (S.view === 'home') home(); toast('حُفظ القالب في الصفحة الرئيسية.'); },
  del: d => { $('dlg').close(); const it = Store.remove(d.id); home(); toast('حُذف.', 'تراجع', () => { Store.restore(it); if (S.view === 'home') home(); }); },
  settings: () => { const p = profile(); dialog(`<h2>بياناتي</h2><p class="note">الاسم والمدرسة يُعبّآن تلقائياً في كل تكريم جديد، ولا يغيّران المشاريع السابقة.</p><label class="f">اسم المعلمة<input id="p-teacher" maxlength="120" value="${esc(p.teacher)}"></label><label class="f">اسم المدرسة<input id="p-school" maxlength="200" value="${esc(p.school)}"></label><label class="f">الثيم المفضل<select id="p-theme">${Object.entries(THEMES).map(([k, t]) => `<option value="${k}" ${p.theme === k ? 'selected' : ''}>${t.name}</option>`).join('')}</select></label><div class="row"><button class="btn" data-act="saveP">حفظ</button><button class="btn ghost" data-act="closeD">إلغاء</button></div>
    <details><summary>تغيير البريد الإلكتروني</summary><div class="pane"><label class="f">البريد الإلكتروني<input id="p-email" type="email" dir="ltr" autocomplete="email" value="${esc(Account.email)}"></label><button class="btn ghost sm" data-act="saveE">تغيير البريد</button></div></details>
    <details><summary>تغيير كلمة المرور</summary><div class="pane"><label class="f">كلمة المرور الحالية<input id="p-old" type="password" dir="ltr" autocomplete="current-password"></label><label class="f">كلمة المرور الجديدة (8 خانات على الأقل)<input id="p-new" type="password" dir="ltr" autocomplete="new-password"></label><button class="btn ghost sm" data-act="savePw">تغيير كلمة المرور</button></div></details><p class="note" id="p-msg" role="alert"></p>`); },
  saveP: () => { const n = $('p-teacher').value.trim(); if (!n) return $('p-msg').textContent = 'اكتبي اسم المعلمة.'; Store.put({ ...profile(), teacher: n, school: $('p-school').value.trim(), theme: $('p-theme').value }); $('dlg').close(); if (S.view === 'home') home(); toast('حُفظت بياناتكِ.'); },
  saveE: async () => { const v = $('p-email').value.trim(), m = $('p-msg'); if (!$('p-email').checkValidity() || !v || v === Account.email) return m.textContent = 'اكتبي بريداً جديداً صحيحاً.'; try { await Account.setEmail(v); m.textContent = 'أرسلنا رابط تأكيد إلى بريدكِ الحالي والجديد. يتغير البريد بعد فتح الرابطين.'; } catch (e) { m.textContent = Account.why(e); } },
  savePw: async () => { const v = $('p-new').value, m = $('p-msg'); if (v.length < 8) return m.textContent = 'كلمة المرور الجديدة 8 خانات على الأقل.'; try { await Account.setPass($('p-old').value, v); $('p-old').value = $('p-new').value = ''; m.textContent = 'تغيّرت كلمة المرور.'; } catch (e) { m.textContent = e?.code === 'invalid_credentials' ? 'كلمة المرور الحالية غير صحيحة.' : Account.why(e); } },
  closeD: () => $('dlg').close(),
  step: d => { S.step = +d.v; pane(); scrollTo(0, 0); }, pv: d => { const n = named(B).length; S.pv = (S.pv + +d.v + n) % n; preview(); },
  type: d => { B.type = d.v; refresh(); }, set: d => { B[d.k] = d.v; document.body.dataset.th = B.theme; refresh(); },
  addS: () => { const s = student(); B.students.push(s); save(); studs(); $('s-' + s.id).focus(); },
  delS: d => { const i = B.students.findIndex(s => s.id === d.id), [s] = B.students.splice(i, 1), b = B; if (!B.students.length) B.students.push(student()); save(); studs(); steps(); preview(); if (s.name.trim()) toast(`حُذفت ${s.name.trim()}.`, 'تراجع', () => { b.students.splice(i, 0, s); Store.put(b); if (B === b) pane(); }); },
  bulk: () => { const N = $('bulk').value.split(/[\n،,;]+/).map(x => x.replace(/^\s*[\d٠-٩]+\s*[-.)ـ]?\s*/, '').trim()).filter(Boolean); if (!N.length) return; B.students = [...B.students.filter(s => s.name.trim()), ...N.map(student)]; refresh(); toast(`أُضيف ${N.length} من الأسماء.`); },
  toPhrases: () => { rememberMe(); const m = missing(B).filter(x => x[0]); if (m.length) return toast('بقي إدخال: ' + m.map(x => x[1]).join('، ')); S.step = 1; pane(); scrollTo(0, 0); generate(named(B).filter(s => !s.phrase.trim())); },
  genAll: () => generate(named(B)), gen: d => generate([byId(d.id)]), stopAI: () => aiBusy?.ctl.abort(),
  okP: d => { const s = byId(d.id); s.ok = phraseSig(B, s); refresh(); }, okAll: () => { named(B).forEach(s => { if (s.phrase.trim()) s.ok = phraseSig(B, s); }); refresh(); },
  undoP: d => { const s = byId(d.id), [p, src] = s.hist.pop(); s.phrase = p; s.src = src; refresh(); }, same: d => { const p = byId(d.id); named(B).forEach(s => { if (s !== p) setPhrase(s, p.phrase, p.src); }); refresh(); toast('طُبقت العبارة على الجميع. يمكنكِ «استرجاع السابقة» لكل طالبة.'); },
  noLogo: () => { B.logo = ''; refresh(); }, approve: () => { if (complete(B) && phrasesOk(B)) { B.ok = dataSig(B); rememberMe(); refresh(); toast('اعتُمدت الشهادات. يمكنكِ بدء الاحتفال.'); } },
  pdfAll: () => savePdf(allData(), fileAll()), pdf1: () => { const [c, i] = cur(); savePdf([c], clean('شهادة ' + named(B)[i].name)); }, png1: () => savePng(cur()[1]), print, video: videoDlg, mkVideo,
  one: async d => { const i = +d.v, L = named(B); d.f === 'png' ? await savePng(i) : await savePdf([certData(B, L[i], i)], clean('شهادة ' + L[i].name)); },
  replay: () => Stage.replay(), auto: () => Stage.auto(), mute: () => Stage.mute(), full: () => Stage.full(), exit: () => Stage.stop()
};
/* أول مرة: تُحفظ بيانات المعلمة لتعبئة المجموعات القادمة */
function rememberMe() { const p = profile(); let ch = 0; for (const k of ['teacher', 'school', 'stage', 'logo']) if (!p[k] && B[k]) { p[k] = B[k]; ch = 1; } if (ch) Store.put(p); }
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; const a = b.dataset.act; if (a === 'open' || a === 'play') $('dlg').open && $('dlg').close(); ACT[a]?.(b.dataset); });
document.addEventListener('input', e => {
  const el = e.target, d = el.dataset; if (el.id === 'q') { S.q = el.value; home(); const q = $('q'); q?.focus(); q?.setSelectionRange(q.value.length, q.value.length); return; } if (el.id === 'v-who') return vLen(); if (!B) return;
  if (d.k) B[d.k] = el.type === 'checkbox' ? el.checked : el.value; else if (d.t) B.texts[d.t] = el.value; else if (d.sn) { byId(d.sn).name = el.value; S.pv = Math.max(0, named(B).findIndex(s => s.id === d.sn)); } else if (d.sa) byId(d.sa).ach = el.value;
  else if (d.phrase) { const s = byId(d.phrase); s.phrase = el.value; if (!s.src.includes('بتعديلكِ')) s.src = s.src ? s.src + '، بتعديلكِ' : 'كتبتِها بنفسكِ'; S.pv = named(B).indexOf(s); const w = el.closest('.ph'), ok = phraseOk(B, s), btn = w.querySelector('[data-act=okP]'); w.classList.toggle('on', ok); w.querySelector('.chip')?.remove(); btn.disabled = !s.phrase.trim() || ok; btn.classList.toggle('ok', ok); btn.textContent = ok ? 'تم الاعتماد' : 'اعتماد العبارة'; const all = view.querySelector('[data-act=okAll]'); if (all) all.disabled = false; } else return;
  save(); steps(); preview();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset?.sn) { e.preventDefault(); ACT.addS(); } });
document.addEventListener('focusin', e => { if (e.target.dataset?.phrase && B) { S.pv = Math.max(0, named(B).findIndex(s => s.id === e.target.dataset.phrase)); preview(); } });
document.addEventListener('change', async e => {
  if (e.target.id !== 'logo' || !e.target.files[0]) return; const b = B, ses = Store.session; try { const im = new Image(); im.src = URL.createObjectURL(e.target.files[0]); await im.decode(); const k = Math.min(1, 360 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(im.src); if (ses !== Store.session) return; b.logo = cv.toDataURL('image/png'); Store.put(b); if (B === b) pane(); } catch { toast('تعذّر فتح الصورة. اختاري صورة PNG أو JPG.'); }
});
addEventListener('resize', preview);

/* ---------- البدء ---------- */
Store.on.state = t => $('saved').textContent = t; Store.on.name = titleOf;
/* لا تُستبدل الشاشة أثناء العرض أو التصدير أو الكتابة بالذكاء الاصطناعي */
Store.on.idle = () => !Stage.on && !$('dlg').open && !aiBusy;
Store.on.remote = () => { if (S.view === 'home') { if (document.activeElement?.id !== 'q') home(); } else if (S.view === 'edit' && B) { const n = Store.get(B.id); if (!n) { go('home'); toast('حُذف هذا المشروع من جهاز آخر.'); } else if (n !== B) { B = n; document.body.dataset.th = B.theme; pane(); } } };
Store.on.conflict = (from, to) => { if (S.id === from) S.id = to; if (S.view === 'home') home(); toast('عُدّل هذا المشروع من جهاز آخر في الوقت نفسه، فحُفظ تعديلكِ هنا في نسخة ثانية.'); };
const mark = $('mark').getContext('2d'); mark.translate(44, 62); lotus(mark, 40, 1, THEMES.pink.petals[2], THEMES.pink.leaf);
plain('جارٍ التحميل…');
Account.start({ screen: auth, onUser: enter, onOut: () => { if (S.view !== 'auth') leave(); } }).then(ok => { if (!ok) plain('لم تُربط المنصة بخدمة الحسابات بعد. خطوات الربط في ملف SETUP.md.'); }).catch(e => { console.error(e); plain('تعذّر تشغيل المنصة. أعيدي تحميل الصفحة.'); });
Promise.all(['400 20px Amiri', '700 20px Amiri', '700 20px "Aref Ruqaa"', '700 20px "Reem Kufi"', '400 20px Tajawal', '500 20px Tajawal', '700 20px Tajawal'].map(f => document.fonts.load(f, 'نص ab ١'))).then(() => { Cert.epoch++; if (S.view === 'home') { if (!$('dlg').open) home(); } else preview(); });
}
