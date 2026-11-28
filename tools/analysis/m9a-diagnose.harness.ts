/*
 * M9a investigation: why was reachable oil left untapped? Analysis only; not part of CI.
 * Reads the M9.0 harness's output (explorer holes) and classifies, with truth, every charged
 * structure that still had untapped oil within reach after five years, and every explorer hole.
 * Run: IN=/path/m9-0.jsonl,... OUT=/path/diag.json npx vitest run --config tools/analysis/vitest.config.mjs --disableConsoleIntercept tools/analysis/m9a-diagnose.harness.ts
 */
import { it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { printedMap } from "../../src/sim";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { generateGeology, columnAt, isCharged, rockAt, type Dome } from "../../src/sim/geology/truth/model";

const FT = 3.2808;
type Hole = { x: number; y: number; id: string; kind: string; costCents: number; oil: boolean; depthFt: number; oilBelow: boolean };

/** Where on a dome a spot is: over the salt (the crest), in the flank annulus, on the uplift, or off it. */
function place(d: Dome, x: number, y: number): "crest" | "flank" | "uplift" | "off" {
  const r = Math.hypot(x - d.x, y - d.y);
  if (r < d.saltR) return "crest";
  if (r <= d.saltR + d.flankW) return "flank";
  if (r <= d.upliftR) return "uplift";
  return "off";
}
const nearestDome = (ds: Dome[], x: number, y: number) => ds.map((d) => ({ d, r: Math.hypot(x - d.x, y - d.y) })).sort((a, b) => a.r - b.r)[0]!;

/** Oil within reach (2,500 ft) somewhere on this dome, and where: crest (caprock) or flank. */
function oilOn(seed: string, d: Dome): { crest: boolean; flank: boolean } {
  const out = { crest: false, flank: false };
  for (let a = 0; a < 24; a++) for (const r of [0.05, d.saltR * 0.6, d.saltR + 0.1, d.saltR + d.flankW * 0.5, d.saltR + d.flankW * 0.9]) {
    const x = d.x + Math.cos((a * Math.PI) / 12) * r, y = d.y + Math.sin((a * Math.PI) / 12) * r;
    if (!SURVEYS.some((s) => insidePoly(s.poly, x, y))) continue;
    const hc = columnAt(generateGeology(seed), x, y, 800).find((iv) => iv.fluid === "oil" || iv.fluid === "gas");
    if (hc?.fluid === "oil" && hc.top * FT <= 2500) out[r < d.saltR ? "crest" : "flank"] = true;
  }
  return out;
}

it("why oil was left", () => {
  const files = (process.env.IN ?? "").split(",").filter(Boolean);
  const rows = files.flatMap((f) => readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l))).filter((r) => r.strike);
  const tally: Record<string, number> = {};
  const add = (k: string, n = 1) => { tally[k] = (tally[k] ?? 0) + n; };
  const holeTally: Record<string, number> = {};
  const addH = (k: string) => { holeTally[k] = (holeTally[k] ?? 0) + 1; };
  for (const row of rows) {
    const seed = row.seed as string, t = generateGeology(seed);
    const ex = row.rows.find((r: { strategy: string }) => r.strategy === "explorer");
    const holes: Hole[] = ex.holes;
    const hills = printedMap(seed).hills;
    // Every explorer hole: where it sat on its nearest dome, and what the rock there was.
    for (const h of holes) {
      const { d, r } = nearestDome(t.domes, h.x, h.y);
      const p = r > d.upliftR * 1.5 ? "far" : place(d, h.x, h.y);
      const charged = isCharged(d);
      const capFluid = p === "crest" ? rockAt(t, h.x, h.y, (d.crest + 1)).fluid : null;
      const reachedCap = p === "crest" && h.depthFt >= d.crest * FT;
      addH(`hole on ${p}${p === "crest" ? (reachedCap ? (d.cavernous ? ", cavernous caprock" : ", tight caprock") : ", stopped above the caprock") : ""}${charged ? ", charged dome" : ", barren dome"}${h.oil ? ": OIL" : h.oilBelow ? ": oil below, stopped short" : ""}`);
      void capFluid;
    }
    // Every charged dome with oil in reach that nobody had tapped before the explorer set out.
    const drawn = [...(ex.y5.producersAt as { x: number; y: number }[]), ...(ex.y5.rivalOilAt as { x: number; y: number }[])];
    for (const d of t.domes) {
      if (!isCharged(d)) continue;
      const o = oilOn(seed, d);
      if (!o.crest && !o.flank) continue;
      const onDome = (p: { x: number; y: number }) => Math.hypot(p.x - d.x, p.y - d.y) <= d.upliftR + 0.3;
      const explorerOil = holes.filter((h) => h.oil && onDome(h));
      if (drawn.some(onDome) && !explorerOil.length) { add("already producing (the discovery, or another operator)"); continue; }
      add("structures with oil in reach, not yet producing");
      const onIt = holes.filter((h) => Math.hypot(h.x - d.x, h.y - d.y) <= d.upliftR + 0.3);
      if (onIt.some((h) => h.oil)) { add("found by the explorer"); continue; }
      // Was it ever a prospect? A printed hill on it, or not.
      const printed = hills.some((hl) => Math.hypot(hl.x - d.x, hl.y - d.y) <= d.upliftR);
      const discovery = row.rows.find((r: { strategy: string }) => r.strategy === "passive");
      void discovery;
      if (!onIt.length) {
        const bucket = d.relief >= 3 ? "a rise of 10 ft or more" : d.relief >= 1.5 ? "a rise of 5-10 ft" : d.relief >= 0.6 ? "a rise of 2-5 ft" : "no rise to speak of";
        add(printed ? "never drilled: a printed hill" : `never drilled: not printed (${bucket})`);
        add(`  never drilled, oil on ${o.crest ? (o.flank ? "crest and flanks" : "crest only") : "flanks only"}`);
        continue;
      }
      const where = onIt.map((h) => place(d, h.x, h.y));
      const short = onIt.some((h) => h.oilBelow && !h.oil);
      const crestTight = where.includes("crest") && !d.cavernous;
      add(`drilled and missed: ${onIt.length} hole${onIt.length > 1 ? "s" : ""}`);
      if (short) add("  missed: a hole stopped short of oil below it");
      else if (where.every((p) => p === "crest") && o.flank) add(`  missed: only the crest tested (${crestTight ? "tight" : "cavernous"} caprock${o.crest ? ", oil in it" : ""}); oil on the flanks`);
      else if (where.some((p) => p === "flank") && o.flank) add("  missed: a flank hole on the wrong side or level");
      else add(`  missed: holes at ${where.join("/")}; oil on ${o.crest ? "crest" : ""}${o.flank ? " flanks" : ""}`);
    }
  }
  const out = { worlds: rows.length, structures: tally, holes: holeTally };
  if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
});
