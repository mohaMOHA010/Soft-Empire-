// تشغيل مرة واحدة بعد الرفع:  ADMIN_SETUP_TOKEN="..." node scripts/import-support-devices.mjs
import { readFileSync } from "node:fs";

const SITE = process.env.SITE || "https://soft-empire.samehelsayed974.workers.dev";
const TOKEN = process.env.ADMIN_SETUP_TOKEN || "";
const BATCH = 300;

if (!TOKEN) {
  console.error("لازم ADMIN_SETUP_TOKEN في البيئة");
  process.exit(1);
}

const rows = JSON.parse(
  readFileSync(new URL("../src/data/support-devices-seed.json", import.meta.url), "utf8")
);
console.log(`صفوف في الملف: ${rows.length}`);

let created = 0;
let skipped = 0;
for (let index = 0; index < rows.length; index += BATCH) {
  const batch = rows.slice(index, index + BATCH);
  const mode = index === 0 ? "replace" : "merge";
  const response = await fetch(`${SITE}/api/admin/support/devices/import`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify({ mode, rows: batch }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error(`فشل عند الصف ${index}:`, response.status, data);
    process.exit(1);
  }
  created += Number(data.created || 0);
  skipped += Number(data.skipped || 0);
  console.log(
    `  ${Math.min(index + BATCH, rows.length)}/${rows.length} — created ${created}, skipped ${skipped}`
  );
}

const check = await fetch(`${SITE}/api/support/devices?limit=1`).then((r) => r.json());
console.log(`تم. الإجمالي في الموقع الآن: ${check.total} جهاز، ${check.filters.brands.length} ماركة`);
