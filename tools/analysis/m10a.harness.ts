/*
 * M10a validation, in the game itself: the same strike worlds played five years under the going
 * rate (M10a) and under the old rule (the standing contract held for the whole run), paired.
 * (Header below kept from m10-extract, whose site and drilling helpers this reuses.)
 * M10 Stage 1: the fields M10 would serve, taken from the game as it is. Analysis only; not in CI.
 * Run: OUT=/path/fields.jsonl WORLDS=240 SHARD=0 SHARDS=1 \
 *   npx vitest run --config tools/analysis/vitest.config.mjs --disableConsoleIntercept tools/analysis/m10-extract.harness.ts
 *
 * For each of M8's strike worlds (the first well placed from truth: scaffolding, as in M8 and M9),
 * it plays five years on the current game twice, passive and with quick offsets, and records what
 * an oil-above-ground model needs:
 *  - the tanks (original and drawn at the strike);
 *  - every well tapped on them, the company's and other operators', with the day it came in, its
 *    opening flow and its tank;
 *  - the field's distance by road to the railroad.
 * The offline model (m10-model.mjs) then replays those fields under proposed M10 rules. Truth is
 * read here only because the model must know what the ground can give.
 */
import { it } from "vitest";
import { appendFileSync } from "node:fs";
import { gameEngine, MINUTES_PER_DAY, operationsOf, positionOf, printedMap, type WorldState } from "../../src/sim";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import type { FieldState } from "../../src/sim/hidden/reservoir";
import { newHaulState, railKm as railKmM10 } from "../../src/sim/company/haul";
import { balance } from "../../src/sim/company/ledger";
import { generateGeology, columnAt } from "../../src/sim/geology/truth/model";
import { runningProfile, RUN_STEP_FT } from "../../src/sim/hidden/quicksand";

const N = Number(process.env.WORLDS ?? 240);
const SHARD = Number(process.env.SHARD ?? 0), SHARDS = Number(process.env.SHARDS ?? 1);
const OUT = process.env.OUT;
const FT = 3.2808, DAY = MINUTES_PER_DAY, YEAR = 365 * DAY, KM_PER_MILE = 1.609;
const cmd = (w: WorldState, type: string, payload: unknown = null) => gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const rej = (r: ReturnType<typeof cmd>) => r.events.find((e) => e.type === "command.rejected");
const ops = (w: WorldState) => operationsOf(w);
const field = (w: WorldState) => (w.systems.operations as unknown as { field: FieldState }).field;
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


type Ops = { haul?: ReturnType<typeof newHaulState>; ledger: Parameters<typeof balance>[0]; production: { producers: { wellId: string; cumBbl: number }[] } };
const raw = (w: WorldState) => w.systems.operations as unknown as Ops;
const cents = (w: WorldState, acct: string) => balance(raw(w).ledger, acct as never);

function play(start: WorldState, offsets: boolean, strike: { x: number; y: number; depthFt: number }, oldRule: boolean, shutInDays = 0, mode: "m10a" | "m10b" | "m10b-teams" = "m10b") {
  const w = structuredClone(start);
  if (oldRule) raw(w).haul = newHaulState({ bblPerWellDay: 150, centsPerBbl: 20, until: w.time + 100 * YEAR });
  else if (mode === "m10a") raw(w).haul = { ...newHaulState(), noLines: true };
  const t0 = w.time;
  // The choking experiment: the strike shut in for its first days, then opened; same five years, nothing else differs.
  const struck = ops(w).production.producers[0]?.wellId;
  if (shutInDays && struck) { cmd(w, "prod.choke", { wellId: struck, open: 0 }); gameEngine.advance(w, w.time + shutInDays * DAY); cmd(w, "prod.choke", { wellId: struck, open: 1 }); }
  const drilled: { x: number; y: number }[] = [strike];
  let n = 0, shortDays = 0, dearDays = 0, days = 0, lineOpenDay: number | null = null;
  let maxFactor = 1;
  while (w.time < t0 + 5 * YEAR) {
    const free = !ops(w).well || ["gusher", "dry"].includes(ops(w).well!.status);
    if (offsets && free && n < 6 && pos(w).cashCents > 120_000) {
      const spots = [0.3, 0.6].flatMap((r) => [0, 1, 2, 3].map((a) => ({ x: strike.x + Math.cos((a * Math.PI) / 2) * r, y: strike.y + Math.sin((a * Math.PI) / 2) * r })))
        .filter((p) => { const s = surveyAt(p.x, p.y); return s && pos(w).heldLeases.includes(s.id); })
        .filter((p) => !drilled.some((d) => Math.hypot(d.x - p.x, d.y - p.y) < 0.2) && !ops(w).rush.wells.some((r) => Math.hypot(r.x - p.x, r.y - p.y) < 0.2));
      if (spots[0] && !rej(cmd(w, "rig.spud", spots[0]))) { drilled.push(spots[0]); n++; drillOut(w, strike.depthFt + 300); continue; }
    }
    const before = w.time;
    // The always-by-the-teams player: every well sent by the teams, whatever line comes.
    if (mode === "m10b-teams") for (const p of ops(w).production.producers) if (!raw(w).haul?.byTeams?.[p.wellId]) cmd(w, "prod.ship", { wellId: p.wellId, by: "teams" });
    gameEngine.advance(w, Math.min(t0 + 5 * YEAR, w.time + 10 * DAY));
    const h = raw(w).haul;
    if (lineOpenDay === null && h?.lines?.some((l) => l.takenUpAt === null && w.time >= l.openAt && ops(w).production.producers.some((p) => Math.hypot(p.x - l.x, p.y - l.y) <= 1.5))) lineOpenDay = Math.round((w.time - t0) / DAY);
    if (h && !h.contract) { days += (w.time - before) / DAY; if (h.last.share < 1) shortDays += (w.time - before) / DAY; maxFactor = Math.max(maxFactor, h.last.factor); }
    const p = ops(w).production.producers;
    if (h && !h.contract && p.some((x) => (x.lastPotentialBbl ?? 0) > 0 && x.lastDayBbl === 0)) dearDays += (w.time - before) / DAY;
  }
  const f = field(w);
  const co = new Set(ops(w).production.producers.map((p) => p.wellId));
  const coTanks = new Set(f.taps.filter((t) => co.has(t.wellId)).map((t) => t.tank));
  const rivalsOnPool = f.taps.filter((t) => !co.has(t.wellId) && coTanks.has(t.tank)).length;
  const coDrawn = [...coTanks].reduce((a, k) => a + f.tanks[k]!.drawnBbl, 0);
  return {
    soldBbl: ops(w).production.producers.reduce((a, p) => a + p.cumBbl, 0),
    grossCents: -cents(w, "oilSales"), haulCents: cents(w, "hauling"), royaltyCents: cents(w, "royalty"),
    cashCents: cents(w, "cash"), debtCents: -cents(w, "loan"),
    rivalsOnPool, coPoolDrawn: coDrawn, othersBbl: ops(w).rush.lastMonthOthersBbl,
    shortDays: Math.round(shortDays), dearDays: Math.round(dearDays), marketDays: Math.round(days), maxFactor: +maxFactor.toFixed(2),
    lineCents: raw(w).ledger.entries.filter((e) => e.memo.startsWith("Pipe line charges")).reduce((a, e) => a + (e.lines.find((l) => l.account === "hauling")?.cents ?? 0), 0),
    linesLaid: raw(w).haul?.lines?.length ?? 0, linesTakenUp: raw(w).haul?.lines?.filter((l) => l.takenUpAt !== null).length ?? 0, lineOpenDay,
    rivalWells: ops(w).rush.wells.length, rivalOil: ops(w).rush.wells.filter((r) => r.status === "oil").length,
  };
}

it("m10a", () => {
  const seeds: string[] = [];
  for (let i = 0; seeds.length < N && i < N * 3; i++) if (printedMap(seedN(i) as never).hills[0]) seeds.push(seedN(i));
  for (const seed of seeds.filter((_, i) => i % SHARDS === SHARD)) {
    const site = firstSite(seed);
    if (!site) continue;
    const w = gameEngine.createWorld(seed as never, 0);
    cmd(w, "crew.orders", { authority: "judgement", budgetCents: 100_000 });
    cmd(w, "lease.take", { surveyId: surveyAt(site.x, site.y)!.id, offer: "asking" });
    if (rej(cmd(w, "rig.spud", site)) || drillOut(w, 2500) !== "oil") continue;
    const strike = { x: site.x, y: site.y, depthFt: Math.round(ops(w).well!.depthFt) };
    const out: Record<string, unknown> = { seed, railMiles: +(railKmM10(strike.x, strike.y) / KM_PER_MILE).toFixed(2) };
    if (process.env.CHOKE) { out["passive:m10a"] = play(w, false, strike, false, 0, "m10a"); out["passive:shutin180"] = play(w, false, strike, false, 180, "m10a"); }
    else for (const offsets of [false, true]) {
      const k = offsets ? "offsets" : "passive";
      out[`${k}:old`] = play(w, offsets, strike, true);
      out[`${k}:m10a`] = play(w, offsets, strike, false, 0, "m10a");
      out[`${k}:m10b`] = play(w, offsets, strike, false, 0, "m10b");
      out[`${k}:m10b-teams`] = play(w, offsets, strike, false, 0, "m10b-teams");
    }
    if (OUT) appendFileSync(OUT, JSON.stringify(out) + "\n");
  }
});
