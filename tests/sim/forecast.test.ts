import { describe, expect, it } from "vitest";
import { CAMPAIGN_START, gameEngine, MINUTES_PER_DAY, operationsOf, printedMap, reckoningFor, type WorldState } from "../../src/sim";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { post } from "../../src/sim/company/ledger";
import { PRIOR_FT_PER_DAY, reckon, type ReckoningInput } from "../../src/sim/company/reckoning";
import type { OperationsState } from "../../src/sim/operations";

/**
 * Step 5.2 P1: the driller's reckoning (what the hole has to go, what it costs, how far the money
 * goes), the depth to stop at, and the warning when the money first reckons short.
 */
const DAY = MINUTES_PER_DAY;
const cmd = (w: WorldState, type: string, payload: unknown = null) => gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const rejected = (r: ReturnType<typeof cmd>) => (r.events.find((e) => e.type === "command.rejected")?.data as { reason?: string } | undefined)?.reason;
const reports = (r: { events: unknown[] }, kind: string) => (r.events as { type: string; data?: { kind?: string } }[]).filter((e) => e.type === "rig.report" && e.data?.kind === kind);
const raw = (w: WorldState) => w.systems.operations as unknown as OperationsState;
const ledgerOf = (w: WorldState) => raw(w).ledger;

/** A hole spudded beside the first hill of world i, the driller on it. */
function spudded(i: number): WorldState | null {
  const seed = (0xa0000 + i * 7919).toString(16).padStart(16, "0");
  const hill = printedMap(seed as never).hills[0];
  if (!hill) return null;
  const at = { x: hill.x + 0.3, y: hill.y + 0.2 };
  const sv = SURVEYS.find((s) => insidePoly(s.poly, at.x, at.y));
  if (!sv) return null;
  const w = gameEngine.createWorld(seed as never, CAMPAIGN_START);
  cmd(w, "lease.take", { surveyId: sv.id, offer: "asking" });
  cmd(w, "rig.spud", at);
  cmd(w, "rig.auto", { on: true });
  return w;
}
function firstSpudded(): WorldState {
  for (let i = 0; ; i++) { const w = spudded(i); if (w) return w; }
}
/** Run the hole on, a day at a time, answering the driller (declining counsel to quit), until a condition or it ends. */
function runUntil(w: WorldState, done: (w: WorldState) => boolean, days = 200): void {
  for (let d = 0; d < days * 24 && !done(w); d++) {
    const s = operationsOf(w).well!.status;
    if (s === "dry" || s === "gusher") return;
    gameEngine.advance(w, w.time + 60, { stopOnInterrupt: true });
    const p = operationsOf(w).crew.pending;
    if (p) cmd(w, p.kind === "quit" || p.kind === "decide" ? "crew.decline" : "crew.accept", { id: p.id });
  }
}

const base: ReckoningInput = { depthFt: 0, drillingDays: 0, rigUpDaysLeft: 0, stopAtFt: null, expect: null, dayCents: 1_200, cashCents: 100_000, creditCents: 30_000, pipe: { set: 3, left: 0, openSandFt: 0, nextName: null, centsPerFt: () => 0 }, fishing: { jobs: 0, centsEach: 0 } };

describe("the driller's reckoning (arithmetic)", () => {
  it("uses the usual pace until the hole has shown its own, then the hole's", () => {
    expect(reckon(base).paceFtDay).toBe(PRIOR_FT_PER_DAY);
    expect(reckon(base).paceFrom).toBe("the usual pace");
    const own = reckon({ ...base, depthFt: 300, drillingDays: 10 });
    expect(own.paceFtDay).toBe(30);
    expect(own.paceFrom).toBe("this hole");
  });

  it("aims at the depth set before the reading, and at the reading's range otherwise; nothing without either", () => {
    expect(reckon(base).target).toBeNull();
    const reading = reckon({ ...base, depthFt: 300, drillingDays: 10, expect: { lo: 900, hi: 1_100 } });
    expect(reading.target).toEqual({ kind: "reading", loFt: 900, hiFt: 1_100 });
    expect(reading.daysLo).toBeCloseTo(20);
    expect(reading.daysHi).toBeCloseTo(800 / 30);
    expect(reading.costLoCents).toBe(Math.round(20 * 1_200));
    const set = reckon({ ...base, depthFt: 300, drillingDays: 10, expect: { lo: 900, hi: 1_100 }, stopAtFt: 600 });
    expect(set.target).toEqual({ kind: "set", loFt: 600, hiFt: 600 });
  });

  it("counts pipe and fishing as the county needs them until the hole has a record, and the rig-up still to come", () => {
    const pipe = { set: 0, left: 3, openSandFt: 0, nextName: "10-inch", centsPerFt: () => 20 };
    const r = reckon({ ...base, rigUpDaysLeft: 2, stopAtFt: 500, pipe, fishing: { jobs: 0, centsEach: 6_000 } });
    expect(r.daysLo).toBeCloseTo(2 + 500 / PRIOR_FT_PER_DAY);
    // No record yet and no open sand: no pipe counted; fishing at the county's 2.13 jobs a thousand feet.
    const extras = 2.13 * 0.5 * 6_000;
    expect(r.costLoCents).toBe(Math.round((2 + 500 / PRIOR_FT_PER_DAY) * 1_200 + extras));
    expect(r.pipe).toBeNull();
    // Open sand calls for the next string, seated midway; a hole with its own record goes by its own fishing.
    const sand = reckon({ ...base, stopAtFt: 100, pipe: { ...pipe, openSandFt: 60 }, fishing: { jobs: 0, centsEach: 0 } });
    expect(sand.costLoCents).toBe(Math.round((100 / PRIOR_FT_PER_DAY) * 1_200 + 50 * 20));
    expect(sand.pipe).toBe("10-inch");
    const own = reckon({ ...base, depthFt: 400, drillingDays: 16, stopAtFt: 800, pipe: { ...pipe, set: 2, left: 1 }, fishing: { jobs: 4, centsEach: 6_000 } });
    expect(own.costLoCents).toBe(Math.round(16 * 1_200 + (4 / 400) * 400 * 6_000));
  });

  it("says short when the money and the bank's room do not reach the middle of the target", () => {
    const enough = reckon({ ...base, depthFt: 300, drillingDays: 10, stopAtFt: 1_000 });
    expect(enough.short).toBe(false);
    expect(enough.runwayDays).toBeCloseTo(130_000 / 1_200);
    const thin = reckon({ ...base, depthFt: 300, drillingDays: 10, stopAtFt: 1_000, cashCents: 10_000, creditCents: 0 });
    expect(thin.short).toBe(true);
    expect(thin.runwayFt).toBeCloseTo((10_000 / 1_200) * 30);
  });
});

describe("in the game", () => {
  it("shows a reckoning for the company's own hole only, from the hole's own pace once it has one", () => {
    const w = firstSpudded();
    expect(reckoningFor(raw(w), w.time)!.paceFrom).toBe("the usual pace");
    runUntil(w, (x) => operationsOf(x).well!.depthFt > 200);
    const r = reckoningFor(raw(w), w.time)!;
    expect(r.paceFrom).toBe("this hole");
    expect(r.paceFtDay).toBeGreaterThan(10);
    expect(r.paceFtDay).toBeLessThan(60);
    expect(reckoningFor(raw(gameEngine.createWorld("00000000000a1eef" as never, CAMPAIGN_START)), CAMPAIGN_START)).toBeNull();
  });

  it("stop at a depth: the crew holds there, says so once, rig time runs on; drill on, or plug", () => {
    let tested = 0;
    for (let i = 0; i < 12 && tested < 2; i++) {
      const w = spudded(i);
      if (!w) continue;
      if (holdsAndResumes(w)) tested++;
    }
    expect(tested).toBe(2);
  });

  /** Set a depth 100 ft below, drill to it, check the hold; false if the hole ended first (nothing to hold). */
  function holdsAndResumes(w: WorldState): boolean {
    runUntil(w, (x) => operationsOf(x).well!.status === "drilling" && operationsOf(x).well!.depthFt > 30);
    const d = operationsOf(w).well!.depthFt;
    expect(rejected(cmd(w, "rig.stopAt", { ft: Math.floor(d) - 5 }))).toMatch(/already .* deep/);
    expect(rejected(cmd(w, "rig.stopAt", { ft: "deep" }))).toMatch(/A depth in feet/);
    const at = Math.ceil(d) + 100;
    expect(rejected(cmd(w, "rig.stopAt", { ft: at }))).toBeUndefined();
    let held = 0, t0 = 0;
    for (let h = 0; h < 60 * 24 && held === 0; h++) {
      const r = gameEngine.advance(w, w.time + 60);
      held += reports(r, "stopAt").length;
      if (held) t0 = w.time;
      const p = operationsOf(w).crew.pending;
      if (p) cmd(w, p.kind === "quit" || p.kind === "decide" ? "crew.decline" : "crew.accept", { id: p.id });
      if (operationsOf(w).well!.status !== "drilling" && operationsOf(w).well!.status !== "stuck" && operationsOf(w).well!.status !== "rigging") break;
    }
    if (!held) return false; // the hole ended (oil, or lost) above the depth set: nothing to hold
    const depth = operationsOf(w).well!.depthFt;
    expect(depth).toBeGreaterThanOrEqual(at);
    expect(depth).toBeLessThan(at + 5);
    const cash = operationsOf(w).cash;
    const r = gameEngine.advance(w, t0 + 2 * DAY);
    expect(reports(r, "stopAt")).toHaveLength(0);
    expect(operationsOf(w).well!.depthFt).toBe(depth);
    expect(operationsOf(w).cash).toBeLessThan(cash);
    expect(rejected(cmd(w, "rig.stopAt", { ft: null }))).toBeUndefined();
    gameEngine.advance(w, w.time + 3 * DAY);
    if (operationsOf(w).well!.status === "drilling") expect(operationsOf(w).well!.depthFt).toBeGreaterThan(depth);
    return true;
  }

  it("the driller says once when the money reckons short of the target, and again only after it no longer is", () => {
    const w = firstSpudded();
    runUntil(w, (x) => operationsOf(x).well!.depthFt > 80);
    cmd(w, "rig.stopAt", { ft: 2_400 });
    // Spend the company's money elsewhere (test only): leave about ten days of rig time and no credit room.
    const cash = Math.round(operationsOf(w).cash * 100);
    post(ledgerOf(w), w.time, "operating", "Test: spent elsewhere", [{ account: "operating", cents: cash - 12_000 }, { account: "cash", cents: -(cash - 12_000) }]);
    raw(w).bank.lien = true;
    let warned = 0;
    for (let h = 0; h < 48; h++) warned += reports(gameEngine.advance(w, w.time + 60), "reckoning").length;
    expect(warned).toBe(1);
    expect(reckoningFor(raw(w), w.time)!.short).toBe(true);
    // Money comes in: no longer short; then short again later: said again.
    post(ledgerOf(w), w.time, "opening", "Test: capital", [{ account: "cash", cents: 1_000_000 }, { account: "equity", cents: -1_000_000 }]);
    gameEngine.advance(w, w.time + 2 * 60);
    expect(reckoningFor(raw(w), w.time)!.short).toBe(false);
    post(ledgerOf(w), w.time, "operating", "Test: spent elsewhere", [{ account: "operating", cents: 1_000_000 }, { account: "cash", cents: -1_000_000 }]);
    let again = 0;
    for (let h = 0; h < 24; h++) again += reports(gameEngine.advance(w, w.time + 60), "reckoning").length;
    expect(again).toBe(1);
  });
});
