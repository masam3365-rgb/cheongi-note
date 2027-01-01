/**
 * HTML 품질 게이트. PDF 없이 공통 상담 오류를 찾는다.
 */
import { createReading } from "../src/lib/reading.js";
import { generateProductReportHtml } from "../src/lib/productReportHtml.js";
import { inspectReportHtml } from "../src/lib/reportQualityGate.js";
import { FLAGS, personas } from "./lib/qaPersonas79.mjs";

const rows = [];
for (const p of personas()) {
  const year = Number(p.product.analysisYear || FLAGS.analysisYear);
  let reading;
  try {
    reading = createReading(p.form, { analysisYear: year });
  } catch (err) {
    rows.push({ id: p.id, ok: false, findings: [{ id: "create", note: String(err) }] });
    continue;
  }
  let html;
  try {
    html = generateProductReportHtml(reading, { ...FLAGS, analysisYear: year, ...p.product });
  } catch (err) {
    rows.push({ id: p.id, label: p.label, ok: false, findings: [{ id: "html", note: String(err.message || err) }] });
    continue;
  }
  const r = inspectReportHtml(html, {
    reading,
    form: p.form,
    ...p.product,
    analysisYear: year,
    concern: p.form.concern,
  });
  rows.push({ id: p.id, label: p.label, ok: r.ok, pages: r.pages, findings: r.findings, wealthG: r.wealthG, scoreG: r.scoreG });
}

const fail = rows.filter((r) => !r.ok);
console.log(
  JSON.stringify(
    {
      total: rows.length,
      fail: fail.length,
      failIds: fail.map((f) => f.id),
      details: fail.map((f) => ({ id: f.id, findings: f.findings })),
      pages: Object.fromEntries(rows.map((r) => [r.id, r.pages])),
    },
    null,
    2,
  ),
);
if (fail.length) process.exit(1);
