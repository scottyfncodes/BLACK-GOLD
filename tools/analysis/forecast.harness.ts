/*
 * Step 5.2 P1 (analysis only; not in CI): is the driller's reckoning trustworthy? (acceptance A4)
 * On the strike worlds' first sites (as the pace probe):
 *   accuracy  money enough (analysis only); the hole set to stop at 1,000 ft; at 250, 500 and 750 ft the
 *             reckoning's days and cost to 1,000 ft are recorded, then compared with what reaching it took
 *             (days on the calendar; cash spent, casing and fishing included).
 *   warning   the company's own $2,500; the hole set to stop at 2,400 ft (beyond its means); when the
 *             driller first says the money runs short, and when the money ran out (the lead, in days).
 * The driller's counsel is accepted, except counsel to quit (the hole is drilled on to the target).
 * Run: OUT=/path.jsonl WORLDS=240 SHARD=0 SHARDS=4 npx vitest run --config tools/analysis/vitest.config.mjs --disableConsoleIntercept tools/analysis/forecast.harness.ts
 */
import { it } from "vitest";
import { appendFileSync } from "node:fs";
import { gameEngine, operationsOf, printedMap, reckoningFor, type WorldState } from "../../src/sim";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { post } from "../../src/sim/company/ledger";
import { generateGeology, columnAt } from "../../src/sim/geology/truth/model";
import { runningProfile, RUN_STEP_FT } from "../../src/sim/hidden/quicksand";

const N = Number(process.env.WORLDS ?? 240);
const SHARD = Number(process.env.SHARD ?? 0), SHARDS = Number(process.env.SHARDS ?? 1);
const OUT = process.env.OUT;
const FT = 3.2808;
const DAY = 1440;
const cmd = (w: WorldState, type: string, payload: unknown = null) => gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const ops = (w: WorldState) => operationsOf(w);
const surveyAt = (x: number, y: number) => SURVEYS.find((s) => insidePoly(s.poly, x, y));
const seedN = (i: number) => (0xa0000 + i * 7919).toString(16).padStart(16, "0");
const raw = (w: WorldState) => w.systems.operations as never;

function lens(seed: string, x: number, y: number, toFt: number): number {
  const prof = runningProfile(seed as never, x, y);
  let best = 0, run = 0;
  for (let i = 0; i * RUN_STEP_FT < toFt; i++) { if (prof[i]! > 0.35) { run += RUN_STEP_FT; best = Math.max(best, run); } else run = 0; }
  return best;
}
/** The pace probe's first site: the shallowest oil, light on running sand (truth, to choose ground only). */
function firstSite(seed: string): { x: number; y: number } | null {
  const t = generateGeology(seed as never);
  let best: { x: number; y: number; cost: number } | null = null;
  for (const s of SURVEYS) {
    const xs = s.poly.map((p) => p[0]), ys = s.poly.map((p) => p[1]);
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.25) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 0.25) {
      if (!insidePoly(s.poly, x, y)) continue;
      const hc = columnAt(t, x, y, 450).find((iv) => iv.fluid === "oil" || iv.fluid === "gas");
      if (!hc || hc.fluid !== "oil") continue;
      const ft = hc.top * FT, cost = ft + 4 * lens(seed, x, y, ft);
      if (!best || cost < best.cost) best = { x, y, cost };
    }
  }
  return best;
}
/** A site beside the first: a hole that need not strike before 1,000 ft (deeper ground, same county). */
function spud(seed: string, at: { x: number; y: number }, capitalCents: number, stopAt: number): WorldState | null {
  const w = gameEngine.createWorld(seed as never, 0);
  if (capitalCents) post((w.systems.operations as unknown as { ledger: Parameters<typeof post>[0] }).ledger, w.time, "opening", "ANALYSIS ONLY", [{ account: "cash", cents: capitalCents }, { account: "equity", cents: -capitalCents }]);
  const sv = surveyAt(at.x, at.y);
  if (!sv || cmd(w, "lease.take", { surveyId: sv.id, offer: "asking" }).events.some((e) => e.type === "command.rejected")) return null;
  if (cmd(w, "rig.spud", at).events.some((e) => e.type === "command.rejected")) return null;
  cmd(w, "rig.auto", { on: true });
  cmd(w, "rig.stopAt", { ft: stopAt });
  return w;
}
const going = (w: WorldState) => ["rigging", "drilling", "stuck"].includes(ops(w).well!.status) && !ops(w).outcome.ended;
function step(w: WorldState): { reckoned: boolean; held: boolean } {
  const r = gameEngine.advance(w, w.time + 60, { stopOnInterrupt: true });
  const p = ops(w).crew.pending;
  if (p) cmd(w, p.kind === "quit" || p.kind === "decide" ? "crew.decline" : "crew.accept", { id: p.id });
  if (ops(w).well!.status === "stuck" && !ops(w).crew.pending && !ops(w).well!.busy) cmd(w, "rig.fish");
  const kinds = r.events.filter((e) => e.type === "rig.report").map((e) => (e.data as { kind?: string }).kind);
  return { reckoned: kinds.includes("reckoning"), held: kinds.includes("stopAt") };
}

it("forecast", () => {
  const seeds: string[] = [];
  for (let i = 0; seeds.length < N && i < N * 3; i++) if (printedMap(seedN(i) as never).hills[0]) seeds.push(seedN(i));
  for (const seed of seeds.filter((_, i) => i % SHARDS === SHARD)) {
    const site = firstSite(seed);
    if (!site) continue;
    for (const [dx, dy] of [[0.5, 0], [0, 0.5]]) {
      const at = { x: site.x + dx, y: site.y + dy };
      // Accuracy.
      const a = spud(seed, at, 5_000_000, 1_000);
      if (a) {
        const samples: { atFt: number; t: number; cash: number; days: number; cost: number }[] = [];
        let held = false;
        for (let h = 0; h < 400 * 24 && going(a) && !held; h++) {
          held = step(a).held;
          const d = ops(a).well!.depthFt;
          for (const mark of [250, 500, 750]) if (d >= mark && !samples.some((s) => s.atFt === mark)) {
            const r = reckoningFor(raw(a), a.time);
            if (!r || r.daysLo === null) continue;
            samples.push({ atFt: mark, t: a.time, cash: ops(a).cash, days: r.daysLo!, cost: r.costLoCents! / 100 });
          }
        }
        if (held && OUT) appendFileSync(OUT, JSON.stringify({ kind: "accuracy", seed, at, samples: samples.map((s) => ({ atFt: s.atFt, predDays: s.days, actualDays: (a.time - s.t) / DAY, predCost: s.cost, actualCost: s.cash - ops(a).cash })) }) + "\n");
      }
      // Warning lead.
      const b = spud(seed, at, 0, 2_400);
      if (b) {
        let warnAt: number | null = null;
        for (let h = 0; h < 400 * 24 && going(b); h++) if (step(b).reckoned && warnAt === null) warnAt = b.time;
        const out = ops(b).well!.outcome ?? "";
        const moneyOut = /money is gone/.test(out) || ops(b).outcome.ended === "bankrupt";
        if (OUT) appendFileSync(OUT, JSON.stringify({ kind: "warning", seed, at, moneyOut, warnedDaysBefore: warnAt !== null ? (b.time - warnAt) / DAY : null, outcome: out.slice(0, 60) }) + "\n");
      }
    }
  }
}, 3_600_000);
