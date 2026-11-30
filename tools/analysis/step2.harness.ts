/*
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
import { gameEngine, knowledgeOf, MINUTES_PER_DAY, operationsOf, positionOf, printedMap, type WorldState } from "../../src/sim";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { balance, post } from "../../src/sim/company/ledger";
import { generateGeology, columnAt } from "../../src/sim/geology/truth/model";
import { runningProfile, RUN_STEP_FT } from "../../src/sim/hidden/quicksand";

const N = Number(process.env.WORLDS ?? 240);
const SHARD = Number(process.env.SHARD ?? 0), SHARDS = Number(process.env.SHARDS ?? 1);
const OUT = process.env.OUT;
const STRIKE_CAPITAL = Number(process.env.STRIKE_CAPITAL ?? 0);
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

function play(start: WorldState) {
  const w = structuredClone(start);
  const t0 = w.time;
  const waits: number[] = [];
  const seenWaiting = new Map<string, number>();
  let maxDrilling = 0, maxWaiting = 0, idleRigDays = 0, waitingAfterDeparture = 0, footage = 0, day = 0;
  let firstDeparture: number | null = null;
  const rigsAt: Record<string, number> = {};
  const seenContracts = new Set<string>();
  for (let d = 1; d <= 5 * 365; d++) {
    gameEngine.advance(w, t0 + d * DAY);
    const r = rushOf(w);
    maxDrilling = Math.max(maxDrilling, r.wells.filter((x) => x.status === "drilling").length);
    const here = (r.contractors ?? []).filter((c) => !c.left);
    idleRigDays += here.filter((c) => c.wellId === null).length;
    if (firstDeparture === null && (r.contractors ?? []).some((c) => c.left)) firstDeparture = d;
    if (firstDeparture !== null && (r.waiting?.length ?? 0) > 0) waitingAfterDeparture++;
    for (const [id, k] of Object.entries(commercialOf(w)?.contracts ?? {})) if (!seenContracts.has(id)) { seenContracts.add(id); if (k.form === "footage") footage++; else day++; }
    maxWaiting = Math.max(maxWaiting, r.waiting?.length ?? 0);
    const now = new Set((r.waiting ?? []).map((v) => v.id));
    for (const v of r.waiting ?? []) if (!seenWaiting.has(v.id)) seenWaiting.set(v.id, v.since);
    for (const [id, since] of seenWaiting) if (!now.has(id) && since >= 0) { waits.push(Math.round((w.time - since) / DAY)); seenWaiting.set(id, -1); }
    if (d === 365 || d === 2 * 365 || d === 5 * 365) rigsAt[`y${d / 365}`] = (r.contractors ?? []).filter((c) => !c.left).length;
  }
  const news = knowledgeOf(w).evidence.filter((e) => e.kind === "news").map((e) => (e as { text: string }).text);
  const gaveUp = news.filter((t) => /no rig could be had/.test(t)).length;
  const r = rushOf(w);
  const spuds = r.wells.map((x) => Math.round((x.spudAt - t0) / DAY)).sort((a, b) => a - b);
  const lines = ((operationsOf(w) as unknown as { haul?: { lines?: { openAt: number }[] } }).haul?.lines ?? []);
  const books = Object.values(commercialOf(w)?.books ?? {});
  const departures = news.filter((t) => /has shipped its rig out of Beaumont/.test(t)).length;
  const broke = news.filter((t) => /its money spent, its outfit is sold/.test(t)).length;
  const returns = news.filter((t) => /has come back to Beaumont by rail/.test(t)).length;
  const arrivalsNew = news.filter((t) => /has come in by rail to Beaumont/.test(t)).length;
  return {
    contractors: (r.contractors ?? []).length, departures, broke, returns, arrivalsNew, firstDeparture, waitingAfterDeparture, idleRigDays,
    footage, day, lostByFoot: books.reduce((a, b) => a + b.lostByFoot, 0), unpaidCents: books.reduce((a, b) => a + b.unpaidCents, 0),
    contractorCash: books.map((b) => b.cashCents / 100), contractorMargin: books.map((b) => b.marginCents / 100), contractorJobs: books.map((b) => b.jobs),
    worth: worth(w), rivalWells: r.wells.length, rivalOil: r.wells.filter((x) => x.status === "oil").length,
    firstSpud: spuds[0] ?? null, spudsYear1: spuds.filter((s) => s <= 365).length, maxDrilling, maxWaiting,
    rigs: rigsAt, waits, gaveUp, lines: lines.length, firstLineOpen: lines.length ? Math.round((Math.min(...lines.map((l) => l.openAt)) - t0) / DAY) : null,
  };
}

it("step2", () => {
  const seeds: string[] = [];
  for (let i = 0; seeds.length < N && i < N * 3; i++) if (printedMap(seedN(i) as never).hills[0]) seeds.push(seedN(i));
  for (const seed of seeds.filter((_, i) => i % SHARDS === SHARD)) {
    const site = firstSite(seed);
    if (!site) continue;
    const w = gameEngine.createWorld(seed as never, 0);
    // Step 5.2 (STRIKE_CAPITAL=<cents>, analysis only): money to see the company's own strike through, so the
    // same strike worlds are compared after a slower first well; what is left is withdrawn once it is capped,
    // and how much of it the strike used is recorded (strikeCapitalUsed, cents).
    const ledgerOf = () => (w.systems.operations as unknown as { ledger: Parameters<typeof post>[0] }).ledger;
    if (STRIKE_CAPITAL) post(ledgerOf(), w.time, "opening", "ANALYSIS ONLY: capital through the strike", [{ account: "cash", cents: STRIKE_CAPITAL }, { account: "equity", cents: -STRIKE_CAPITAL }]);
    cmd(w, "crew.orders", { authority: "judgement", budgetCents: 100_000 });
    cmd(w, "lease.take", { surveyId: surveyAt(site.x, site.y)!.id, offer: "asking" });
    if (rej(cmd(w, "rig.spud", site)) || drillOut(w, 2500) !== "oil") continue;
    let capUsed = 0;
    if (STRIKE_CAPITAL) {
      const back = Math.max(0, Math.min(STRIKE_CAPITAL, balance(ledgerOf(), "cash")));
      capUsed = STRIKE_CAPITAL - back;
      post(ledgerOf(), w.time, "opening", "ANALYSIS ONLY: capital withdrawn", [{ account: "cash", cents: -back }, { account: "equity", cents: back }]);
    }
    if (OUT) appendFileSync(OUT, JSON.stringify({ seed, strikeCapitalUsed: capUsed, ...play(w) }) + "\n");
  }
});
