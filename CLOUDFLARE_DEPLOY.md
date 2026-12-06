# دليل تشغيل ونشر منصة Soft Empire على استضافة Cloudflare

تم تجهيز المشروع للعمل مباشرة على **Cloudflare Workers + Static Assets** عبر أمر النشر الافتراضي `npx wrangler deploy`.

---

## 1. إعدادات البناء والنشر في لوحة Cloudflare

- **Build command:** `npm run build` (أو `bun run build`)
- **Deploy command:** `npx wrangler deploy`
- **مجلد الإخراج:** `dist` (مضبوط تلقائياً في `wrangler.toml`)

أو للنشر من جهازك مباشرة:

```bash
npm run deploy:cf
```

---

## 2. ربط الخادم الخلفي وقاعدة البيانات (`/api/*`)

لأن الخادم الخلفي (`server.ts`) يعتمد على Node.js وPostgreSQL وFirebase Admin، تتوفر طريقتان للربط:

### الخيار الأول (الموصى به — عبر `worker.ts` على نفس الدومين)
في لوحة Cloudflare > مشروعك > **Settings > Variables and Secrets**، أضف المتغير التالي:

- `BACKEND_API_URL` = رابط خادم Node.js الخاص بك (مثال: `https://your-backend-service.run.app` بدون `/` في النهاية).

سيقوم ملف `worker.ts` بتمرير طلبات `/api/*` و`/sitemap.xml` تلقائياً إلى الخادم الخلفي على نفس الدومين، وتقديم باقي الصفحات من `dist` عبر شبكة Cloudflare.

### الخيار الثاني (الربط المباشر من المتصفح عبر `VITE_API_BASE_URL`)
1. أضف `VITE_API_BASE_URL` = رابط الخادم الخلفي في **Build variables** قبل البناء.
2. الخادم الخلفي (`server.ts`) مهيأ بالفعل لقبول نطاقات `*.workers.dev` و`*.pages.dev` تلقائياً، ويمكنك إضافة دومينك المخصص عبر متغير `CORS_ORIGIN`.

---

## 3. خطوة مهمة لتسجيل الدخول (Firebase Auth)

لكي يعمل تسجيل الدخول بحساب Google على نطاق Cloudflare الخاص بك:
1. افتح **Firebase Console > Authentication > Settings > Authorized domains**.
2. أضف نطاق Cloudflare الخاص بك (مثل `soft-empire.<subdomain>.workers.dev` والدومين المخصص إن وُجد).
