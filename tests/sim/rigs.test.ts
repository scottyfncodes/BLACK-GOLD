import { describe, expect, it } from "vitest";
import { strikeWorld } from "../fixtures/strike";
import { createEngine, GAME_SYSTEMS, MINUTES_PER_DAY, type Command, type WorldState } from "../../src/sim";
import { activeHole, companyHoles, companyRigs, holesBegun, latestHole, pulling, rigJob, type Job } from "../../src/sim/company/rigs";
import type { OperationsState } from "../../src/sim/operations";

/**
 * The rig-and-job foundation (step 5 decision D7). The engine asks what the company's rig is doing,
 * and which is the company's hole, through one model (src/sim/company/rigs.ts) read from the
 * fields that hold the answer. These tests hold the model to the rules the engine used before it
 * existed, every day of a long run, and keep the rig's jobs exclusive.
 */
const DAY = MINUTES_PER_DAY;
const engine = createEngine(GAME_SYSTEMS);
const raw = (w: WorldState) => w.systems.operations as unknown as OperationsState;
const cmd = (w: WorldState, type: string, payload: unknown = null) => engine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });

/** The rules as the engine wrote them out before the model (step 4's rig.ts), for comparison. */
function before(o: OperationsState): { active: boolean; job: Job["kind"] } {
  const w = o.well;
  const active = !!w && (w.status === "rigging" || w.status === "drilling" || w.status === "stuck");
  const job = o.contract ? "contract" : w?.pullingUntil ? "pulling" : active && !w!.hired ? "own" : "idle";
  return { active, job };
}

/** The field golden's script (tests/determinism/field.test.ts): a strike, an offset, the Rush. */
const STRIKE = { surveyId: "A-121-7-5", x: 19.5791, y: 11.4509 };
const OFFSET = { x: 19.6791, y: 11.4509 };
const script: Command[] = ([
  [1, "crew.orders", { authority: "judgement", budgetCents: 100_000 }],
  [1, "lease.take", { surveyId: STRIKE.surveyId, offer: "asking" }],
  [1, "rig.spud", { x: STRIKE.x, y: STRIKE.y }],
  [5, "rig.auto", { on: true }],
  [10, "bank.borrow", { cents: 30_000 }],
  ...Array.from({ length: 40 }, (_, i) => [6 + i * 4, "rig.fish", null] as const),
  ...Array.from({ length: 20 }, (_, i) => [30 + i * 6, "prod.cap", null] as const),
  [200, "rig.spud", OFFSET],
  [204, "rig.auto", { on: true }],
  ...Array.from({ length: 40 }, (_, i) => [206 + i * 4, "rig.fish", null] as const),
  ...Array.from({ length: 20 }, (_, i) => [230 + i * 6, "prod.cap", null] as const),
] as const).map(([d, type, payload]) => ({ t: d * DAY + 7 * 60, actor: "player", type, payload: payload as Command["payload"] })).sort((a, b) => a.t - b.t);

describe("the company's rig and its job", () => {
  it("a new company has one rig, idle, and no hole", () => {
    const w = engine.createWorld("0000000000b10005", 0);
    expect(companyRigs(raw(w))).toEqual([{ id: "own", job: { kind: "idle" } }]);
    expect(activeHole(raw(w))).toBeNull();
    expect(latestHole(raw(w))).toBeNull();
    expect(holesBegun(raw(w))).toBe(0);
  });

  it("agrees with the engine's old rules every day of the field golden's five years, with one job at a time", () => {
    const w = strikeWorld(engine);
    const seen = new Set<string>();
    for (let d = 1; d <= 5 * 365; d++) {
      engine.advance(w, d * DAY, { commands: script.filter((c) => c.t > (d - 1) * DAY && c.t <= d * DAY) });
      const o = raw(w);
      const b = before(o);
      const job = rigJob(o);
      expect(job.kind, `day ${d}`).toBe(b.job);
      expect(!!activeHole(o), `day ${d}`).toBe(b.active);
      // Exclusive: never out on contract with a hole of its own going or casing coming out.
      expect([!!o.contract, !!o.well?.pullingUntil, b.active].filter(Boolean).length, `day ${d}`).toBeLessThanOrEqual(1);
      expect(companyHoles(o).length).toBe(holesBegun(o));
      seen.add(job.kind);
    }
    expect([...seen].sort()).toEqual(["idle", "own"]);
    expect(holesBegun(raw(w))).toBe(2);
  });

  it("reads each job from what is stored: the fixed contract, pulling casing, a hole of its own, a hired hole", () => {
    // The commands that set these are tested where they live; here, the model's reading of them.
    const w = engine.createWorld("0000000000b10005", 0);
    cmd(w, "lease.take", { surveyId: STRIKE.surveyId, offer: "asking" });
    cmd(w, "rig.spud", { x: STRIKE.x, y: STRIKE.y });
    const o = raw(w);
    const hole = o.well!;
    expect(rigJob(o)).toEqual({ kind: "own", wellId: hole.id });
    expect(activeHole(o)).toBe(hole);
    // A hired hole is the company's hole in progress, but not a job of its own rig (step 4).
    hole.hired = { contractor: "ct-1", form: "footage", depositCents: 70_000, limitFt: 1_166, limitDays: null };
    expect(rigJob(o)).toEqual({ kind: "idle" });
    expect(activeHole(o)).toBe(hole);
    delete hole.hired;
    hole.status = "dry";
    expect(activeHole(o)).toBeNull();
    expect(latestHole(o)).toBe(hole);
    hole.pullingUntil = w.time + 3 * DAY;
    expect(rigJob(o)).toEqual({ kind: "pulling", wellId: hole.id, until: w.time + 3 * DAY });
    expect(pulling(o)).toBe(hole);
    hole.pullingUntil = null;
    o.contract = { until: w.time + 30 * DAY };
    expect(rigJob(o)).toEqual({ kind: "contract", until: w.time + 30 * DAY });
    expect(companyRigs(o)).toEqual([{ id: "own", job: { kind: "contract", until: w.time + 30 * DAY } }]);
  });

  it("a company without a rig has no rigs", () => {
    const w = engine.createWorld("0000000000b10005", 0);
    cmd(w, "company.sellRig");
    expect(companyRigs(raw(w))).toEqual([]);
  });
});
