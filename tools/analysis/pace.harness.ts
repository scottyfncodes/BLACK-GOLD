/*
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
import { appendFileSync } from "node:fs";
import { activeLease, gameEngine, knowledgeOf, MINUTES_PER_DAY, operationsOf, positionOf, printedMap, type WorldState } from "../../src/sim";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { balance } from "../../src/sim/company/ledger";
import { generateGeology, columnAt } from "../../src/sim/geology/truth/model";
import { runningProfile, RUN_STEP_FT } from "../../src/sim/hidden/quicksand";

const N = Number(process.env.WORLDS ?? 240);
const SHARD = Number(process.env.SHARD ?? 0), SHARDS = Number(process.env.SHARDS ?? 1);
const OUT = process.env.OUT;
const FT = 3.2808, DAY = MINUTES_PER_DAY;
const cmd = (w: WorldState, type: string, payload: unknown = null) => gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const rej = (r: ReturnType<typeof cmd>) => r.events.find((e) => e.type === "command.rejected");
const ops = (w: WorldState) => operationsOf(w);
const surveyAt = (x: number, y: number) => SURVEYS.find((s) => insidePoly(s.poly, x, y));
const seedN = (i: number) => (0xa0000 + i * 7919).toString(16).padStart(16, "0");
const pos = (w: WorldState) => positionOf(w.systems.operations as never, w.seed, w.time) as unknown as { cashCents: number; creditRoomCents: number; heldLeases: string[] };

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
function drillOut(w: WorldState, quitBelowFt: number): "oil" | "other" {
  gameEngine.advance(w, w.time + 3 * DAY + 10);
  cmd(w, "rig.auto", { on: true });
  for (let k = 0; k < 2000; k++) {
    const s = ops(w).well?.status;
    if (s !== "rigging" && s !== "drilling" && s !== "stuck") break;
    gameEngine.advance(w, w.time + DAY, { stopOnInterrupt: true });
    const q = ops(w).crew.pending;
    if (q) {
      const stop = q.kind === "quit" || q.kind === "decide" || q.kind === "abandon";
      const keep = stop && ops(w).well!.depthFt < quitBelowFt && q.kind !== "abandon";
      cmd(w, keep ? "crew.decline" : "crew.accept", { id: q.id });
    }
    const now = ops(w).well!;
    if (now.status === "stuck" && !ops(w).crew.pending && !now.busy && rej(cmd(w, "rig.fish"))) cmd(w, "rig.abandon");
  }
  const well = ops(w).well;
  if (well?.status === "gusher" && well.outcome?.startsWith("OIL")) {
    const room = pos(w).creditRoomCents;
    if (pos(w).cashCents < 8_000 && room >= 5_000) cmd(w, "bank.borrow", { cents: 5_000 });
    if (!rej(cmd(w, "prod.cap"))) return "oil";
  }
  return "other";
}



type Rig = { id: string; arrivedAt: number; wellId: string | null; left?: { at: number; why: string } | null };
type Books = { cashCents: number; earnedCents: number; spentCents: number; jobs: number; lostByFoot: number; unpaidCents: number; marginCents: number };
type Commercial = { books?: Record<string, Books>; contracts?: Record<string, { form: string }> };
const commercialOf = (w: WorldState) => (w.systems.operations as unknown as { commercial?: Commercial }).commercial;
type Venture = { id: string; since: number };
type Rush = { wells: { id: string; status: string; spudAt: number }[]; contractors?: Rig[]; waiting?: Venture[] };
const rushOf = (w: WorldState) => (operationsOf(w).rush as unknown as Rush);
const worth = (w: WorldState) => { const l = (w.systems.operations as unknown as { ledger: Parameters<typeof balance>[0] }).ledger; return (balance(l, "cash") + balance(l, "loan")) / 100; };


type WellS = { id: string; status: string; depthFt: number; spudAt: number; busy: { op: string } | null; outcome?: string; strings: unknown[]; fishCount: number };
function probe(start: WorldState, site: { x: number; y: number }) {
  const w = structuredClone(start);
  const surveyId = surveyAt(site.x, site.y)!.id;
  const sv = SURVEYS.find((s) => s.id === surveyId)!;
  const spots: { x: number; y: number }[] = [];
  for (let r = 1; r <= 12; r++) for (let a = 0; a < 8; a++) {
    const p = { x: site.x + 0.12 * r * Math.cos((a * Math.PI) / 4), y: site.y + 0.12 * r * Math.sin((a * Math.PI) / 4) };
    if (insidePoly(sv.poly, p.x, p.y)) spots.push(p);
  }
  const holes: Record<string, unknown>[] = [];
  for (let n = 0, spot = 0; n < 4 && spot < spots.length; n++) {
    cmd(w, "bank.borrow", { cents: 50_000 });
    if (!activeLease(ops(w).leases, surveyId, w.time)) cmd(w, "lease.take", { surveyId, offer: "asking" });
    let ok = false;
    for (; spot < spots.length && !ok; spot++) ok = !rej(cmd(w, "rig.spud", spots[spot]!));
    if (!ok) break;
    cmd(w, "rig.auto", { on: true });
    const t: Record<string, number> = {};
    for (let h = 0; h < 24 * 400; h++) {
      const x = ops(w).well as unknown as WellS;
      if (x.status === "gusher" || x.status === "dry") break;
      const k = x.status === "stuck" ? (x.busy ? `stuck:${x.busy.op}` : "stuck:waiting") : x.busy ? x.busy.op : x.status === "rigging" ? "rigging" : "bit";
      t[k] = (t[k] ?? 0) + 1;
      const end = w.time + 60;
      for (let i = 0; i < 20 && w.time < end; i++) {
        gameEngine.advance(w, end, { stopOnInterrupt: true });
        const q = ops(w).crew.pending;
        if (q) cmd(w, q.kind === "quit" || q.kind === "decide" ? "crew.decline" : "crew.accept", { id: q.id });
      }
    }
    const x = ops(w).well as unknown as WellS;
    const hours = Object.values(t).reduce((a, b) => a + b, 0);
    holes.push({ depthFt: Math.round(x.depthFt), end: x.status, outcome: (x.outcome ?? "").slice(0, 40), hours, t, strings: x.strings.length, fish: x.fishCount });
    if (x.status === "gusher" && x.outcome?.startsWith("OIL")) cmd(w, "prod.cap");
  }
  return holes;
}

it("pace probe", () => {
  const seeds: string[] = [];
  for (let i = 0; seeds.length < N && i < N * 3; i++) if (printedMap(seedN(i) as never).hills[0]) seeds.push(seedN(i));
  for (const seed of seeds.filter((_, i) => i % SHARDS === SHARD)) {
    const site = firstSite(seed);
    if (!site) continue;
    const w = gameEngine.createWorld(seed as never, 0);
    cmd(w, "crew.orders", { authority: "judgement", budgetCents: 100_000 });
    cmd(w, "lease.take", { surveyId: surveyAt(site.x, site.y)!.id, offer: "asking" });
    if (rej(cmd(w, "rig.spud", site)) || drillOut(w, 2500) !== "oil") continue;
    if (OUT) appendFileSync(OUT, JSON.stringify({ seed, holes: probe(w, site) }) + "\n");
  }
});
