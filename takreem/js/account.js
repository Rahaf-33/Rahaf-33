/* الحسابات: إنشاء حساب، دخول، خروج، استعادة كلمة المرور، وتعديل البيانات عبر Supabase Auth. */
const Account = (() => {
  const $ = i => document.getElementById(i), base = () => location.origin + location.pathname;
  const MSG = { invalid_credentials: 'البريد أو كلمة المرور غير صحيحة.', email_not_confirmed: 'لم يُؤكد بريدكِ بعد. افتحي رسالة التأكيد واضغطي الرابط.', user_already_exists: 'يوجد حساب بهذا البريد. سجّلي الدخول.', email_exists: 'هذا البريد مستخدم في حساب آخر.', weak_password: 'كلمة المرور ضعيفة. استخدمي 8 خانات على الأقل، واجمعي حروفاً وأرقاماً.', same_password: 'اختاري كلمة مرور تختلف عن السابقة.', over_email_send_rate_limit: 'أُرسلت رسائل كثيرة. انتظري قليلاً ثم أعيدي المحاولة.', over_request_rate_limit: 'محاولات كثيرة. انتظري قليلاً ثم أعيدي المحاولة.', email_address_invalid: 'تأكدي من كتابة البريد.', validation_failed: 'تأكدي من كتابة البريد.', email_address_not_authorized: 'خدمة البريد في المنصة لم تُضبط بعد، فتعذّر إرسال الرسالة.', signup_disabled: 'إنشاء الحسابات متوقف حالياً.', otp_expired: 'انتهت صلاحية الرابط أو استُخدم من قبل. اطلبي رابطاً جديداً.', user_banned: 'هذا الحساب موقوف.' };
  const why = e => MSG[e?.code] || (/fetch|network/i.test(e?.message || '') || e?.name === 'AuthRetryableFetchError' ? 'تعذّر الاتصال. تأكدي من الإنترنت ثم أعيدي المحاولة.' : 'تعذّر إتمام الطلب. أعيدي المحاولة بعد قليل.');
  let sb, email = '', draw = () => { }, note = '';
  const f = (id, label, type, auto, extra = '') => `<label class="f">${label}<input id="${id}" type="${type}" autocomplete="${auto}" required ${extra}></label>`;
  const F = {
    in: { t: 'تسجيل الدخول', go: 'دخول', b: () => f('u-email', 'البريد الإلكتروني', 'email', 'email', 'dir="ltr"') + f('u-pass', 'كلمة المرور', 'password', 'current-password', 'dir="ltr"'), links: [['up', 'إنشاء حساب جديد'], ['lost', 'نسيت كلمة المرور']],
      async run() { const { error } = await sb.auth.signInWithPassword({ email: $('u-email').value.trim(), password: $('u-pass').value }); if (error) throw error; } },
    up: { t: 'إنشاء حساب', go: 'إنشاء الحساب', b: () => f('u-name', 'اسمكِ كما يظهر في الشهادات', 'text', 'name', 'maxlength="120"') + f('u-email', 'البريد الإلكتروني', 'email', 'email', 'dir="ltr"') + f('u-pass', 'كلمة المرور (8 خانات على الأقل)', 'password', 'new-password', 'dir="ltr" minlength="8"'), links: [['in', 'لديّ حساب']],
      async run() {
        email = $('u-email').value.trim(); const { data, error } = await sb.auth.signUp({ email, password: $('u-pass').value, options: { data: { name: $('u-name').value.trim() }, emailRedirectTo: base() } }); if (error) throw error;
        if (!data.session) draw('sent');
      } },
    sent: { t: 'أكّدي بريدكِ', go: 'إعادة إرسال الرسالة', b: () => `<p>أرسلنا رابط التأكيد إلى <bdi id="u-to"></bdi>. افتحيه لتدخلي إلى مساحتكِ، وتفقدي البريد غير المرغوب إن لم تجديه. إن كان لديكِ حساب بهذا البريد فسجّلي الدخول مباشرة.</p>`, links: [['in', 'العودة إلى الدخول']],
      async run() { const { error } = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: base() } }); if (error) throw error; return 'أُعيد إرسال الرسالة.'; } },
    lost: { t: 'استعادة كلمة المرور', go: 'إرسال رابط الاستعادة', b: () => f('u-email', 'البريد الإلكتروني لحسابكِ', 'email', 'email', 'dir="ltr"'), links: [['in', 'العودة إلى الدخول']],
      async run() { const { error } = await sb.auth.resetPasswordForEmail($('u-email').value.trim(), { redirectTo: base() }); if (error) throw error; return 'إن كان لهذا البريد حساب فستصلكِ رسالة فيها رابط لاختيار كلمة مرور جديدة.'; } },
    fresh: { t: 'كلمة مرور جديدة', go: 'حفظ والدخول', b: () => f('u-pass', 'كلمة المرور الجديدة (8 خانات على الأقل)', 'password', 'new-password', 'dir="ltr" minlength="8"'), links: [],
      async run() { const { error } = await sb.auth.updateUser({ password: $('u-pass').value }); if (error) throw error; recovering = false; await handler((await sb.auth.getUser()).data.user); } }
  };
  let recovering = false, handler = async () => { };
  const html = k => `<form id="auth" data-f="${k}"><h1>حديقة التكريم</h1><h2>${F[k].t}</h2>${F[k].b()}<p class="note" id="u-msg" role="alert"></p><button class="btn big">${F[k].go}</button>${F[k].links.length ? `<div class="row">${F[k].links.map(([v, t]) => `<button type="button" class="btn ghost sm" data-act="auth" data-v="${v}">${t}</button>`).join('')}</div>` : ''}</form>`;
  const after = () => { const m = $('u-msg'); if (m && note) { m.textContent = note; note = ''; } if ($('u-to')) $('u-to').textContent = email; };
  document.addEventListener('submit', async e => {
    if (e.target.id !== 'auth') return; e.preventDefault(); const b = e.target.querySelector('.btn.big'), m = $('u-msg'); if (b.disabled) return; b.disabled = true; m.textContent = '';
    try { const t = await F[e.target.dataset.f].run(); if (t && m.isConnected) m.textContent = t; } catch (x) { console.error('auth', x?.code || x?.message); m.textContent = why(x); if (x?.code === 'email_not_confirmed') { email = $('u-email').value.trim(); note = why(x); draw('sent'); } } finally { b.disabled = false; }
  });
  return {
    html, after, why, get email() { return email; },
    /* onUser يُستدعى عند الدخول، وonOut عند انتهاء الجلسة أو الخروج */
    async start({ screen, onUser, onOut }) {
      draw = screen; const C = window.TAKREEM; if (!C) return false;
      const h = new URLSearchParams(location.hash.slice(1)), bad = h.get('error_code'); recovering = h.get('type') === 'recovery';
      sb = supabase.createClient(C.url, C.key, { auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }); Store.init(sb);
      handler = async u => { if (!u) return; if (recovering) return draw('fresh'); email = u.email; await onUser(u); };
      if (bad) { note = MSG[bad] || 'تعذّر فتح الرابط. اطلبي رابطاً جديداً.'; history.replaceState(null, '', base()); }
      let first = true;
      sb.auth.onAuthStateChange((ev, s) => setTimeout(() => {
        if (ev === 'PASSWORD_RECOVERY') { recovering = true; draw('fresh'); }
        else if (ev === 'SIGNED_OUT') { recovering = false; onOut(); }
        else if (ev === 'INITIAL_SESSION') { first = false; s ? handler(s.user) : draw('in'); }
        else if ((ev === 'SIGNED_IN' || ev === 'USER_UPDATED' || ev === 'TOKEN_REFRESHED') && !first && s) { email = s.user.email; if (ev === 'SIGNED_IN') handler(s.user); }
      }));
      return true;
    },
    token: async () => (await sb.auth.getSession()).data.session?.access_token,
    out: () => sb.auth.signOut({ scope: 'local' }),
    async setEmail(v) { const { error } = await sb.auth.updateUser({ email: v }, { emailRedirectTo: base() }); if (error) throw error; },
    async setPass(old, v) { const a = await sb.auth.signInWithPassword({ email, password: old }); if (a.error) throw a.error; const { error } = await sb.auth.updateUser({ password: v }); if (error) throw error; }
  };
})();
