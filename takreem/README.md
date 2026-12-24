# حديقة التكريم
منصة عربية لشهادات تكريم متحركة وتفاعلية. صفحة ثابتة بلا خطوة بناء: `index.html`.

- `js/scene.js` محرّك المشهد (كل إطار دالة في الزمن، فيتطابق العرض والفيديو)
- `js/cert.js` تصميم الشهادة وتوزيع النصوص
- `js/phrases.js` أنواع التكريم، ومكتبة العبارات، وطلب الذكاء الاصطناعي
- `js/stage.js` العرض الحي، `js/sound.js` الأصوات
- `js/export.js` تصدير PNG وPDF وMP4
- `js/account.js` الحسابات (Supabase Auth)، `js/store.js` الحفظ السحابي والمزامنة، `js/app.js` لوحة المعلمة
- `api/config.js` يعطي الصفحة العنوان والمفتاح العلني، `api/phrases.js` يطلب العبارات من Claude بمفتاح يبقى في الخادم
- `supabase/schema.sql` الجداول وقواعد العزل (RLS)

الإعداد والنشر: `SETUP.md`.

الأعمال لا تُحفظ في المتصفح؛ يُحفظ فيه رمز جلسة الدخول فقط. ولا تُرسل أسماء الطالبات إلى الذكاء الاصطناعي.

الاختبار محلياً على خدمات Supabase الرسمية (يحتاج Docker وPlaywright):

    npm install && npm run stack
    npm run dev                  # http://localhost:8130
    npm run test:isolation       # محاولات وصول مباشرة بين حسابين
    node tests/e2e.js            # سيناريو المعلمتين من المتصفح
    bash tests/stack.sh stop

الخطوط (Amiri وAref Ruqaa وReem Kufi وTajawal) برخصة SIL OFL، و`mp4-muxer` و`supabase-js` برخصة MIT.
