// SCRATCH (find-the-fun balance study; not merged). Summaries of balance.harness.ts output.
// Usage: node tools/analysis/balance-report.mjs detail base.jsonl
//        node tools/analysis/balance-report.mjs ladder base.jsonl name=variant.jsonl ...
import { readFileSync } from "node:fs";

const load = (f) => readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((r) => r.profile);
const P = ["blind", "informed", "disciplined", "omniscient"];
const pct = (k, n) => (n ? ((100 * k) / n).toFixed(1) : "–");
const med = (a) => { const b = [...a].sort((p, q) => p - q); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const r0 = (v) => (Number.isFinite(v) ? Math.round(v) : "–");

const LOST = new Set(["mechanical", "running sand", "casing sizes exhausted"]);
const MONEY = new Set(["capital exhausted", "plugged on advice short of the pay"]);
export function classify(r) {
  if (r.producing) return "producing";
  if (!r.wells) return "no hole";
  if (r.anyOil) return "struck, not producing";
  const h = r.x.holes;
  if (h.some((x) => x.pay !== null && LOST.has(x.cause))) return "lost a hole on oil ground";
  if (h.some((x) => x.pay !== null && MONEY.has(x.cause))) return "money ran out on oil ground";
  if (h.some((x) => x.pay !== null)) return "on oil ground, stopped short (other)";
  return "never on oil ground";
}
const CLASSES = ["struck, not producing", "lost a hole on oil ground", "money ran out on oil ground", "on oil ground, stopped short (other)", "never on oil ground", "no hole"];

function detail(rows) {
  for (const p of P) {
    const r = rows.filter((x) => x.profile === p);
    if (!r.length) continue;
    const fail = r.filter((x) => !x.producing);
    console.log(`\n## ${p} (n=${r.length}) producing ${pct(r.length - fail.length, r.length)}%  solvent at end ${pct(r.filter((x) => x.survived).length, r.length)}%`);
    console.log(`first hole on oil ground (truth, oil ≤2,500 ft): ${pct(r.filter((x) => x.x.holes[0]?.pay != null).length, r.length)}%; first hole on pay ≤1,200 ft: ${pct(r.filter((x) => x.x.holes[0]?.pay != null && x.x.holes[0].pay <= 1200).length, r.length)}%; any hole on oil ground: ${pct(r.filter((x) => x.x.holes.some((h) => h.pay != null)).length, r.length)}%`);
    const firstOn = r.filter((x) => x.x.holes[0]?.pay != null);
    console.log(`  of first holes on oil ground: struck ${pct(firstOn.filter((x) => x.x.holes[0].cause === "struck oil").length, firstOn.length)}%, median pay depth ${r0(med(firstOn.map((x) => x.x.holes[0].pay)))} ft, median depth reached ${r0(med(firstOn.map((x) => x.x.holes[0].depth)))} ft, causes ${JSON.stringify(tally(firstOn.map((x) => x.x.holes[0].cause)))}`);
    console.log(`failure classes (of ${fail.length} non-producers):`);
    for (const c of CLASSES) { const k = fail.filter((x) => classify(x) === c).length; if (k) console.log(`  ${c}: ${k} (${pct(k, fail.length)}% of failures, ${pct(k, r.length)}% of all)`); }
    console.log(`holes per campaign: all ${mean(r.map((x) => x.wells)).toFixed(2)}, failures ${mean(fail.map((x) => x.wells)).toFixed(2)} (median ${med(fail.map((x) => x.wells))}); dist ${JSON.stringify(tally(fail.map((x) => x.wells)))}`);
    const holes = fail.flatMap((x) => x.x.holes);
    console.log(`  hole causes (failures): ${JSON.stringify(tally(holes.map((h) => h.cause)))}`);
    console.log(`  hole spend median $${r0(med(holes.map((h) => h.spend)))}, mean $${r0(mean(holes.map((h) => h.spend)))}; first hole spend median $${r0(med(fail.map((x) => x.x.holes[0]?.spend ?? 0)))}; later holes median $${r0(med(fail.flatMap((x) => x.x.holes.slice(1).map((h) => h.spend))))}`);
    console.log(`  depth median: first holes ${r0(med(fail.map((x) => x.x.holes[0]?.depth ?? 0)))} ft, later holes ${r0(med(fail.flatMap((x) => x.x.holes.slice(1).map((h) => h.depth))))} ft`);
    console.log(`  cash at spud: first hole median $${r0(med(r.map((x) => x.x.cashAtSpud[0]?.cash ?? NaN).filter(Number.isFinite)))}, second hole median $${r0(med(r.map((x) => x.x.cashAtSpud[1]?.cash ?? NaN).filter(Number.isFinite)))} (+credit ${r0(med(r.map((x) => x.x.cashAtSpud[1]?.credit ?? NaN).filter(Number.isFinite)))}), third $${r0(med(r.map((x) => x.x.cashAtSpud[2]?.cash ?? NaN).filter(Number.isFinite)))}`);
    const keys = ["fieldwork", "lease", "derrick", "crewDays", "pipe", "fishing", "equipment", "contractWages", "interest", "pulling", "contractPay", "borrowed", "equipmentSold"];
    console.log(`money by purpose, failures (mean $ a campaign; negative = money in): ` + keys.map((k) => `${k} ${r0(mean(fail.map((x) => x.x.spendBy[k] ?? 0)))}`).join(", "));
    const other = Object.keys(Object.assign({}, ...fail.map((x) => x.x.spendBy))).filter((k) => !keys.includes(k));
    if (other.length) console.log(`  other keys: ${other.map((k) => `${k} ${r0(mean(fail.map((x) => x.x.spendBy[k] ?? 0)))}`).join(", ")}`);
    const st = fail.map((x) => x.x.stopAt);
    console.log(`at stop (failures): bankrupt ${pct(st.filter((s) => s.ended).length, fail.length)}%, day median ${r0(med(st.map((s) => s.day)))}, cash median $${r0(med(st.map((s) => s.cash)))}, debt median $${r0(med(st.map((s) => s.debt)))}, credit median $${r0(med(st.map((s) => s.credit)))}, rig lost ${st.filter((s) => !s.rigOwned).length}, withdrew ${fail.filter((x) => x.withdrew).length}, idle-to-end median ${r0(med(fail.map((x) => x.x.idleToEnd)))} d`);
    const broke = r.filter((x) => x.x.brokePaths);
    console.log(`first time it could not simply spud (n=${broke.length}): paths ${JSON.stringify(tally(broke.map((x) => x.x.brokePaths.filter((k) => k !== "producing").sort().join("+") || "none")))}`);
    const con = r.filter((x) => x.x.contracts > 0);
    console.log(`contract work: ${pct(con.length, r.length)}% took any (mean ${mean(con.map((x) => x.x.contracts)).toFixed(1)} months); of those, spudded again after ${pct(con.filter((x) => x.x.spudAfterContract).length, con.length)}%, produced ${pct(con.filter((x) => x.producing).length, con.length)}%`);
  }
}
const tally = (a) => a.reduce((m, k) => ((m[k] = (m[k] ?? 0) + 1), m), {});

function ladder(sets) {
  console.log(`| Variant | All | Blind | Informed | Disciplined | Omniscient | Ladder steps (B→I→D→O) | Solvent at 3 y (I/D) | Wells a company (I/D) |`);
  console.log(`|---|---|---|---|---|---|---|---|---|`);
  for (const [name, rows] of sets) {
    const rate = (p) => { const r = rows.filter((x) => x.profile === p); return r.length ? (100 * r.filter((x) => x.producing).length) / r.length : NaN; };
    const sv = (p) => { const r = rows.filter((x) => x.profile === p); return r.length ? pct(r.filter((x) => x.survived).length, r.length) : "–"; };
    const wl = (p) => { const r = rows.filter((x) => x.profile === p); return r.length ? mean(r.map((x) => x.wells)).toFixed(1) : "–"; };
    const v = P.map(rate);
    const steps = [v[1] - v[0], v[2] - v[1], v[3] - v[2]].map((d) => (Number.isFinite(d) ? (d >= 0 ? "+" : "") + d.toFixed(1) : "–")).join(" / ");
    const all = rows.length ? (100 * rows.filter((x) => x.producing).length) / rows.length : NaN;
    console.log(`| ${name} | ${all.toFixed(1)} | ${v.map((x) => (Number.isFinite(x) ? x.toFixed(1) : "–")).join(" | ")} | ${steps} | ${sv("informed")} / ${sv("disciplined")} | ${wl("informed")} / ${wl("disciplined")} |`);
  }
}

const [mode, ...files] = process.argv.slice(2);
if (mode === "detail") detail(load(files[0]));
else ladder(files.map((f) => { const [n, p] = f.includes("=") ? f.split("=") : [f.replace(/.*\//, "").replace(".jsonl", ""), f]; return [n, load(p)]; }));
