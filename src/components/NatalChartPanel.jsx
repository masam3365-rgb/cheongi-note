import { BRANCH_ELEMENT, STEM_ELEMENT } from "../lib/ganzhi";
import { natalChartFingerprint } from "../lib/natalChartBoard";

const WX_PILLAR_STYLE = {
  목: "bg-emerald-950/50 text-emerald-100 border-emerald-500/40",
  화: "bg-rose-950/50 text-rose-100 border-rose-500/40",
  토: "bg-amber-950/40 text-amber-100 border-amber-500/40",
  금: "bg-stone-800/80 text-stone-100 border-gold/40",
  수: "bg-sky-950/50 text-sky-100 border-sky-500/40",
};

/**
 * 무료 결과 상단용 사주명식표 — natalChartBoard 엔진 fingerprint와 동일 원국.
 */
export default function NatalChartPanel({ chart, className = "" }) {
  if (!chart) return null;
  const fp = natalChartFingerprint(chart);
  const cols = fp.pillars;
  const max = Math.max(1, ...Object.values(fp.count || { 목: 0 }));
  const rows = [
    ["천간", (p) => `${p.gan} · ${p.ganKo}`],
    ["지지", (p) => `${p.zhi} · ${p.zhiKo}`],
    ["천간 십성", (p) => p.shiShen || "—"],
    ["지지 십성", (p) => p.branchGod || "—"],
    ["지장간", (p) => (p.hide || []).join(" ") || "—"],
    ["12운성", (p) => p.diShi || "—"],
    ["신살", (p) => p.shensha || "—"],
  ];

  return (
    <article
      className={`overflow-x-auto rounded-2xl border border-gold/30 bg-white/5 p-4 ${className}`}
      aria-label="사주명식표"
    >
      <h3 className="font-serif text-2xl text-cream">사주명식표</h3>
      <p className="mt-1 text-xs text-mist">엔진 계산 · 시·일·월·년주 (무료·유료 PDF와 동일 원국)</p>
      <table className="mt-4 w-full min-w-[36rem] border-collapse text-center text-sm">
        <thead>
          <tr>
            <th className="border border-white/10 px-2 py-2 text-mist">구분</th>
            {cols.map((p) => (
              <th key={p.label} className="border border-white/10 px-2 py-2 text-gold">
                {p.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, render]) => (
            <tr key={label}>
              <th className="border border-white/10 px-2 py-2 text-left text-mist">{label}</th>
              {cols.map((p) => {
                const el =
                  label === "천간" ? STEM_ELEMENT[p.gan] : label === "지지" ? BRANCH_ELEMENT[p.zhi] : "";
                const tone = el ? WX_PILLAR_STYLE[el] || "" : "text-cream";
                return (
                  <td key={`${label}-${p.label}`} className={`border border-white/10 px-2 py-2 ${tone}`}>
                    {render(p)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <Meta label="일간" value={`${fp.dayMasterKo}${fp.dayElement}`} />
        <Meta label="신강·신약" value={fp.strength} />
        <Meta label="용신" value={fp.yong} />
        <Meta label="희신" value={fp.hee} />
        <Meta label="기신" value={fp.gi} />
        <Meta label="공망" value={fp.xunKong || "—"} />
      </div>
      <div className="mt-4 space-y-2">
        <p className="text-xs text-gold">오행 분포</p>
        {Object.entries(fp.count || {}).map(([element, count]) => (
          <div key={element} className="grid grid-cols-[2rem_1fr_2rem] items-center gap-2 text-sm">
            <span className="text-cream">{element}</span>
            <span className="h-1.5 rounded-full bg-white/10">
              <span className="block h-full rounded-full bg-gold" style={{ width: `${(count / max) * 100}%` }} />
            </span>
            <span className="text-mist">{count}</span>
          </div>
        ))}
      </div>
    </article>
  );
}

function Meta({ label, value }) {
  return (
    <div className="rounded-xl border border-white/10 bg-night/40 px-3 py-2 text-left">
      <p className="text-[11px] tracking-wide text-gold">{label}</p>
      <p className="mt-0.5 text-sm text-cream">{value}</p>
    </div>
  );
}
