import { readFileSync, existsSync, statSync } from "node:fs";
import { resolve } from "node:path";

const files = [
  "tmp/myeongsik-front/a-kim-full.html",
  "tmp/myeongsik-front/a-kim-full.pdf",
  "tmp/myeongsik-front/preview-1-12.html",
  "tmp/myeongsik-front/qa.json",
];

for (const f of files) {
  const p = resolve(f);
  if (!existsSync(p)) {
    console.log(JSON.stringify({ f, missing: true }));
    continue;
  }
  const st = statSync(p);
  if (f.endsWith(".html")) {
    const h = readFileSync(p, "utf8");
    const pages = (h.match(/class="page/g) || []).length;
    const coverTotal = (h.match(/총\s*(\d+)\s*페이지/) || [])[1] || null;
    const hasGrand = h.includes("나의 타고난 사주팔자");
    const hasArtFit = h.includes('data-art-fit="1"') || h.includes("data-art-fit");
    const artCount = (h.match(/class="report-art/g) || []).length;
    console.log(
      JSON.stringify({
        f,
        kb: Math.round(st.size / 1024),
        pages,
        coverTotal,
        hasGrand,
        artCount,
        hasArtFit,
      }),
    );
  } else if (f.endsWith(".json")) {
    console.log(readFileSync(p, "utf8"));
  } else {
    console.log(JSON.stringify({ f, kb: Math.round(st.size / 1024) }));
  }
}
