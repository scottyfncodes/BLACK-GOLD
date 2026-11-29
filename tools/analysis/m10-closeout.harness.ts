/*
 * M10 closeout (analysis only): land speculation around purchasers' lines, and why lines are taken up.
 * Reuses the site and drilling helpers of the M10a validation:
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
import { newHaulState } from "../../src/sim/company/haul";
import { LINE } from "../../src/sim/company/purchaser";
import { askingTerms, publicNews } from "../../src/sim/company/leases";
import { balance } from "../../src/sim/company/ledger";
import { generateGeology, columnAt } from "../../src/sim/geology/truth/model";
import { runningProfile, RUN_STEP_FT } from "../../src/sim/hidden/quicksand";

const N = Number(process.env.WORLDS ?? 240);
const SHARD = Number(process.env.SHARD ?? 0), SHARDS = Number(process.env.SHARDS ?? 1);
const OUT = process.env.OUT;
const FT = 3.2808, DAY = MINUTES_PER_DAY, YEAR = 365 * DAY;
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



type Ops = { haul?: ReturnType<typeof newHaulState>; ledger: Parameters<typeof balance>[0] };
const raw = (w: WorldState) => w.systems.operations as unknown as Ops;
const worth = (w: WorldState) => (balance(raw(w).ledger, "cash") + balance(raw(w).ledger, "loan")) / 100;
// Not MODE: Vitest sets process.env.MODE itself ("test").
const MODE = process.env.STUDY ?? "spec";

/** Five years from the strike; with `speculate`, once a line opens the company leases the nearest free survey in its reach and drills it, near the line's field end. */
function play(start: WorldState, speculate: boolean, noLines: boolean) {
  const w = structuredClone(start);
  if (noLines) raw(w).haul = { ...newHaulState(), noLines: true };
  const t0 = w.time;
  let spec: Record<string, unknown> | null = null;
  const lineLog: Record<string, Record<string, unknown>> = {};
  while (w.time < t0 + 5 * YEAR) {
    gameEngine.advance(w, Math.min(t0 + 5 * YEAR, w.time + 10 * DAY));
    const h = raw(w).haul;
    // Each line's life, and at its taking-up what oil its field still held (truth, for analysis only).
    for (const l of h?.lines ?? []) {
      const rec = (lineLog[l.id] ??= { open: Math.round((l.openAt - t0) / DAY), peakRuns: 0 });
      rec.peakRuns = Math.max(rec.peakRuns as number, l.lastMonthRunsBbl);
      if (l.takenUpAt !== null && rec.takenUp === undefined) {
        const f = field(w);
        const near = f.taps.filter((t) => { const p = ops(w).production.producers.find((x) => x.wellId === t.wellId) ?? ops(w).rush.wells.find((x) => x.id === t.wellId); return p && Math.hypot(p.x - l.x, p.y - l.y) <= LINE.reachKm; });
        const tanks = [...new Set(near.map((t) => t.tank))];
        rec.takenUp = Math.round((l.takenUpAt - t0) / DAY);
        rec.leftBbl = tanks.reduce((a, k) => a + Math.max(0, f.tanks[k]!.originalBbl - f.tanks[k]!.drawnBbl), 0);
        rec.origBbl = tanks.reduce((a, k) => a + f.tanks[k]!.originalBbl, 0);
        rec.lastRuns = l.lastMonthRunsBbl;
        // What the field's wells could flow today, open (their tanks as drawn): a well's q0 × left/orig.
        rec.openFlow = Math.round(near.reduce((a, t) => { const k = f.tanks[t.tank]!; return a + (t.q0 * Math.max(0, k.originalBbl - k.drawnBbl)) / k.originalBbl; }, 0));
      }
    }
    if (speculate && !spec && h?.lines?.some((l) => l.takenUpAt === null && w.time >= l.openAt)) {
      const line = h.lines.find((l) => l.takenUpAt === null && w.time >= l.openAt)!;
      const held = pos(w).heldLeases;
      const free = SURVEYS.filter((s) => !held.includes(s.id) && !ops(w).rush.leases.some((r) => r.surveyId === s.id && r.until > w.time))
        .map((s) => { let best: { x: number; y: number; d: number } | null = null; const xs = s.poly.map((p) => p[0]), ys = s.poly.map((p) => p[1]);
          for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.1) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 0.1) { if (!insidePoly(s.poly, x, y)) continue; const d = Math.hypot(x - line.x, y - line.y); if (!best || d < best.d) best = { x, y, d }; }
          return { s, best }; })
        .filter((c) => c.best && c.best.d <= LINE.reachKm && !ops(w).rush.wells.some((r) => Math.hypot(r.x - c.best!.x, r.y - c.best!.y) < 0.2) && !ops(w).production.producers.some((p) => Math.hypot(p.x - c.best!.x, p.y - c.best!.y) < 0.2))
        .sort((a, b) => a.best!.d - b.best!.d);
      const c = free[0];
      if (!c) { spec = { found: false }; continue; }
      const price = askingTerms(c.s, printedMap(w.seed as never), publicNews(ops(w)));
      const before = worth(w);
      if (rej(cmd(w, "lease.take", { surveyId: c.s.id, offer: "asking" })) || rej(cmd(w, "rig.spud", { x: c.best!.x, y: c.best!.y }))) { spec = { found: true, couldNot: true }; continue; }
      const r = drillOut(w, 2500);
      spec = { found: true, premium: price.reasons.includes("a pipe line gathers nearby"), bonus: price.askingCents / 100, result: r, worthBefore: before };
    }
  }
  return { worth: worth(w), spec, lines: Object.values(lineLog) };
}

it("closeout", () => {
  const seeds: string[] = [];
  for (let i = 0; seeds.length < N && i < N * 3; i++) if (printedMap(seedN(i) as never).hills[0]) seeds.push(seedN(i));
  const up = LINE as unknown as Record<string, number>;
  for (const seed of seeds.filter((_, i) => i % SHARDS === SHARD)) {
    const site = firstSite(seed);
    if (!site) continue;
    const w = gameEngine.createWorld(seed as never, 0);
    cmd(w, "crew.orders", { authority: "judgement", budgetCents: 100_000 });
    cmd(w, "lease.take", { surveyId: surveyAt(site.x, site.y)!.id, offer: "asking" });
    if (rej(cmd(w, "rig.spud", site)) || drillOut(w, 2500) !== "oil") continue;
    const out: Record<string, unknown> = { seed };
    if (MODE === "spec") {
      out.base = play(w, false, false);
      out.spec = play(w, true, false);
    } else {
      out.base = play(w, false, false);
      // Counterfactual keeps (analysis only; the game is not changed): a line kept on a third of the runs, for twice the months.
      const keep = { u: up.upkeepBblMonth!, m: up.slowMonthsToTakeUp! };
      up.upkeepBblMonth = 1000; up.slowMonthsToTakeUp = 6;
      out.gentle = play(w, false, false);
      up.upkeepBblMonth = keep.u; up.slowMonthsToTakeUp = keep.m;
    }
    if (OUT) appendFileSync(OUT, JSON.stringify(out) + "\n");
  }
});
