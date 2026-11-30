/*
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


type Job = { form: string; depthFt: number; days: number; result: string; lost: boolean; withdrawn: boolean; owed: number; paid: number; short: number; crew: number; fishing: number; margin: number; payDay: number };
type ClientX = { rivalId: string; form: string; hole: { status: string; depthFt: number; spudAt: number }; withdrawn?: boolean; settled?: { owedCents: number; paidCents: number; shortCents: number; lost: boolean } | null };
type OpsX = { offer?: { id: string } | null; client?: ClientX | null; contracting?: { jobs: number; offers: number; declined: number }; ledger: { entries: { t: number; category: string; memo: string; lines: { account: string; cents: number }[]; ref?: { wellId?: string } }[] } };
const opsX = (w: WorldState) => w.systems.operations as unknown as OpsX;
const PROFILE = (process.env.PROFILE ?? "footage") as "footage" | "day" | "mixed" | "own";

/** What a job cost the company, from its own books: its crew's rig time, and fishing it paid (by the foot). */
function jobCosts(w: WorldState, wellId: string): { crew: number; fishing: number } {
  let crew = 0, fishing = 0;
  for (const e of opsX(w).ledger.entries) {
    if (e.ref?.wellId !== wellId) continue;
    const cash = -(e.lines.find((l) => l.account === "cash")?.cents ?? 0);
    if (cash <= 0) continue;
    if (e.category === "operating") crew += cash;
    else if (/fishing|swaging/i.test(e.memo)) fishing += cash;
  }
  return { crew: crew / 100, fishing: fishing / 100 };
}

function play(start: WorldState, site: { x: number; y: number }) {
  const w = structuredClone(start);
  const t0 = w.time;
  const surveyId = surveyAt(site.x, site.y)!.id;
  const sv = SURVEYS.find((s) => s.id === surveyId)!;
  const spots: { x: number; y: number }[] = [];
  for (let r = 1; r <= 12; r++) for (let a = 0; a < 8; a++) {
    const p = { x: site.x + 0.12 * r * Math.cos((a * Math.PI) / 4), y: site.y + 0.12 * r * Math.sin((a * Math.PI) / 4) };
    if (insidePoly(sv.poly, p.x, p.y)) spots.push(p);
  }
  let spot = 0, ownHoles = 0, ownOil = 0, turnOwn = PROFILE === "mixed";
  const jobs: Job[] = [];
  let minCash = Infinity, rigDaysClient = 0, rigDaysOwn = 0, idleDays = 0;
  const recorded = new Set<string>();
  // Each job is recorded the moment it is settled (before the next offer can be accepted).
  const record = (d: number) => {
    const client = opsX(w).client;
    if (!client?.settled || recorded.has(client.rivalId)) return;
    recorded.add(client.rivalId);
    const s = client.settled;
    const c = jobCosts(w, client.rivalId);
    const paid = s.paidCents / 100;
    jobs.push({ form: client.form, depthFt: Math.round(client.hole.depthFt), days: Math.round((w.time - client.hole.spudAt) / DAY), result: client.hole.status === "gusher" ? "oil/gas" : "dry", lost: s.lost && client.form === "footage", withdrawn: !!client.withdrawn, owed: s.owedCents / 100, paid, short: s.shortCents / 100, crew: c.crew, fishing: c.fishing, margin: paid - c.crew - c.fishing, payDay: d });
    if (PROFILE === "mixed") turnOwn = true;
  };
  const forHire = PROFILE === "footage" || PROFILE === "day" ? PROFILE : PROFILE === "mixed" ? "footage" : null;
  const waits: number[] = [];
  const seenWaiting = new Map<string, number>();
  let footage = 0, day = 0;
  const seenContracts = new Set<string>();
  for (let d = 1; d <= 5 * 365; d++) {
    for (let k = 0; k < 60 && w.time < t0 + d * DAY; k++) {
      gameEngine.advance(w, t0 + d * DAY, { stopOnInterrupt: true });
      const q = ops(w).crew.pending;
      if (q) cmd(w, "crew.accept", { id: q.id });
      record(d);
      if (opsX(w).offer) { if (PROFILE === "mixed" && turnOwn) cmd(w, "contract.decline"); else cmd(w, "contract.accept"); }
    }
    if (w.time < t0 + d * DAY) gameEngine.advance(w, t0 + d * DAY);
    const x = opsX(w);
    const own = ops(w).well as unknown as { status: string; outcome?: string; id: string } | null;
    const ownBusy = !!own && (own.status === "rigging" || own.status === "drilling" || own.status === "stuck");
    const client = x.client;
    const clientBusy = !!client && (client.hole.status === "rigging" || client.hole.status === "drilling" || client.hole.status === "stuck");
    record(d);
    if (clientBusy) rigDaysClient++;
    else if (ownBusy) rigDaysOwn++;
    else idleDays++;
    // An own hole that came in: cap it.
    if (own && own.status === "gusher" && own.outcome?.startsWith("OIL") && !ops(w).production.producers.some((p) => p.wellId === own.id)) { if (!rej(cmd(w, "prod.cap"))) ownOil++; }
    // The company's own drilling (own, and mixed in its turn).
    const free = !ownBusy && !clientBusy && !x.offer;
    if (free && (PROFILE === "own" || (PROFILE === "mixed" && turnOwn)) && pos(w).cashCents >= 200_000 && spot < spots.length) {
      if (PROFILE === "mixed" && ops(w).contracting.forHire) cmd(w, "contract.forHire", { form: null });
      if (!activeLease(ops(w).leases, surveyId, w.time)) cmd(w, "lease.take", { surveyId, offer: "asking" });
      for (let tries = 0; tries < 3 && spot < spots.length; tries++, spot++) {
        if (!rej(cmd(w, "rig.spud", spots[spot]!))) { cmd(w, "rig.auto", { on: true }); ownHoles++; spot++; turnOwn = false; break; }
      }
    }
    // For hire whenever the rig is free and it is contracting's turn.
    const nowFree = !(ops(w).well && ["rigging", "drilling", "stuck"].includes(ops(w).well!.status)) && !(opsX(w).client && ["rigging", "drilling", "stuck"].includes(opsX(w).client!.hole.status));
    if (forHire && nowFree && !(PROFILE === "mixed" && turnOwn) && !ops(w).contracting.forHire) cmd(w, "contract.forHire", { form: forHire });
    minCash = Math.min(minCash, pos(w).cashCents / 100);
    const r = rushOf(w);
    for (const [id, k] of Object.entries(commercialOf(w)?.contracts ?? {})) if (!seenContracts.has(id) && (k as { contractor?: string }).contractor !== "company") { seenContracts.add(id); if (k.form === "footage") footage++; else day++; }
    const now = new Set((r.waiting ?? []).map((v) => v.id));
    for (const v of r.waiting ?? []) if (!seenWaiting.has(v.id)) seenWaiting.set(v.id, v.since);
    for (const [id, since] of seenWaiting) if (!now.has(id) && since >= 0) { waits.push(Math.round((w.time - since) / DAY)); seenWaiting.set(id, -1); }
  }
  const news = knowledgeOf(w).evidence.filter((e) => e.kind === "news").map((e) => (e as { text: string }).text);
  const r = rushOf(w);
  const books = Object.values(commercialOf(w)?.books ?? {}) as Books[];
  const onOurs = new Set(knowledgeOf(w).evidence.filter((e) => e.kind === "news" && /with the company's rig/.test((e as { text: string }).text)).map((e) => (e as { wellId?: string }).wellId));
  const companyWells = r.wells.filter((x) => onOurs.has(x.id));
  return {
    profile: PROFILE, jobs, offers: opsX(w).contracting?.offers ?? 0, declined: opsX(w).contracting?.declined ?? 0, booked: opsX(w).contracting?.jobs ?? 0, ownHoles, ownOil, rigDaysClient, rigDaysOwn, idleDays, minCash,
    ventureOilOnCompanyRig: companyWells.filter((x) => x.status === "oil").length, ventureHolesOnCompanyRig: companyWells.length,
    contractors: (r.contractors ?? []).length,
    departures: news.filter((t) => /has shipped its rig out of Beaumont/.test(t)).length,
    broke: news.filter((t) => /its money spent, its outfit is sold/.test(t)).length,
    returns: news.filter((t) => /has come back to Beaumont by rail/.test(t)).length,
    gaveUp: news.filter((t) => /no rig could be had/.test(t)).length,
    footage, day, waits,
    npcLostByFoot: books.reduce((a, b) => a + b.lostByFoot, 0), npcMargin: books.reduce((a, b) => a + b.marginCents, 0) / 100, npcJobs: books.reduce((a, b) => a + b.jobs, 0),
    rivalWells: r.wells.length, rivalOil: r.wells.filter((x) => x.status === "oil").length,
    worth: worth(w),
  };
}

it("step5", () => {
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
    if (OUT) appendFileSync(OUT, JSON.stringify({ seed, strikeCapitalUsed: capUsed, ...play(w, site) }) + "\n");
  }
});
