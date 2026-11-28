// M9a: the reader (decides from the case for each rise) against M9.0's explorer and passive play, paired by world.
// Analysis only; not part of CI. Usage: node tools/analysis/m9a-compare.mjs file.jsonl[,more]
import { readFileSync } from "node:fs";

const rows = process.argv[2].split(",").flatMap((f) => readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)));
const usd = (v) => (v < 0 ? "−$" : "$") + Math.abs(Math.round(v)).toLocaleString("en-US");
const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(p * b.length))] : NaN; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const pct = (k, n) => `${k}/${n} (${n ? Math.round((100 * k) / n) : 0}%)`;
const f1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : "–");
function signP(a, b) { const m = a + b; if (!m) return 1; const k = Math.min(a, b); let p = 0, c = 1; for (let i = 0; i <= m; i++) { if (i > 0) c = (c * (m - i + 1)) / i; if (i <= k) p += c; } return Math.min(1, (2 * p) / 2 ** m); }
function boot(d) { const ds = []; let s = 12345; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); for (let b = 0; b < 2000; b++) { let t = 0; for (let i = 0; i < d.length; i++) t += d[Math.floor(rnd() * d.length)]; ds.push(t / d.length); } ds.sort((a, b) => a - b); return [ds[50], ds[1949]]; }
const STRATS = ["passive", "explorer", "reader", "beds"];
const examples = { good: [], bad: [], misleadOpen: [], honestTight: [] };

for (const cohort of ["A", "B"]) {
  const worlds = rows.filter((r) => r.cohort === cohort && r.strike);
  if (!worlds.length) continue;
  const get = (w, st) => w.rows.find((r) => r.strategy === st);
  console.log(`\n# Cohort ${cohort}: ${worlds.length} worlds with a discovery`);
  for (const st of STRATS) {
    const rs = worlds.map((w) => get(w, st)), y5 = rs.map((r) => r.y5);
    const v = y5.map((x) => x.value);
    const holes = rs.flatMap((r) => r.holes);
    const fields = y5.reduce((a, x) => a + x.newFields, 0);
    const spent = y5.reduce((a, x) => a + x.spentAfter, 0);
    console.log(`\n## ${st}`);
    console.log(`  capital at 5 years: mean ${usd(mean(v))}, p10 ${usd(q(v, 0.1))}, median ${usd(q(v, 0.5))}, p90 ${usd(q(v, 0.9))} | solvent ${pct(y5.filter((x) => x.solvent).length, y5.length)}`);
    console.log(`  new fields: ${fields} in ${y5.filter((x) => x.newFields > 0).length} worlds (${pct(y5.filter((x) => x.newFields > 0).length, y5.length)}) | holes ${holes.length} (${f1(holes.length / rs.length)} a world) | spent after the discovery ${usd(spent / rs.length)} a world | per new field ${fields ? usd(spent / fields) : "–"} | holes per new field ${fields ? f1(holes.length / fields) : "–"}`);
    if (!holes.length) continue;
    console.log(`  rig: drilling ${Math.round(mean(rs.map((r) => r.spans.days.drilling ?? 0)))} days, fieldwork ${Math.round(mean(rs.map((r) => r.spans.days.fieldwork ?? 0)))}, idle for want of a prospect ${Math.round(mean(rs.map((r) => r.spans.days.noProspect ?? 0)))} of 1,825`);
    const kinds = [...new Set(holes.map((h) => h.kind))];
    console.log(`  holes by kind: ${kinds.map((k) => { const hs = holes.filter((h) => h.kind === k); return `${k} ${hs.length} (oil ${hs.filter((h) => h.oil).length}, stopped above oil ${hs.filter((h) => !h.oil && h.oilBelow).length})`; }).join("; ")}`);
    const redundant = holes.filter((h) => h.crest === "open" && h.kind !== "against");
    console.log(`  holes on rises whose open crest already read against oil: ${redundant.length} (oil ${redundant.filter((h) => h.oil).length}) | holes on rises whose crest read tight: ${holes.filter((h) => h.crest === "tight").length} (oil ${holes.filter((h) => h.crest === "tight" && h.oil).length})`);
    const exhausted = rs.filter((r) => r.y5.untappedFields === 0);
    console.log(`  worlds with no untapped oil left in reach (truth): ${exhausted.length}; there it drilled ${f1(mean(exhausted.map((r) => r.holes.length)))} holes and spent ${usd(mean(exhausted.map((r) => r.y5.spentAfter)))} a world | untapped structures left (truth): ${f1(mean(y5.map((x) => x.untappedFields)))} a world`);
    // The notes' readings of crests, against what the structures held (truth).
    const judged = rs.flatMap((r) => r.judged ?? []);
    const open = judged.filter((j) => j.crest === "open" && j.oil !== null), tight = judged.filter((j) => j.crest === "tight" && j.oil !== null);
    console.log(`  crests the notes read (at 5 years, no oil found on the rise): open ${open.length}, of which the structure held oil in reach (the reading misled) ${pct(open.filter((j) => j.oil).length, open.length)} | tight ${tight.length}, of which barren (the flanks were worth nothing) ${pct(tight.filter((j) => !j.oil).length, tight.length)}`);
    if (st === "beds") {
      // The possible buried rises the geologist's readings raised, against the ground (truth).
      const bur = rs.flatMap((r) => r.buried ?? []);
      const drilled = bur.filter((b) => b.holes > 0);
      console.log(`  the logs: readings ${mean(rs.map((r) => r.bedsReadings ?? 0)).toFixed(1)} a world | possible buried rises at 5 years: ${bur.length} (${f1(bur.length / rs.length)} a world) | on a structure (truth) ${pct(bur.filter((b) => b.structure).length, bur.length)}, of which with no surface sign ${bur.filter((b) => b.structure && !b.mound).length}; on a structure with oil in reach ${pct(bur.filter((b) => b.oilInReach).length, bur.length)}; on no structure at all ${pct(bur.filter((b) => !b.structure).length, bur.length)} | crest from the named spot: median ${f1(q(bur.filter((b) => b.structure).map((b) => b.crestKm), 0.5))} km | drilled ${drilled.length}, oil found ${drilled.filter((b) => b.oil).length}`);
    }
    if (st === "reader") {
      for (const w of worlds) {
        for (const h of get(w, st).holes) {
          if (h.kind !== "crest" && h.oil && examples.good.length < 6) examples.good.push({ cohort, seed: w.seed, ...h });
          if ((h.kind === "flank" || h.kind === "edge" || h.kind === "round") && !h.oil && !h.oilBelow && examples.bad.length < 6) examples.bad.push({ cohort, seed: w.seed, ...h });
        }
        for (const j of get(w, st).judged ?? []) {
          if (j.crest === "open" && j.oil && examples.misleadOpen.length < 3) examples.misleadOpen.push({ cohort, seed: w.seed, ...j });
          if (j.crest === "tight" && j.oil === false && examples.honestTight.length < 2) examples.honestTight.push({ cohort, seed: w.seed, ...j });
        }
      }
    }
  }
  console.log(`\n## paired (same worlds), capital at 5 years`);
  for (const [a, b] of [["beds", "reader"], ["beds", "passive"], ["reader", "explorer"], ["reader", "passive"], ["explorer", "passive"]]) {
    const d = worlds.map((w) => get(w, a).y5.value - get(w, b).y5.value);
    const better = d.filter((x) => x > 0).length, worse = d.filter((x) => x < 0).length;
    const [lo, hi] = boot(d), base = mean(worlds.map((w) => get(w, b).y5.value));
    const nf = worlds.map((w) => get(w, a).y5.newFields - get(w, b).y5.newFields);
    console.log(`  ${a} vs ${b}: ${usd(mean(d))} (95% CI ${usd(lo)} to ${usd(hi)}; ${((100 * mean(d)) / Math.abs(base)).toFixed(0)}% of ${usd(base)}), median ${usd(q(d, 0.5))}; better in ${better}, worse in ${worse} (sign p=${signP(better, worse).toFixed(3)}); worst decile ${usd(q(d, 0.1))}, best decile ${usd(q(d, 0.9))} | new fields ${nf.reduce((x, y) => x + y, 0) >= 0 ? "+" : ""}${nf.reduce((x, y) => x + y, 0)} (more in ${nf.filter((x) => x > 0).length} worlds, fewer in ${nf.filter((x) => x < 0).length})`);
  }
}
console.log("\n# Examples (the reader)");
for (const [k, list] of Object.entries(examples)) {
  console.log(`\n## ${k}`);
  for (const e of list) console.log(JSON.stringify({ cohort: e.cohort, seed: e.seed, rise: e.rise ?? e.name, kind: e.kind, crest: e.crest, oil: e.oil, depthFt: e.depthFt, cost: e.costCents ? Math.round(e.costCents / 100) : undefined, read: e.read, open: e.open }));
}
