/*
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
import { JEFFERSON_1890, projectKm } from "../../src/content/geography/jefferson1890";
import type { FieldState } from "../../src/sim/hidden/reservoir";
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

/** The railroad as drawn on the county map (km). */
const RAIL = JEFFERSON_1890.lines.filter((l) => l.kind === "railroad").map((l) => l.points.map((p) => projectKm(JEFFERSON_1890, p)));
function railKm(x: number, y: number): number {
  let best = Infinity;
  for (const line of RAIL) for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i]!, b = line[i + 1]!, dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)));
  }
  return best;
}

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

/** Five years from the strike; with offsets, the company drills them beside the strike as money allows (M8's rule). */
function play(start: WorldState, offsets: boolean, strike: { x: number; y: number; depthFt: number }) {
  const w = structuredClone(start);
  const t0 = w.time;
  const drilled: { x: number; y: number }[] = [strike];
  const opened = new Map<string, number>();
  const mark = () => { for (const t of field(w).taps) if (!opened.has(t.wellId)) opened.set(t.wellId, Math.round((w.time - t0) / DAY)); };
  mark();
  let n = 0;
  while (w.time < t0 + 5 * YEAR) {
    const free = !ops(w).well || ["gusher", "dry"].includes(ops(w).well!.status);
    if (offsets && free && n < 6 && pos(w).cashCents > 120_000) {
      const spots = [0.3, 0.6].flatMap((r) => [0, 1, 2, 3].map((a) => ({ x: strike.x + Math.cos((a * Math.PI) / 2) * r, y: strike.y + Math.sin((a * Math.PI) / 2) * r })))
        .filter((p) => { const s = surveyAt(p.x, p.y); return s && pos(w).heldLeases.includes(s.id); })
        .filter((p) => !drilled.some((d) => Math.hypot(d.x - p.x, d.y - p.y) < 0.2) && !ops(w).rush.wells.some((r) => Math.hypot(r.x - p.x, r.y - p.y) < 0.2));
      if (spots[0] && !rej(cmd(w, "rig.spud", spots[0]))) { drilled.push(spots[0]); n++; drillOut(w, strike.depthFt + 300); mark(); continue; }
    }
    gameEngine.advance(w, Math.min(t0 + 5 * YEAR, w.time + 10 * DAY));
    mark();
  }
  const f = field(w);
  const company = new Set(ops(w).production.producers.map((p) => p.wellId));
  // The company's wells make water with their oil (the game sells only the oil); other operators' none.
  const cut = new Map(ops(w).production.producers.map((p) => [p.wellId, p.waterCut] as const));
  const where = new Map<string, { x: number; y: number }>([...ops(w).production.producers.map((p) => [p.wellId, { x: p.x, y: p.y }] as const), ...ops(w).rush.wells.map((r) => [r.id, { x: r.x, y: r.y }] as const)]);
  return {
    taps: f.taps.map((t) => ({ well: t.wellId, tank: t.tank, q0: t.q0, day: opened.get(t.wellId) ?? 0, company: company.has(t.wellId), wc: cut.get(t.wellId) ?? 0, ...(where.get(t.wellId) ?? {}) })),
    // Every tank's original size (tanks first tapped after the strike included).
    tankOrig: Object.fromEntries(Object.entries(f.tanks).map(([k, t]) => [k, t.originalBbl])),
    // The game's own five-year result under today's rule (150 bbl a well a day, 20¢), for reference.
    soldBbl: ops(w).production.producers.reduce((a, p) => a + p.cumBbl, 0),
  };
}

it("fields", () => {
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
    // The tanks as they stand at the strike (the model draws them down itself); tanks first tapped
    // later, by other operators or by offsets, start full.
    const passive = play(w, false, strike), offsets = play(w, true, strike);
    const tanks: Record<string, { orig: number; drawn: number }> = {};
    for (const run of [passive, offsets]) for (const [k, orig] of Object.entries(run.tankOrig)) tanks[k] = { orig, drawn: field(w).tanks[k]?.drawnBbl ?? 0 };
    if (OUT) appendFileSync(OUT, JSON.stringify({ seed, strike, railMiles: +(railKm(strike.x, strike.y) / KM_PER_MILE).toFixed(2), cashAtStrike: ops(w).cash, creditRoom: pos(w).creditRoomCents / 100, tanks, passive, offsets }) + "\n");
  }
});
