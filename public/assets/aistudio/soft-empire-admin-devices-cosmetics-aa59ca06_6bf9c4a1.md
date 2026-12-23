# شاشة إدارة الأجهزة: توقيت القاهرة + أسماء عربية + عدّاد الكتالوج

## الخلاصة

تلاتة إصلاحات صغيرة في ملف واحد بس: `src/pages/AdminSupportedDevicesPage.tsx`. مفيش تغيير في السيرفر، مفيش تغيير في الداتا، مفيش نشر مني.

| # | الإصلاح | بيعالج |
| --- | --- | --- |
| ١ | التوقيت في سجل التعديلات بتوقيت القاهرة مع كلمة «بتوقيت القاهرة» | السجل بيعرض UTC، فإجراء الساعة 12:14 بيبان 10:14 |
| ٢ | أسماء الإجراءات بالعربي: إضافة / تعديل / حذف / استيراد | السجل بيكتب create / update / delete / import |
| ٣ | عدّاد الهيدر = حجم الكتالوج، وعدد النتايج جنب مربع البحث | الهيدر بيقلّ لما تبحث، فيبان كأن الأجهزة نقصت |

---

## ١) التوقيت بتوقيت القاهرة

**أ) فوق المكوّن (تحت `EMPTY_FORM` أو بعد `INPUT_CLASS`) ضيف الاتنين دول:**

```tsx
const CAIRO_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Cairo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function formatCairoTime(value: string): string {
  const raw = String(value || "").trim();
  if (!raw) return "";
  // التواريخ بتيجي من D1 بصيغة ISO فيها Z؛ لو مفيش منطقة زمنية بنفترض UTC
  const hasZone = /Z$|[+-]\d{2}:?\d{2}$/.test(raw);
  const date = new Date(hasZone ? raw : `${raw.replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) return raw;
  return CAIRO_FORMATTER.format(date);
}
```

`en-GB` مقصودة: بتطلع أرقام لاتينية (`23/12/2026, 12:14`) زي باقي الشاشة، مش أرقام عربية-هندية زي `ar-EG`.

**ب) في سجل التعديلات، بدّل السطر اللي بيعرض الوقت:**

من:
```tsx
<span className="font-mono" dir="ltr">{entry.created_at.slice(0, 16).replace("T", " ")}</span>
```

لـ:
```tsx
<span className="font-mono" dir="ltr">{formatCairoTime(entry.created_at)}</span>
```

**ج) وفي عنوان السجل، بدّل:**

من:
```tsx
<span>سجل التعديلات</span>
```

لـ:
```tsx
<span>سجل التعديلات</span>
<span className="text-[10px] font-normal text-[var(--text-faint)]">بتوقيت القاهرة</span>
```

كده الرقم مش ممكن يتقرأ غلط، سواء في الشاشة أو في سكرين شوت يتبعت لحد.

---

## ٢) أسماء الإجراءات بالعربي

**أ) ضيف الخريطة والدالة جنب `formatCairoTime`:**

```tsx
const ACTION_LABELS: Record<string, string> = {
  create: "إضافة",
  update: "تعديل",
  delete: "حذف",
  import: "استيراد",
};

function actionLabel(action: string): string {
  const raw = String(action || "");
  const key = raw.replace(/^support\./, "").toLowerCase();
  return ACTION_LABELS[key] || raw.replace("support.", "");
}
```

**ب) وفي السجل، بدّل:**

من:
```tsx
<span>{entry.action.replace("support.", "")}</span>
```

لـ:
```tsx
<span title={entry.action}>{actionLabel(entry.action)}</span>
```

القيمة الخام (`support.create` …) لسه موجودة في `title` وفي الـAPI زي ما هي، فأي فلترة أو تقرير بيعتمد عليها مش هيتأثر.

---

## ٣) عدّاد الهيدر = حجم الكتالوج

**أ) ضيف state جديد جنب باقي الـstate في أول المكوّن:**

```tsx
const [catalogueTotal, setCatalogueTotal] = useState(0);
```

**ب) عدّل الـfetch بتاع العمليات عشان يجيب الإجمالي كمان** — النداء ده أصلاً بيروح للـAPI العام من غير أي فلتر، فـ`total` فيه = حجم الكتالوج كله:

من:
```tsx
fetch("/api/support/devices?limit=1", { credentials: "include", signal: controller.signal })
  .then((response) => (response.ok ? response.json() : null))
  .then((data) => setOperations(Array.isArray(data?.filters?.operations) ? data.filters.operations : []))
  .catch(() => undefined);
```

لـ:
```tsx
fetch("/api/support/devices?limit=1", { credentials: "include", signal: controller.signal })
  .then((response) => (response.ok ? response.json() : null))
  .then((data) => {
    setOperations(Array.isArray(data?.filters?.operations) ? data.filters.operations : []);
    setCatalogueTotal(Number(data?.total || 0));
  })
  .catch(() => undefined);
```

**ج) في الهيدر، بدّل:**

من:
```tsx
<p className="mt-1 text-sm text-[var(--text-muted)]">
  كل تعديل هنا بيظهر في الصفحة العامة فورًا. الأجهزة: {total.toLocaleString("en-US")}
</p>
```

لـ:
```tsx
<p className="mt-1 text-sm text-[var(--text-muted)]">
  كل تعديل هنا بيظهر في الصفحة العامة فورًا. الأجهزة:{" "}
  {(catalogueTotal || total).toLocaleString("en-US")}
</p>
```

**د) وجنب مربع البحث، ضيف عدّاد النتايج** — في السكشن اللي فيه `input` البحث، بعد الـ`input` مباشرة:

```tsx
<span className="shrink-0 self-center text-xs font-semibold text-[var(--text-muted)]">
  النتائج: {total.toLocaleString("en-US")}
</span>
```

كده رقمين واضحين: الكتالوج في الهيدر، ونتايج البحث جنب البحث نفسه.

---

## ٤) التحقق

**محليًا قبل الرفع:**
1. `npm run build` و`npx tsc --noEmit` من غير أخطاء.
2. `/admin/supported-devices` بيفتح، والهيدر بيقول **3,589** (الرقم الحالي بعد حذف صف PLEASE).
3. ابحث `samsung`: الهيدر بيفضل **3,589**، وجنب مربع البحث بيقول **النتائج: 515**.
4. امسح البحث، افتح «تعديل» على أي جهاز، اكتب أي حرف في «ملاحظات داخلية» واحفظ: سجل التعديلات بيظهر بسطر **تعديل**، والوقت مطابق لساعتك، وفوق السجل كلمة **بتوقيت القاهرة**.
5. امسح الحرف واحفظ تاني، وتأكد إن الإجمالي رجع 3,589 زي ما كان.

> **ملاحظة مهمة:** الأجهزة اللي جت من الاستيراد مالهاش سطور في سجل التعديلات. الاستيراد بيكتب سطر تدقيق واحد باسم `support.import` على مستوى الدفعة، مش سطر لكل جهاز. فالسجل هيفضل فاضي لأي جهاز مستورد لحد أول تعديل من الشاشة. لو عايز سطر «إضافة» لكل جهاز مستورد، ده تغيير في السيرفر وباتش لوحده.

**على الموقع بعد الرفع (3 خطوات):**
1. افتح `/admin/supported-devices` وابحث `samsung` → الهيدر 3,589 وجنب البحث 515.
2. افتح تعديل أي جهاز، اكتب أي حرف في الملاحظات واحفظ → السطر الجديد مكتوب **تعديل**، والوقت مطابق لساعتك، وفوق السجل «بتوقيت القاهرة».
3. امسح الحرف واحفظ تاني، وتأكد إن الإجمالي 3,589 زي ما كان.

---

## اللي مش في الباتش

- مفيش أي تغيير في السيرفر أو الداتا أو الـAPI.
- مفيش لمس للصفحة العامة ولا للـsitemap.
- شاشة `/admin/audit` العامة (لو موجودة عندك) مش جزء من الملف ده — لو عايز نفس التوقيت والأسماء العربية فيها، قولي وأعملها بنفس الدالتين.
