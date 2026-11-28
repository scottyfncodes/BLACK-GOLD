/*
 * M9a.1 investigation: where the reader's flank, edge and round holes went, against the structure
 * (truth, measurement only). Analysis only; not part of CI.
 * Run: IN=/path/m9-0.jsonl,... npx vitest run --config tools/analysis/vitest.config.mjs --disableConsoleIntercept tools/analysis/m9a1-edge.harness.ts
 */
import { it } from "vitest";
import { readFileSync } from "node:fs";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { columnAt, generateGeology, isCharged } from "../../src/sim/geology/truth/model";

const FT = 3.2808;
const oilTop = (seed: string, x: number, y: number) => { const hc = columnAt(generateGeology(seed), x, y, 800).find((iv) => iv.fluid === "oil" || iv.fluid === "gas"); return hc?.fluid === "oil" ? hc.top * FT : null; };

it("edge holes", () => {
  const rows = (process.env.IN ?? "").split(",").filter(Boolean).flatMap((f) => readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l))).filter((r) => r.strike);
  const t: Record<string, Record<string, number>> = {};
  const add = (k: string, c: string) => { (t[k] ??= {})[c] = (t[k]![c] ?? 0) + 1; };
  const gaps: Record<string, number[]> = {};
  for (const row of rows) {
    const g = generateGeology(row.seed);
    const reader = row.rows.find((r: { strategy: string }) => r.strategy === "reader");
    for (const h of reader.holes as { x: number; y: number; kind: string; oil: boolean; depthFt: number }[]) {
      if (!["flank", "edge", "round", "crest", "deeper"].includes(h.kind)) continue;
      const d = g.domes.map((dm) => ({ dm, r: Math.hypot(dm.x - h.x, dm.y - h.y) })).sort((a, b) => a.r - b.r)[0]!;
      const { dm, r } = d;
      const where = r < dm.saltR ? "over the salt" : r <= dm.saltR + dm.flankW ? "in the flank ring" : r <= dm.upliftR ? "beyond the ring, on the uplift" : "off the structure";
      add(h.kind, where);
      add(h.kind, isCharged(dm) ? "charged dome" : "barren dome");
      if (h.oil) add(h.kind, "oil");
      if (!isCharged(dm) || h.oil) continue;
      // On a charged dome: was there oil in the ring at this hole's bearing, and how deep?
      const ux = (h.x - dm.x) / (r || 1), uy = (h.y - dm.y) / (r || 1);
      let best: number | null = null, bestR = 0;
      for (let k = 0; k <= 12; k++) {
        const rr = dm.saltR + (dm.flankW * k) / 12, x = dm.x + ux * rr, y = dm.y + uy * rr;
        if (!SURVEYS.some((s) => insidePoly(s.poly, x, y))) continue;
        const o = oilTop(row.seed, x, y);
        if (o !== null && (best === null || o < best)) { best = o; bestR = rr; }
      }
      if (best === null) { add(h.kind, "charged: no oil in the ring at this bearing"); continue; }
      add(h.kind, best > 2500 ? "charged: ring oil only below 2,500 ft" : "charged: ring oil in reach at this bearing");
      if (best <= 2500) {
        (gaps[h.kind] ??= []).push(Math.round((r - bestR) * 1000));
        add(h.kind, r < bestR - 0.1 ? "  hole inside the oil (toward the salt)" : r > bestR + 0.1 ? "  hole outside the oil (too far out)" : "  hole within 100 m of the oil's bearing point");
        if (h.depthFt < best) add(h.kind, "  and stopped above the ring oil's depth");
      }
    }
  }
  console.log(JSON.stringify(t, null, 1));
  for (const [k, v] of Object.entries(gaps)) console.log(k, "metres from the nearest ring oil (− inside, + outside):", v.sort((a, b) => a - b).join(" "));
  // The flank ring in general: how wide is the oil in it, and how far from the salt?
  let n = 0, w = 0;
  const widths: number[] = [];
  for (const row of rows.slice(0, 60)) {
    const g = generateGeology(row.seed);
    for (const dm of g.domes.filter(isCharged)) for (let a = 0; a < 8; a++) {
      let first: number | null = null, last: number | null = null;
      for (let k = 0; k <= 20; k++) { const rr = dm.saltR + (dm.flankW * k) / 20; const x = dm.x + Math.cos(a) * rr, y = dm.y + Math.sin(a) * rr; const o = oilTop(row.seed, x, y); if (o !== null && o <= 2500) { first ??= rr; last = rr; } }
      n++;
      if (first !== null) { w++; widths.push(Math.round((last! - first + dm.flankW / 20) * 1000)); }
    }
  }
  widths.sort((a, b) => a - b);
  console.log(`ring bearings on charged domes with oil in reach: ${w}/${n}; width of the oily band (m): p10 ${widths[Math.floor(widths.length * 0.1)]}, median ${widths[Math.floor(widths.length / 2)]}, p90 ${widths[Math.floor(widths.length * 0.9)]}`);
});
