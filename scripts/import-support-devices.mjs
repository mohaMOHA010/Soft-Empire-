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

const rows = JSON.parse(
  readFileSync(new URL("../src/data/support-devices-seed.json", import.meta.url), "utf8")
);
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
      console.error(
        `  محاولة ${attempt}: HTTP ${response.status} ${JSON.stringify(data).slice(0, 200)}`
      );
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
