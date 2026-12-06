# همسة لذاتي

تطبيق ويب قابل للتثبيت (PWA) لإدارة الحياة وفهمها: الزمن أولًا (شهري ← أسبوعي ← يومي)، وعشرة مجالات، وأجندة موحدة، ومصحف كامل بروايتي حفص وورش، وحفظ ومزامنة بين الأجهزة.

- التقنية: React 19 + Vite + TypeScript، وSupabase (Auth + Postgres + RLS + Storage)، وIndexedDB للعمل دون اتصال.
- التوثيق: [docs/PLAN.md](docs/PLAN.md) (خريطة الشاشات، البيانات، الرحلات، المراحل)، و[docs/STATUS.md](docs/STATUS.md) (ما اكتمل وما بقي ونتائج الاختبارات).

## التشغيل محليًا
```bash
npm install
cp .env.example .env.local   # ضعي VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY
npm run dev
npm test                     # 31 اختبارًا
```
بدون مفاتيح، تعرض الشاشة الأولى خيار «وضع الاختبار»، وفيه بيانات تجريبية على الجهاز فقط.

## إعداد Supabase (مرة واحدة)
1. أنشئي مشروعًا في supabase.com.
2. افتحي SQL Editor، والصقي محتوى `supabase/migrations/001_schema.sql` كاملًا، ثم شغّليه.
3. من Authentication ← URL Configuration: اجعلي **Site URL** رابط التطبيق المنشور، وأضيفيه أيضًا إلى Redirect URLs.
4. من Project Settings ← API: انسخي Project URL ومفتاح anon/publishable. **لا تستخدمي مفتاح service_role في الواجهة أبدًا.**

## النشر على Vercel
- اربطي المستودع بمشروع على Vercel (Framework: Vite، أمر البناء `npm run build`، مجلد الإخراج `dist`).
- أضيفي متغيرَي البيئة `VITE_SUPABASE_URL` و`VITE_SUPABASE_ANON_KEY`، ثم أعيدي النشر.
- التثبيت على الهاتف: افتحي الرابط في Safari، ثم «مشاركة»، ثم «إضافة إلى الشاشة الرئيسية». على أندرويد من Chrome: «تثبيت التطبيق».

## النسخ الاحتياطي والاستعادة
- **من التطبيق**: الإعدادات ← النسخ الاحتياطي ← تصدير (ملف JSON بكل البيانات). الاستعادة تضيف الناقص فقط ولا تكتب فوق الموجود.
- **من الخادم**: Supabase ← Database ← Backups (يومية في الخطط المدفوعة). يمكن أيضًا استخدام `pg_dump` برابط الاتصال.
- **المرفقات** في Storage bucket `attachments`، ولها نسخ احتياطي منفصل.

## الخصوصية
- كل جدول محمي بسياسة `user_id = auth.uid()`، والحذف الصلب ممنوع من الواجهة.
- اليوميات والصحة والدورة والمالية خاصة افتراضيًا.
- الاختبارات تستخدم قاعدة PGlite محلية وبيانات وهمية، ولا تلمس أي بيانات حقيقية.

## الإسناد
نص المصحف وخطوطه من مجمع الملك فهد لطباعة المصحف الشريف، عبر مجموعة بيانات [quran-text](https://github.com/quran-ws/quran-text) (CC BY 4.0).
