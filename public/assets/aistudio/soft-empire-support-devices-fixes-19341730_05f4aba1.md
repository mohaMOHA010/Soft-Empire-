# إصلاحات مكتشف الأجهزة + مستورد آمن

## الخلاصة

أربع إصلاحات، كلها كود ومفيش أي تغيير في الداتا ومفيش نشر مني:

| # | الإصلاح | الملف | بيعالج |
| --- | --- | --- | --- |
| ١ | تنظيف الأكواد من التكرار | `src/worker/supportD1.ts` | كود مكرر في البطاقة (Asus ROG Phone 5: ZS673KS مرتين) |
| ٢ | عدّاد الهيدر + المسافات | `src/pages/SupportedDevicesPage.tsx` | «152جهاز» ملزوقة، «إزالة حساب جوجل (FRP)150»، والهيدر بيقول 0 لو البحث ملقاش حاجة |
| ٣ | جهاز من غير عمليات | `SupportedDevicesPage.tsx` + `AdminSupportedDevicesPage.tsx` | بطاقة فاضية من غير أي زرار = طريق مسدود |
| ٤ | استيراد مش بيكرر | `src/worker/supportD1.ts` + `scripts/import-support-devices.mjs` | إعادة المحاولة بتعمل صفوف مكررة، والدفعات الكبيرة بتقطع |
| ٥ | شارة الأداة على كل بطاقة | `src/pages/SupportedDevicesPage.tsx` | البطاقة مش بتقول الجهاز مدعوم على أي أداة، ومفيش لينك لصفحة الأداة في الكتالوج |

---

## سؤال: الـWorker اللي لايف دلوقتي هو النسخة المُجمَّعة (batched) ولا اللي كسرت الحد؟

**اللي لايف هو النسخة المُجمَّعة.** نزّلت سكريبت الـWorker الشغال الساعة 01:10 القاهرة (788,473 بايت) ولقيته فيه:

- `db.batch` متكرر **39 مرة**.
- `runBatched(db, statements)` بـ`BATCH_STMT_LIMIT = 200` — بيقسّم الـstatements مجموعات 200 وكل مجموعة `db.batch` واحد.
- معالج `/api/admin/support/devices/import` بيبني كل الـstatements الأول وبعدين `await runBatched(db, statements)` — يعني طلب واحد = عدد قليل جدًا من الـsubrequests.
- `mode=replace` بيمسح الجداول التلاتة في `db.batch` واحد.

**والدليل إن الفشل حصل على الكود القديم:** آخر صف وصل هو رقم 152 في ترتيب الملف، وهو `Hisense KingKong 6` — الصف موجود في القاعدة بأكواده وعملياته فاضية، مع إن `rawFunctions` بتاعته موجودة (`Erase FRP 7`, `Factory Reset 7`). ده معناه إن الطلب مات بعد كتابة صف الجهاز وقبل كتابة الأكواد والعمليات — بالظبط نص الدفعة. الكود القديم كان بينفّذ حوالي 6.7 استعلام لكل صف، فـ300 صف = حوالي 2000 subrequest، والحد 1000.

**سطر واحد تتأكد بيه من الداشبورد:** Cloudflare → Workers & Pages → `soft-empire` → تبويب **Deployments** → الصف الأول المعلَّم **Active** هو اللي شغال، ووقته لازم يكون **2026-12-22 23:05 UTC** (01:05 القاهرة) — بعد فشل الاستيراد (00:59) بـ6 دقايق. لو الصف الأول وقته 22:18 UTC يبقى الشغال هو القديم. ونفس القائمة من التيرمنال: `npx wrangler deployments list`.

> ملاحظة: الاستيراد لسه ما اتعملش، والقاعدة فيها 152 صف بس. الإصلاحات دي متعتمدش على الاستيراد، لكن الصفوف الـ152 هتفضل ناقصة لحد ما تشغّل الاستيراد بـ`mode=replace` (اللي بيمسحهم ويكتب الـ3,590 من الأول).

---

## ١) إصلاح الأكواد المكرّرة — `src/worker/supportD1.ts`

**السبب:** بعض صفوف بيانات صاحبك فيها أكواد متعددة في قيمة واحدة زي `ZS673KS | ZS673KS` أو `5008Y | 5008T`. الكود الحالي بيقسّم النص على الفاصلة **بس لو الدخل نص**؛ لو الدخل array بيسيب كل عنصر زي ما هو. فيتخزن الكود كله كقيمة واحدة فيها `|`، ولما بيتقرأ بيتقسّم على `|` فيطلع كودين. **392 صف** في ملف البيانات فيهم `|` جوه قيمة كود.

**أ) بدّل دالة `normalizeCodes` بالكاملة:**

```ts
function normalizeCodes(input: unknown): string[] {
  const parts: unknown[] = Array.isArray(input) ? input : [input];
  const pieces: string[] = [];
  for (const part of parts) {
    String(part ?? "")
      .split(/[,|;]/)
      .forEach((piece) => pieces.push(piece));
  }
  return Array.from(
    new Set(
      pieces
        .map((code) => String(code || "").trim().toUpperCase().slice(0, 48))
        .filter((code) => code.length > 0)
    )
  ).slice(0, 12);
}
```

**ب) وفي `mapDeviceRow` بدّل سطري `codes` و`operations` بالاتنين دول:**

```ts
codes: Array.from(
  new Set(String(row.codes || "").split("|").map((code) => code.trim()).filter(Boolean))
),
operations: Array.from(
  new Set(String(row.ops || "").split("|").map((operation) => operation.trim()).filter(Boolean))
),
```

ده لوحده بيصلّح العرض فورًا للصفوف الموجودة، من غير أي إعادة استيراد. الجزء (أ) بيمنع تكرارها في الداتا من أول استيراد نظيف.

---

## ٢) عدّاد الهيدر والمسافات — `src/pages/SupportedDevicesPage.tsx`

**المشكلتين:** الهيدر بيعرض `total` (عدد نتايج البحث) بدل حجم الكتالوج، فبحث من غير نتايج بيكتب «0 جهاز» ويوحي إن الصفحة فاضية. والمسافة بين الرقم وكلمة «جهاز»، وبين اسم الفلتر وعدده، مش ظاهرة في الـbuild (`mr-1.5` و`mr-1` مش بيتحسبوا صح جوه الـspan).

**أ) فوق `return` ضيف السطر ده (بعد `hasFilters`):**

```tsx
const catalogueTotal = brands.reduce((sum, entry) => sum + entry.count, 0) || total;
```

`filters.brands` بترجع كل الماركات المنشورة دايمًا (مش متأثرة بالبحث ولا بالفلتر)، فمجموعها = حجم الكتالوج بالظبط.

**ب) بدّل بلوك العدّاد في الهيدر (اللي جواه «أجهزة في القائمة») بالكامل:**

```tsx
<div className="shrink-0 space-y-1 text-right sm:text-left">
  <span className="block text-xs text-[var(--on-dark-muted)]">أجهزة في القائمة</span>
  <span className="flex items-baseline justify-end gap-1.5 sm:justify-start">
    <span className="font-mono text-2xl font-extrabold tabular-nums text-[var(--accent)]">
      {catalogueTotal.toLocaleString("en-US")}
    </span>
    <span className="text-xs font-semibold text-[var(--on-dark-muted)]">جهاز</span>
  </span>
</div>
```

**ج) وفي شرايح الفلاتر، بدّل `children` بتاعة الزرار (اللي فيها `entry.labelAr` و`entry.count`) بالآتي، وضيف `inline-flex items-center gap-1.5` على `className` بتاع الزرار:**

```tsx
<button
  key={entry.key}
  type="button"
  onClick={() => {
    setOperation(entry.key);
    setPage(1);
  }}
  className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
    operation === entry.key
      ? "border-[var(--brand)] bg-[var(--surface-muted)] text-[var(--link-and-active)]"
      : "border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--brand)] hover:text-[var(--ink)]"
  }`}
>
  <span>{entry.labelAr}</span>
  <span className="font-mono text-[10px] text-[var(--text-faint)]">{entry.count.toLocaleString("en-US")}</span>
</button>
```

ونفس الحاجة في زرار «كل المشاكل» لو عايزه متساوي معاهم (مش ضروري).

---

## ٣) جهاز من غير عمليات — مش طريق مسدود

**أ) في `SupportedDevicesPage.tsx`** ضيف الدالة دي فوق المكوّن (بعد `WHATSAPP_NUMBER`):

```tsx
function deviceWhatsAppHref(item: { brand: string; modelName: string; codes: string[] }) {
  const text = [
    "مرحبًا، عايز أعرف العمليات المدعومة للجهاز ده:",
    `${item.brand} ${item.modelName}`,
    item.codes.length ? `الكود: ${item.codes.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join(" — ");
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}
```

وبدّل زرار «اطلب الخدمة» في البطاقة بالبلوك ده:

```tsx
{item.operations.length === 0 ? (
  <a
    href={deviceWhatsAppHref(item)}
    target="_blank"
    rel="noopener noreferrer"
    className="mt-auto inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[var(--brand)] bg-[var(--bg)] px-4 text-sm font-bold text-[var(--link-and-active)]"
  >
    <MessageCircle className="h-4 w-4" aria-hidden="true" />
    <span>اسأل عن الجهاز ده</span>
  </a>
) : (
  <button
    type="button"
    onClick={() => {
      const first = item.operations
        .map((key) => operations.find((entry) => entry.key === key)?.categorySlug)
        .find((slug) => Boolean(slug));
      onNavigate(first ? `/services/${first}` : "/services");
    }}
    className="mt-auto inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-bold text-[var(--on-dark)] hover:bg-[var(--brand-hover)]"
  >
    اطلب الخدمة
  </button>
)}
```

(`MessageCircle` مستورد عندك بالفعل.)

**ب) في `AdminSupportedDevicesPage.tsx`** بدّل خلية «العمليات» (اللي بتعرض `device.operations.length`) بالآتي، عشان الصفوف الناقصة تبان له وهو بيراجع:

```tsx
<td className="px-4 py-3">
  {device.operations.length === 0 ? (
    <span className="rounded-lg border border-[var(--warning-border)] bg-[var(--warning-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--warning)]">
      بدون عمليات
    </span>
  ) : (
    <span className="font-mono text-[11px] text-[var(--text-muted)]">{device.operations.length}</span>
  )}
</td>
```

**ملاحظة:** الصف الوحيد اللي فيه المشكلة دلوقتي (`Hisense KingKong 6`) هيتصلّح لوحده مع الاستيراد النظيف، لأن أكواده وعملياته موجودة في ملف البيانات. التغيير ده عشان مايبقاش فيه صف تاني يوصل لطريق مسدود.

---

## ٤) استيراد مش بيكرر — `src/worker/supportD1.ts`

المشكلة دلوقتي: `mode=merge` بيعمل صف جديد لكل صف في الملف، والـ`slug` جواه أول 6 حروف من `id` عشوائي، فإعادة المحاولة بتعمل **صفوف مكررة** مش بس أبناء مكررين. الحل: قبل الكتابة، اعرف الموجود بالفعل وقفله.

**أ) في `ensureSupportSchema`، بعد باقي الـindexes، ضيف السطر ده:**

```ts
await db.prepare("CREATE INDEX IF NOT EXISTS idx_support_source ON support_devices(source, source_id)").run();
```

**ب) في معالج الاستيراد، بدّل من سطر `if (String(body.mode || "merge")...` لحد آخر لوب الـ`for` اللي بيجمع `statements` (قبل `statements.push(buildAuditStatement(...))`) بالبلوك ده:**

```ts
      const mode = String(body.mode || "merge").toLowerCase() === "replace" ? "replace" : "merge";
      if (mode === "replace") {
        await db.batch([
          db.prepare("DELETE FROM support_device_operations"),
          db.prepare("DELETE FROM support_device_codes"),
          db.prepare("DELETE FROM support_devices")
        ]);
      }

      // في merge بس: نعرف الصفوف اللي أصلها موجودة، باستعلام واحد لكل source
      const existingKeys = new Set<string>();
      if (mode === "merge") {
        const sources = Array.from(
          new Set(
            rows
              .map((row: any) => String(row?.source || "").trim())
              .filter((value: string) => value.length > 0)
          )
        );
        for (const source of sources) {
          const existing = await db
            .prepare("SELECT source_id FROM support_devices WHERE source = ?")
            .bind(source)
            .all();
          for (const found of existing.results || []) {
            existingKeys.add(`${source}:${String(found.source_id || "")}`);
          }
        }
      }

      let created = 0;
      let skipped = 0;
      const statements: any[] = [];
      for (const row of rows) {
        const record = row && typeof row === "object" ? row : {};
        const sourceKey = `${String((record as any).source || "").trim()}:${String(
          (record as any).sourceId ?? (record as any).source_id ?? ""
        ).trim()}`;
        if (mode === "merge" && sourceKey !== ":" && existingKeys.has(sourceKey)) {
          skipped += 1;
          continue;
        }
        const built = buildInsertDeviceStatements(db, record);
        if (built) {
          created += 1;
          statements.push(...built.statements);
          if (sourceKey !== ":") existingKeys.add(sourceKey);
        } else {
          skipped += 1;
        }
      }
```

باقي المعالج زي ما هو (بيضيف سطر التدقيق ثم `await runBatched(db, statements)`). الفرق إن أي صف ليه `source` + `source_id` موجودين بالفعل بيتخطى بدل ما يتكرر، فالاستيراد بقى آمن يتعاد عليه 10 مرات.

**ج) لو مش عايز تعدّل السيرفر خالص:** استخدم `mode=replace` بس (بيمسح ويكتب من الأول)، ومتشغّلش `merge` أكتر من مرة على نفس الملف. الإصلاح (ب) أحسن عشان يبقى عندك استيراد جزئي قابل للتكرار.

---

## ٥) شارة الأداة على كل بطاقة — `src/pages/SupportedDevicesPage.tsx`

**البيانات:** كل صف بيرجّع `tool` من الـAPI. في الـ3,590 صف اللي على الموقع: `unlocktool` في 3,511 صف و`umt` في 79 صف. مفيش أي أداة تانية في الداتا.

**الكتالوج (اتأكدت منه على الموقع نفسه، مش من الـAPI):** كل أداة ليها خدمات تفعيل في قسم «التفعيل والكريديت» (`software-tools` = `sectionId: 11` في خريطة السلاچز بتاعت المتجر). والوصول لخدمات أداة بعينها بيتم بالرابط `/services?section=11&q=<اسم الأداة>`، لأن الراوتر بيقرأ `section` و`q` على مسار `/services` (مسار `/services/<slug>` بيتجاهل `q`).

| مفتاح الأداة في الداتا | الأجهزة | الاسم في الكتالوج | الصفحة | الأسعار اللي بتظهر على الصفحة |
| --- | --- | --- | --- | --- |
| `unlocktool` | 3,511 | UnlockTool | `/services?section=11&q=UnlockTool` | 1,003.00 (3 شهور) · 1,474.41 (6 شهور) · 2,418.41 (سنة) ج.م — 3 خدمات |
| `umt` | 79 | UMT | `/services?section=11&q=UMT` | 1,144.60 (BOX/Dongle سنة) · 625.99 (EMMC & HST ISP) · 4,142.39 (NCK/AVB Ultimate Huawei) ج.م — 4 خدمات |
| `chimera` | 0 (مش في الداتا) | Chimera Tool | `/services?section=11&q=Chimera` | 7.08 (Credits) · 5,752.50 (Basic) · 8,555.00 (Professional) · 10,826.50 (Premium) ج.م — 4 خدمات |

الأرقام دي هي اللي بتظهر للعميل على صفحة المتجر بالجنيه. **مش** نفس `priceEgp` اللي بيرجّعه `/api/store/services` (مثلاً UnlockTool 3 شهور `priceEgp` = 980 لكن المعروض 1,003.00)، فمتعتمدش على قيمة الـAPI في أي حاجة بتظهر للعميل، ومتحطّش سعر على بطاقة الجهاز خالص.

**أ) فوق المكوّن (بعد `WHATSAPP_NUMBER`) ضيف الخريطة والدالة:**

```tsx
// sectionId 11 = «التفعيل والكريديت» في خريطة سلاچز المتجر
const TOOL_META: Record<string, { label: string; page: string }> = {
  unlocktool: { label: "UnlockTool", page: "/services?section=11&q=UnlockTool" },
  umt: { label: "UMT", page: "/services?section=11&q=UMT" },
  chimera: { label: "Chimera Tool", page: "/services?section=11&q=Chimera" },
  tft: { label: "TFT Unlock Tool", page: "/services?section=11&q=TFT" },
  hydra: { label: "Hydra Tool", page: "/services?section=11&q=Hydra" },
  cm2: { label: "Infinity CM2", page: "/services?section=11&q=CM2" },
  octoplus: { label: "Octoplus", page: "/services?section=11&q=Octoplus" },
  z3x: { label: "Z3X", page: "/services?section=11&q=Z3X" },
};

function toolMeta(key: string): { label: string; page: string } {
  const raw = String(key || "").trim();
  if (!raw) return { label: "", page: "" };
  const known = TOOL_META[raw.toLowerCase()];
  if (known) return known;
  // أداة جديدة مش في الخريطة: اسمها بحرف كبير أول، ومن غير لينك لحد ما تتأكد إن ليها صفحة
  return { label: raw.charAt(0).toUpperCase() + raw.slice(1), page: "" };
}
```

الأسماء مأخوذة من الكتالوج نفسه (`UnlockTool`، `UMT`، `Chimera Tool`)، فأي عميل شاف المتجر هيشوف نفس الاسم على البطاقة. وأي مفتاح جديد مش في الخريطة بيظهر بحرف كبير أول ومن غير لينك، عشان مفيش زرار بيودّي على صفحة مش موجودة.

**ب) في البطاقة، بعد بلوك الاسم (`<div className="space-y-1">` اللي فيه الماركة و`h2`) ضيف الشارة دي:**

```tsx
{toolMeta(item.tool).label && (
  toolMeta(item.tool).page ? (
    <button
      type="button"
      onClick={() => onNavigate(toolMeta(item.tool).page)}
      className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 self-start rounded-lg border border-[var(--brand)] bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-bold text-[var(--link-and-active)] hover:underline"
    >
      <Wrench className="h-3 w-3" aria-hidden="true" />
      <span>مدعوم على {toolMeta(item.tool).label}</span>
    </button>
  ) : (
    <span className="inline-flex min-h-[32px] items-center gap-1.5 self-start rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-muted)]">
      <Wrench className="h-3 w-3" aria-hidden="true" />
      <span>مدعوم على {toolMeta(item.tool).label}</span>
    </span>
  )
)}
```

وضيف `Wrench` لقائمة الاستيراد من `lucide-react` في أول الملف.

**ج) زرار البطاقة: بيودّي على خدمات الأداة نفسها، وإلا يفضل زي ما هو (قسم العملية):**

```tsx
<button
  type="button"
  onClick={() => {
    const toolPage = toolMeta(item.tool).page;
    if (toolPage) {
      onNavigate(toolPage);
      return;
    }
    const first = item.operations
      .map((key) => operations.find((entry) => entry.key === key)?.categorySlug)
      .find((slug) => Boolean(slug));
    onNavigate(first ? `/services/${first}` : "/services");
  }}
  className="mt-auto inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 text-sm font-bold text-[var(--on-dark)] hover:bg-[var(--brand-hover)]"
>
  {toolMeta(item.tool).page ? `اطلب تفعيل ${toolMeta(item.tool).label}` : "اطلب الخدمة"}
</button>
```

ولو طبّقت إصلاح ٣ (زرار «اسأل عن الجهاز ده» للصفوف بدون عمليات)، خلي الشرط: الصف بدون عمليات **و** من غير صفحة أداة: `item.operations.length === 0 && !toolMeta(item.tool).page`.

**د) الأدوات اللي مالهاش صفحة:** مفيش أداة في الداتا الحالية بدون صفحة — `unlocktool` و`umt` الاتنين ليهم خدمات تفعيل على المتجر. الاحتياط الوحيد لأي مفتاح جديد يظهر في الداتا بعدين: بيظهر بالاسم من غير لينك، ولازم تضيفه في `TOOL_META` بعد ما تتأكد من صفحته.

**هـ) الحدود:** الشارة عن الأداة بس. مفيش سعر على البطاقة، مفيش سعر لكل عملية، ومفيش صفحة خدمة جديدة. الاسم على البطاقة = الاسم في الكتالوج، والزرار بيوصل لخدمات نفس الأداة، مش لقسم عام.

---

## ٦) سكربت الاستيراد الجديد — `scripts/import-support-devices.mjs`

استبدل الملف كله بالده. الفروق: دفعات **100**، أول دفعة `replace` والباقي `merge`، إعادة محاولة 3 مرات بانتظار متزايد، وتحقق نهائي يقارن الأعداد المتوقعة من ملف البيانات نفسه.

```js
// node scripts/import-support-devices.mjs
import { readFileSync } from "node:fs";

const SITE = process.env.SITE || "https://soft-empire.samehelsayed974.workers.dev";
const TOKEN = process.env.ADMIN_SETUP_TOKEN || "";
const BATCH = 100;
const RETRIES = 3;

if (!TOKEN) {
  console.error("لازم ADMIN_SETUP_TOKEN في البيئة");
  process.exit(1);
}

const rows = JSON.parse(readFileSync(new URL("../src/data/support-devices-seed.json", import.meta.url), "utf8"));
const expectedBrands = new Map();
for (const row of rows) expectedBrands.set(row.brand, (expectedBrands.get(row.brand) || 0) + 1);
console.log(`صفوف في الملف: ${rows.length} · ماركات: ${expectedBrands.size}`);

async function post(batch, mode) {
  for (let attempt = 1; attempt <= RETRIES; attempt += 1) {
    try {
      const response = await fetch(`${SITE}/api/admin/support/devices/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${TOKEN}` },
        body: JSON.stringify({ mode, rows: batch }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) return data;
      const retryable = response.status === 429 || response.status >= 500;
      console.error(`  محاولة ${attempt}: HTTP ${response.status} ${JSON.stringify(data).slice(0, 200)}`);
      if (!retryable || attempt === RETRIES) throw new Error(`فشل: HTTP ${response.status}`);
    } catch (error) {
      if (attempt === RETRIES) throw error;
      console.error(`  محاولة ${attempt}: ${error instanceof Error ? error.message : error}`);
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 3000));
  }
  throw new Error("unreachable");
}

let created = 0;
let skipped = 0;
for (let index = 0; index < rows.length; index += BATCH) {
  const batch = rows.slice(index, index + BATCH);
  const mode = index === 0 ? "replace" : "merge";
  const data = await post(batch, mode);
  created += Number(data.created || 0);
  skipped += Number(data.skipped || 0);
  console.log(
    `  ${Math.min(index + BATCH, rows.length)}/${rows.length} — created ${created} · skipped ${skipped}`
  );
}

const check = await fetch(`${SITE}/api/support/devices?limit=1`).then((response) => response.json());
const liveBrands = new Map((check.filters?.brands || []).map((entry) => [entry.key, entry.count]));
const diffs = [];
for (const [brand, count] of expectedBrands) {
  const live = liveBrands.get(brand) || 0;
  if (live !== count) diffs.push(`${brand}: متوقع ${count} · موجود ${live}`);
}
console.log(`الإجمالي: ${check.total} · الماركات: ${liveBrands.size}`);
if (check.total !== rows.length || diffs.length > 0) {
  console.error("فيه فروق:");
  diffs.slice(0, 20).forEach((line) => console.error(`  ${line}`));
  process.exit(2);
}
console.log("تمام: كل الصفوف والماركات مطابقة.");
```

**التشغيل (من اللابتوب، مش من الموبايل):**

```bash
ADMIN_SETUP_TOKEN="<نفس السر>" node scripts/import-support-devices.mjs
```

36 طلب × ~100 صف. لو قطع في النص، شغّله تاني — هيعدّي الموجود ويكمّل الباقي (بعد إصلاح ٤-ب)، والسطر الأخير هيقول الفروق بالاسم.

---

## ٧) قائمة التحقق بعد الرفع

**الكود:**
1. `npm run build` و`npx tsc --noEmit` بيعدّوا من غير أخطاء.
2. `/supported-devices` بيفتح، والهيدر بيقول «3,590 جهاز» بعد الاستيراد، والرقم والكلمة بينهم مسافة على 390 بكسل وعلى الديسكتوب.
3. شرايح الفلاتر: مسافة بين «إزالة حساب جوجل (FRP)» و«3246».
4. بحث بـ`a20s`: الهيدر بيفضل 3,590 والعداد بيتغيّر للنتايج، والرسالة «الجهاز ده مش في القائمة» بتظهر بس لما فعلاً مفيش نتايج.

**شارة الأداة (390 بكسل + ديسكتوب):**
4أ. كل بطاقة فيها شارة «مدعوم على UnlockTool» تحت اسم الموديل، على سطر واحد مش متقطعة، ومش بتدفع باقي البطاقة لتحت.
4ب. الضغط على الشارة بيفتح `/services?section=11&q=UnlockTool` وبيظهر «إجمالي النتائج: 3 خدمة» كلهم UnlockTool، أول واحدة «UnlockTool | تفعيل جديد أو تجديد لمدة 3 شهور» بـ1,003.00 ج.م.
4ج. زرار البطاقة بيقول «اطلب تفعيل UnlockTool» وبيودّي نفس الصفحة (مش قسم عام).
4د. صف UMT (من الـ79 صف): الشارة «مدعوم على UMT» وهي لينك، وبيفتح `/services?section=11&q=UMT` بـ4 خدمات أولها «UMT BOX/ DONGL (1 Year) Activation [Instant]» بـ1,144.60 ج.م.
4هـ. مفيش أي سعر على البطاقة، ومفيش سعر لكل عملية. والاسم على البطاقة مطابق للاسم في المتجر حرفيًا.

**الاستيراد:**
5. السطر الأخير من السكربت: `الإجمالي: 3590 · الماركات: 86` و`تمام: كل الصفوف والماركات مطابقة.`
6. `curl -s "$SITE/api/support/devices?limit=1"` → `total: 3590`.
7. `curl -s "$SITE/api/support/devices?operation=icloud&limit=1"` → `total: 97`، و`?operation=frp` → `3246`، و`?operation=mi_account` → `184`.
8. `curl -s "$SITE/api/support/devices?q=a20s"` → صفين: `Samsung A20s` بكود `SM-A207F` و`SM-A207M`.
9. `curl -s "$SITE/api/support/devices?q=iphone%2011"` → 6 صفوف.
10. صف `Asus ROG Phone 5`: كود واحد بس `ZS673KS` (مش مرتين).
11. صف `Hisense KingKong 6`: ليه كود وعمليتين (`frp`, `format`) — مش فاضي.
12. تشغيل السكربت تاني (اختياري، للتأكد من إصلاح ٤): لازم يطلع `created 0 · skipped 3590` والإجمالي يفضل 3590 — مش 7180.

**الإدارة:**
13. `/admin/supported-devices` بيفتح، العدد 3,590، والبحث بيرجّع نتايج.
14. صف تجريبي بمسودة من غير عمليات: يظهر في الإدارة بشارة «بدون عمليات»، وفي الصفحة العامة (لو نُشر) بزرار «اسأل عن الجهاز ده» بيفتح واتساب بالماركة والموديل — وبعدين امسحه.

**الحدود اللي مش في الباتش ده:** الـsitemap (`/supported-devices` لسه مش فيه) بيتشحن في باتش منفصل، ومفيش أي تغيير في الداتا أو نشر في الملف ده.
