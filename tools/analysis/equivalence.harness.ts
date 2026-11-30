/*
 * Step 5.2 (analysis only; not in CI): equivalence of the NPC abstraction (hidden/rivals.ts) with
 * the full engine, on the sites other operators choose. For each strike world: a passive Rush for
 * two years yields other operators' sites; on a fresh world with money enough (analysis only), the
 * company drills each site with the full engine, the driller's judgement trusted, to the same
 * intended depth (1,800 ft, the middle of ventures' purses); the abstraction resolves the same site
 * 20 times. Compared: days, ft a day, how often lost and where, and what was found.
 *
 * (Header of the pace probe this is built from follows.)
 * Step 5.1 (analysis only; not in CI): where the full engine's drilling time goes. On the strike
 * worlds, after the strike, the company drills offsets of its own with the automatic driller,
 * taking his recommendations except to quit (it drills on to the pay or to salt); each hole's state is sampled every game hour (rigging, the bit
 * on bottom, bailing, dressing, casing, driving, fishing, stuck and waiting), with its depth and
 * how it ended. Read-only: it changes nothing in the game.
 *
 * (Header of the step 5 harness this one is built from follows.)
 * Contract-market step 5 (analysis only; not in CI): a company that SELLS drilling. The same 95
 * strike worlds, five years after the strike, four profiles (PROFILE=):
 *   footage  contract only, by the foot: for hire, accepts every offer, drills no well of its own;
 *   day      contract only, by the day;
 *   mixed    alternates: an offset of its own on its lease, then a job by the foot, and so on;
 *   own      the counterfactual for opportunity cost: drills offsets of its own, never for hire.
 * It accepts every recommendation of its driller (answered as they come). Per job: form, depth,
 * days, outcome, owed, paid, short, the company's crew cost and fishing, margin; per world, the
 * Rush's figures for pairing against the frozen passive baseline (step3-rush-27a2052).
 * PROVISIONAL (step 5 decision D6): company holes are drilled at the full engine's pace, about
 * twice the county's reckoned pace, so contracting margins and competitive effects are provisional.
 *
 * (Header of the step 4 harness this one is built from follows.)
 * Contract-market step 4 (analysis only; not in CI): a company that HIRES. The same 95 strike worlds
 * as step2.harness.ts; after its strike the company sells its own rig and drills every later hole
 * with a contractor's rig ($700 set aside each, the first idle rig offered, or its turn in line), on
 * its own lease beside the strike, for five years. Paired against the frozen passive step 3 baseline
 * (step3-rush-27a2052) for the Rush's figures. Per company hole: the contractor's terms, outcome and
 * margin (books read for analysis only; private in play).
 *
 * (Header of the step 2–3 harness this one is built from follows.)
 * Contract-market steps 2–3 (analysis only; not in CI): the Rush with finite rigs (and, from step 3,
 * money), paired against the build before on the same strike worlds (the M10 closeout's 95), five
 * years from the company's strike, passive. Runs on any build: before step 2 there are no contractors;
 * before step 3, no books and no departures. Contractors' books are read for analysis only (they are
 * private in play).
 * Run: OUT=/path/s.jsonl WORLDS=240 SHARD=0 SHARDS=1 \
 *   npx vitest run --config tools/analysis/vitest.config.mjs --disableConsoleIntercept tools/analysis/step2.harness.ts
 * Truth is read only to find each world's first site (as in M8–M10); the record is of public facts.
 */
import { it } from "vitest";
import { appendFileSync, readFileSync } from "node:fs";
import { gameEngine, operationsOf, printedMap, type WorldState } from "../../src/sim";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { post } from "../../src/sim/company/ledger";
import { generateGeology, columnAt } from "../../src/sim/geology/truth/model";
import { runningProfile, RUN_STEP_FT } from "../../src/sim/hidden/quicksand";

const N = Number(process.env.WORLDS ?? 240);
const SHARD = Number(process.env.SHARD ?? 0), SHARDS = Number(process.env.SHARDS ?? 1);
const OUT = process.env.OUT;
const FT = 3.2808;
const cmd = (w: WorldState, type: string, payload: unknown = null) => gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const rej = (r: ReturnType<typeof cmd>) => r.events.find((e) => e.type === "command.rejected");
const ops = (w: WorldState) => operationsOf(w);
const surveyAt = (x: number, y: number) => SURVEYS.find((s) => insidePoly(s.poly, x, y));
const seedN = (i: number) => (0xa0000 + i * 7919).toString(16).padStart(16, "0");

function lens(seed: string, x: number, y: number, toFt: number): number {
  const prof = runningProfile(seed as never, x, y);
  let best = 0, run = 0;
  for (let i = 0; i * RUN_STEP_FT < toFt; i++) { if (prof[i]! > 0.35) { run += RUN_STEP_FT; best = Math.max(best, run); } else run = 0; }
  return best;
}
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





import { resolveRival } from "../../src/sim/hidden/rivals";
const TARGET_FT = 1800;
type WellS = { status: string; depthFt: number; spudAt: number; outcome?: string };

function sitesOf(seed: string, site: { x: number; y: number }): { x: number; y: number }[] {
  const w = gameEngine.createWorld(seed as never, 0);
  const ledger = (w.systems.operations as unknown as { ledger: Parameters<typeof post>[0] }).ledger;
  post(ledger, w.time, "opening", "ANALYSIS ONLY", [{ account: "cash", cents: 5_000_000 }, { account: "equity", cents: -5_000_000 }]);
  cmd(w, "crew.orders", { authority: "judgement", budgetCents: 100_000 });
  cmd(w, "lease.take", { surveyId: surveyAt(site.x, site.y)!.id, offer: "asking" });
  if (rej(cmd(w, "rig.spud", site))) return [];
  cmd(w, "rig.auto", { on: true });
  // Run until the strike well ends, then two years of the Rush.
  for (let d = 0; d < 300 && ["rigging", "drilling", "stuck"].includes((ops(w).well as unknown as WellS).status); d++) {
    const end = w.time + 1440;
    for (let i = 0; i < 40 && w.time < end; i++) { gameEngine.advance(w, end, { stopOnInterrupt: true }); const q = ops(w).crew.pending; if (q) cmd(w, q.kind === "quit" || q.kind === "decide" ? "crew.decline" : "crew.accept", { id: q.id }); }
  }
  const x = ops(w).well as unknown as WellS;
  if (!(x.status === "gusher" && x.outcome?.startsWith("OIL"))) return [];
  cmd(w, "prod.cap");
  gameEngine.advance(w, w.time + 730 * 1440);
  return ops(w).rush.wells.slice(0, 8).map((r) => ({ x: r.x, y: r.y }));
}

function engineHole(seed: string, p: { x: number; y: number }) {
  const w = gameEngine.createWorld(seed as never, 0);
  const ledger = (w.systems.operations as unknown as { ledger: Parameters<typeof post>[0] }).ledger;
  post(ledger, w.time, "opening", "ANALYSIS ONLY", [{ account: "cash", cents: 5_000_000 }, { account: "equity", cents: -5_000_000 }]);
  cmd(w, "crew.orders", { authority: "judgement", budgetCents: 100_000 });
  const sv = surveyAt(p.x, p.y);
  if (!sv || rej(cmd(w, "lease.take", { surveyId: sv.id, offer: "asking" })) || rej(cmd(w, "rig.spud", p))) return null;
  cmd(w, "rig.auto", { on: true });
  let lastStatus = "rigging"; const took: string[] = []; let stuck = 0;
  for (let d = 0; d < 400; d++) {
    const x = ops(w).well as unknown as WellS;
    if (x.status === "gusher" || x.status === "dry") break;
    lastStatus = x.status;
    if (x.depthFt >= TARGET_FT) { cmd(w, "rig.abandon"); break; }
    const end = w.time + 1440;
    for (let i = 0; i < 40 && w.time < end; i++) { const r = gameEngine.advance(w, end, { stopOnInterrupt: true }); stuck += r.events.filter((e) => e.type === "rig.report" && (e as unknown as { data?: { kind?: string } }).data?.kind === "stuck").length; const q = ops(w).crew.pending; if (q) { if (q.kind !== "quit" && q.kind !== "decide") took.push(q.kind); cmd(w, q.kind === "quit" || q.kind === "decide" ? "crew.decline" : "crew.accept", { id: q.id }); } }
  }
  const x = ops(w).well as unknown as WellS;
  const result = x.status === "gusher" ? (x.outcome?.startsWith("OIL") ? "oil" : "gas") : "dry";
  return { days: Math.round((w.time - x.spudAt) / 1440), depthFt: Math.round(x.depthFt), lost: x.status === "dry" && lastStatus === "stuck", result, took, stuck, outcome: (x.outcome ?? "").replace(/^.*? (?=is |has |reached|was )/, "").slice(0, 70), lastStatus };
}

it("equivalence", () => {
  const seeds: string[] = [];
  for (let i = 0; seeds.length < N && i < N * 3; i++) if (printedMap(seedN(i) as never).hills[0]) seeds.push(seedN(i));
  // SITES=<an earlier run's jsonl>: drill exactly those sites (the matched control on another build); no NPC draws.
  if (process.env.SITES) {
    const rows = readFileSync(process.env.SITES, "utf8").trim().split("\n").map((l) => JSON.parse(l) as { seed: string; p: { x: number; y: number } });
    const npcOf = (seed: string, p: { x: number; y: number }) => Array.from({ length: 20 }, (_, k) => {
      const u = (j: number) => ((Math.sin((k + 1) * 12.9898 + j * 78.233 + p.x * 3.1 + p.y * 7.7) * 43758.5453) % 1 + 1) % 1;
      return resolveRival(seed, p.x, p.y, TARGET_FT, u(1), u(2), u(3));
    });
    // NPC=1: the abstraction alone on those sites (fast).
    if (process.env.NPC) { rows.forEach((r, i) => { if (i % SHARDS === SHARD && OUT) appendFileSync(OUT, JSON.stringify({ seed: r.seed, p: r.p, npc: npcOf(r.seed, r.p) }) + "\n"); }); return; }
    rows.forEach((r, i) => { if (i % SHARDS !== SHARD) return; const engine = engineHole(r.seed, r.p); if (OUT) appendFileSync(OUT, JSON.stringify({ seed: r.seed, p: r.p, lens: lens(r.seed, r.p.x, r.p.y, TARGET_FT), engine }) + "\n"); });
    return;
  }
  for (const seed of seeds.filter((_, i) => i % SHARDS === SHARD)) {
    const site = firstSite(seed);
    if (!site) continue;
    for (const p of sitesOf(seed, site)) {
      const engine = engineHole(seed, p);
      if (!engine) continue;
      const npc = Array.from({ length: 20 }, (_, k) => {
        const u = (j: number) => ((Math.sin((k + 1) * 12.9898 + j * 78.233 + p.x * 3.1 + p.y * 7.7) * 43758.5453) % 1 + 1) % 1;
        return resolveRival(seed, p.x, p.y, TARGET_FT, u(1), u(2), u(3));
      });
      if (OUT) appendFileSync(OUT, JSON.stringify({ seed, p, lens: lens(seed, p.x, p.y, TARGET_FT), engine, npc }) + "\n");
    }
  }
});
