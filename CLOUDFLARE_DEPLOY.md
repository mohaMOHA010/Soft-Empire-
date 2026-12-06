# دليل تشغيل ونشر منصة Soft Empire على استضافة Cloudflare

تم تجهيز المشروع للعمل على **Cloudflare Pages** (مع دعم **Cloudflare Pages Functions** و**Wrangler**).

---

## 1. إعدادات البناء على Cloudflare Pages

عند ربط المستودع (GitHub / GitLab) بلوحة تحكم **Cloudflare Dashboard > Workers & Pages > Create > Pages**:

- **Framework preset:** `Vite`
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Node.js version (Environment variable):** `NODE_VERSION = 22`

أو عبر سطر الأوامر مباشرة:

```bash
npm run deploy:cf
```

---

## 2. ربط الخادم الخلفي وقاعدة البيانات (`/api/*`)

لأن الخادم الخلفي (`server.ts`) يعتمد على Node.js وPostgreSQL وFirebase Admin، تتوفر طريقتان للربط مع Cloudflare Pages:

### الخيار الأول (الموصى به — عبر Cloudflare Pages Functions على نفس الدومين)
يحتوي المشروع على دالة جاهزة في `functions/api/[[path]].ts` و`functions/sitemap.xml.ts`.
في إعدادات مشروعك على Cloudflare Pages:
**Settings > Environment variables** أضف المتغير التالي (لكل من Production و Preview):

- `BACKEND_API_URL` = رابط خادم Node.js الخاص بك (مثال: `https://your-backend-service.run.app` بدون `/` في النهاية).

بهذه الطريقة يتم تمرير جميع طلبات `/api/*` و`/sitemap.xml` عبر شبكة Cloudflare على نفس الدومين دون مشاكل CORS.

### الخيار الثاني (الربط المباشر من المتصفح عبر `VITE_API_BASE_URL`)
إذا أردت أن يتصل المتصفح بالخادم الخلفي مباشرة:
1. أضف `VITE_API_BASE_URL` = رابط الخادم الخلفي في **Environment variables** على Cloudflare Pages قبل البناء.
2. الخادم الخلفي (`server.ts`) مهيأ بالفعل لقبول نطاقات `*.pages.dev` و`*.workers.dev` تلقائياً، ويمكنك إضافة دومينك المخصص عبر متغير `CORS_ORIGIN` على الخادم الخلفي (مثال: `https://soft-empire.com,https://www.soft-empire.com`).

---

## 3. خطوة مهمة لتسجيل الدخول (Firebase Auth)

لكي يعمل تسجيل الدخول بحساب Google على نطاق Cloudflare الخاص بك:
1. افتح **Firebase Console > Authentication > Settings > Authorized domains**.
2. أضف نطاق Cloudflare Pages الخاص بك (مثل `soft-empire.pages.dev` والدومين المخصص إن وُجد).
