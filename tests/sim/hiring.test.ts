import { describe, expect, it } from "vitest";
import { createEngine, GAME_SYSTEMS, MINUTES_PER_DAY, toCalendar, operationsOf, recoveryPaths, positionOf, type Command, type WorldState } from "../../src/sim";
import { CONTRACT, depositLimits, MIN_DEPOSIT_CENTS, paceFtPerDay, termsForFt } from "../../src/sim/commercial/contracts";
import { balance, post, dollarsToCents } from "../../src/sim/company/ledger";
import { v13ToV14 } from "../../src/sim/migrations";
import { contractorDriller } from "../../src/sim/company/crew";
import { HOLE } from "../../src/sim/rush/decide";
import type { OperationsState } from "../../src/sim/operations";

/**
 * Contract-market step 4: the company hires drilling. A contractor's rig, crew and driller drill the
 * company's well on the market's terms; the company sets the hole's money aside and gets back what
 * is not billed; by the foot the contractor's driller decides fishing and lost holes at its cost; the
 * company directs the hole but never drives a hired rig's line; it waits in line with no priority.
 */
const DAY = MINUTES_PER_DAY;
const engine = createEngine(GAME_SYSTEMS);
const raw = (w: WorldState) => w.systems.operations as unknown as OperationsState;
const cmd = (w: WorldState, type: string, payload: unknown = null) => engine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const rejected = (r: ReturnType<typeof cmd>) => r.events.find((e) => e.type === "command.rejected")?.data as { reason?: string } | undefined;
const OFFSET = { x: 19.6791, y: 11.4509 };

/** The field golden's strike (tests/determinism/field.test.ts), run on until a contractor's rig stands idle and the company's own well is done. */
function idleRigWorld(): WorldState {
  const STRIKE = { surveyId: "A-121-7-5", x: 19.5791, y: 11.4509 };
  const script: Command[] = ([[1, "crew.orders", { authority: "judgement", budgetCents: 100_000 }], [1, "lease.take", { surveyId: STRIKE.surveyId, offer: "asking" }], [1, "rig.spud", { x: STRIKE.x, y: STRIKE.y }], [5, "rig.auto", { on: true }], [10, "bank.borrow", { cents: 30_000 }],
    ...Array.from({ length: 40 }, (_, i) => [6 + i * 4, "rig.fish", null] as const), ...Array.from({ length: 20 }, (_, i) => [30 + i * 6, "prod.cap", null] as const)] as const)
    .map(([d, type, payload]) => ({ t: d * DAY + 7 * 60, actor: "player", type, payload: payload as Command["payload"] })).sort((a, b) => a.t - b.t);
  const w = engine.createWorld("0000000000b10005", 0);
  for (let d = 1; d <= 900; d++) {
    engine.advance(w, d * DAY, { commands: script.filter((c) => c.t > (d - 1) * DAY && c.t <= d * DAY) });
    const o = raw(w);
    const idle = (o.rush.contractors ?? []).some((c) => !c.left && c.wellId === null);
    if (d > 150 && idle && o.well?.status !== "drilling" && o.well?.status !== "rigging" && o.well?.status !== "stuck") return w;
  }
  throw new Error("no idle rig");
}
const idleContractor = (w: WorldState) => (raw(w).rush.contractors ?? []).find((c) => !c.left && c.wellId === null)!;
/** Run until the company's current well is done. */
function untilDone(w: WorldState, days = 400): void {
  for (let d = 0; d < days && ["rigging", "drilling", "stuck"].includes(raw(w).well!.status); d++) engine.advance(w, w.time + DAY);
}

describe("before any strike", () => {
  it("there is no rig to hire, and no path that says there is", () => {
    const w = engine.createWorld("b1ac6017d0000001", 0);
    const r = rejected(cmd(w, "hire.wait", { x: 1, y: 1, depositCents: MIN_DEPOSIT_CENTS }));
    expect(r?.reason).toMatch(/No drilling contractor has come to the county/);
    expect(operationsOf(w).hire).toBeNull();
    expect(recoveryPaths(positionOf(raw(w), w.seed, w.time)).some((p) => p.kind === "hire" || p.kind === "awaitingRig")).toBe(false);
  });
});

describe("hiring a contractor's rig", () => {
  it("drills the company's well with the contractor's driller; the deposit pays the bill and the rest comes back; the contractor is paid exactly that", () => {
    const w = idleRigWorld();
    const rig = idleContractor(w);
    const books0 = structuredClone(raw(w).commercial!.books![rig.id]!);
    const cash0 = balance(raw(w).ledger, "cash");
    const deposit = 70_000;
    expect(rejected(cmd(w, "hire.engage", { ...OFFSET, contractorId: rig.id, depositCents: deposit }))).toBeUndefined();
    const well = raw(w).well!;
    expect(well.hired?.contractor).toBe(rig.id);
    expect(well.driller).toBe(rig.driller!.id);
    expect(well.auto).toBe(true);
    expect(balance(raw(w).ledger, "deposit")).toBe(deposit);
    // No hands on a hired rig's line.
    for (const t of ["rig.feed", "rig.auto", "rig.bail", "rig.dress"]) expect(rejected(cmd(w, t, { on: false }))?.reason, t).toMatch(/contractor's crew works the tools/);
    untilDone(w);
    const o = raw(w);
    const done = o.past.length && o.well!.status !== "drilling" ? o.well! : o.well!;
    expect(["gusher", "dry"]).toContain(done.status);
    expect(balance(o.ledger, "deposit")).toBe(0);
    const settled = o.ledger.entries.find((e) => e.memo.startsWith(`Settled with ${rig.name}`))!;
    const owed = settled.lines.find((l) => l.account === "drilling")?.cents ?? 0;
    expect(owed).toBeLessThanOrEqual(deposit);
    const b = o.commercial!.books![rig.id]!;
    // What left the company's deposit is what the contractor earned for the hole: not a cent appears or vanishes between them (I1).
    expect(b.earnedCents - books0.earnedCents).toBe(owed);
    expect(b.jobs).toBe(books0.jobs + 1);
    // The company's cash moved by its derrick, the bill, and whatever it bought for the hole itself (pipe, capping).
    const pipe = o.ledger.entries.filter((e) => e.ref?.wellId === done.id && !e.memo.startsWith("Settled") && !e.memo.startsWith("Set aside") && !e.memo.startsWith("Derrick")).reduce((a, e) => a + (e.lines.find((l) => l.account === "cash")?.cents ?? 0), 0);
    expect(balance(o.ledger, "cash") - cash0).toBe(-dollarsToCents(350) - owed + pipe);
    // Beaumont keeps the driller's record; the contractor keeps its note of the hole; the rig is free.
    expect(o.rush.drillerRecords![rig.driller!.id]!.wells).toBeGreaterThan(0);
    expect(o.commercial!.notes![rig.id]!.some((n) => n.for === "the company")).toBe(true);
    expect(o.rush.contractors!.find((c) => c.id === rig.id)!.wellId === done.id).toBe(false);
    // It learnt its pace from a hole worked foot by foot.
    expect(b.fullFeet).toBeGreaterThan(0);
  });

  it("by the foot a hole the contractor's driller gives up as lost earns the contractor nothing; it paid its own fishing; the deposit comes back whole", () => {
    const w = idleRigWorld();
    const rig = idleContractor(w);
    const b0 = structuredClone(raw(w).commercial!.books![rig.id]!);
    cmd(w, "hire.engage", { ...OFFSET, contractorId: rig.id, depositCents: 70_000 });
    expect(raw(w).well!.hired!.form).toBe("footage");
    untilDone(w);
    const done = raw(w).well!;
    // This offset runs in quicksand: the contractor's driller fishes at its cost, then gives the hole up.
    expect(done.outcome).toMatch(/has given the .* up as lost .* the contractor's loss/);
    expect(done.fishCount).toBeGreaterThan(0);
    const settled = raw(w).ledger.entries.find((e) => e.memo.startsWith(`Settled with ${rig.name}`))!;
    expect(settled.lines.find((l) => l.account === "drilling")).toBeUndefined();
    expect(settled.lines.find((l) => l.account === "cash")!.cents).toBe(70_000);
    const fishingOnCompany = raw(w).ledger.entries.filter((e) => e.ref?.wellId === done.id && /Fishing|Swaging/.test(e.memo));
    expect(fishingOnCompany).toEqual([]);
    const b = raw(w).commercial!.books![rig.id]!;
    expect(b.earnedCents).toBe(b0.earnedCents);
    expect(b.lostByFoot).toBe(b0.lostByFoot + 1);
    expect(b.spentCents - b0.spentCents).toBeGreaterThanOrEqual(done.fishCount * 6_000);
  });

  it("by the day the company pays every day from its deposit, and the contractor is paid exactly that", () => {
    const w = idleRigWorld();
    const rig = idleContractor(w);
    // A contractor short of money drills only by the day.
    raw(w).commercial!.books![rig.id]!.cashCents = 5_000;
    const b0 = structuredClone(raw(w).commercial!.books![rig.id]!);
    cmd(w, "hire.engage", { ...OFFSET, contractorId: rig.id, depositCents: 63_000 });
    const h = raw(w).well!.hired!;
    expect(h).toMatchObject({ form: "day", limitDays: 30, limitFt: null });
    expect(rejected(cmd(w, "rig.fish"))?.reason).not.toMatch(/contractor's cost/);
    untilDone(w);
    const done = raw(w).well!;
    const settled = raw(w).ledger.entries.find((e) => e.memo.startsWith(`Settled with ${rig.name}`))!;
    const owed = settled.lines.find((l) => l.account === "drilling")!.cents;
    const days = Math.max(1, Math.ceil((settled.t - done.spudAt) / DAY));
    expect(owed).toBe(Math.min(days, 30) * CONTRACT.dayRateCents);
    expect(raw(w).commercial!.books![rig.id]!.earnedCents - b0.earnedCents).toBe(owed);
  });

  it("by the foot the operator cannot fish or give a stuck hole up: those are the contractor's calls", () => {
    const w = idleRigWorld();
    const rig = idleContractor(w);
    cmd(w, "hire.engage", { ...OFFSET, contractorId: rig.id, depositCents: 40_000 });
    const well = raw(w).well!;
    expect(well.hired!.form).toBe("footage");
    well.status = "stuck";
    expect(rejected(cmd(w, "rig.fish"))?.reason).toMatch(/fishing is .*'s call and the contractor's cost/);
    expect(rejected(cmd(w, "rig.abandon"))?.reason).toMatch(/whether the stuck hole is lost is .*'s call/);
  });

  it("the deposit sets how deep (by the foot) or how long (by the day); the hole stops there, warned first", () => {
    expect(depositLimits(60_000, "footage")).toEqual({ limitFt: 1_000, limitDays: null });
    expect(depositLimits(63_000, "day")).toEqual({ limitFt: null, limitDays: 30 });
    const w = idleRigWorld();
    const rig = idleContractor(w);
    raw(w).commercial!.books![rig.id]!.cashCents = 5_000;
    // Away from the quicksand of the offset: the strike's own survey, a little west.
    cmd(w, "hire.engage", { x: 19.4791, y: 11.4509, contractorId: rig.id, depositCents: MIN_DEPOSIT_CENTS });
    const h = raw(w).well!.hired!;
    expect(h.limitDays).toBe(15);
    const events: string[] = [];
    for (let d = 0; d < 60 && ["rigging", "drilling", "stuck"].includes(raw(w).well!.status); d++) {
      for (const e of engine.advance(w, w.time + DAY).events) { const m = (e.data as { message?: string })?.message; if (m) events.push(m); }
    }
    const done = raw(w).well!;
    if (done.status === "dry" && /deposit's 15 days are run/.test(done.outcome!)) {
      expect(events.some((m) => /of the deposit's 15 days. Set more aside to go on/.test(m))).toBe(true);
      expect(Math.ceil((raw(w).ledger.entries.find((e) => e.memo.startsWith("Settled"))!.t - done.spudAt) / DAY)).toBe(15);
    } else {
      // The hole ended on its own first (oil, gas or the operator's stop): still within the deposit.
      expect(Math.ceil((raw(w).ledger.entries.find((e) => e.memo.startsWith("Settled"))!.t - done.spudAt) / DAY)).toBeLessThanOrEqual(15);
    }
  });

  it("the company waits in line behind ventures already waiting, with no priority; its turn comes when a rig comes free", () => {
    const w = idleRigWorld();
    const r = raw(w).rush;
    // Every rig at work, and a venture of another operator's already waiting.
    for (const c of r.contractors ?? []) if (!c.left && c.wellId === null) c.left = { at: w.time, why: "slack" };
    r.waiting = [{ id: "vt-first", operator: "the Calcasieu Oil Co.", surveyId: "B-1", x: 18.9, y: 11.2, since: w.time - DAY }];
    expect(rejected(cmd(w, "hire.wait", { ...OFFSET, depositCents: 40_000 }))).toBeUndefined();
    expect(raw(w).rush.waiting!.map((v) => v.id)[0]).toBe("vt-first");
    expect(operationsOf(w).hire!.waiting!.place).toBe(2);
    expect(recoveryPaths(positionOf(raw(w), w.seed, w.time)).some((p) => p.kind === "awaitingRig")).toBe(true);
    expect(rejected(cmd(w, "hire.cancel"))).toBeUndefined();
    expect(raw(w).rush.waiting!.some((v) => v.company)).toBe(false);
  });

  it("I5: what the company is offered does not answer to its money", () => {
    const a = idleRigWorld();
    const b = structuredClone(a);
    post(raw(b).ledger, b.time, "opening", "A windfall", [{ account: "cash", cents: 5_000_000 }, { account: "equity", cents: -5_000_000 }]);
    expect(operationsOf(b).hire).toEqual(operationsOf(a).hire);
  });
});

describe("pace learning", () => {
  it("a contractor reckons a hole at its own pace once it has worked one foot by foot, and stands to lose more on a slow one", () => {
    expect(paceFtPerDay(undefined)).toBe(HOLE.ftPerDay);
    const slow = { fullFeet: 1_000, fullDrillDays: 100 };
    expect(paceFtPerDay(slow)).toBe(10);
    // Cash enough for a 1,000 ft hole at the county's pace, not at its own.
    const cash = Math.ceil((HOLE.rigUpDays + 1_000 / HOLE.ftPerDay) * CONTRACT.workDayCents);
    expect(termsForFt(cash, 1_000)).toBe("footage");
    expect(termsForFt(cash, 1_000, slow)).toBe("day");
  });
});

describe("schema 14 migration", () => {
  it("gives every contractor its driller, from the seed and its id", () => {
    const w = { seed: "0000000000b10005", systems: { operations: { rush: { contractors: [{ id: "ct-3", wellId: null }] } } } };
    const out = v13ToV14(w) as unknown as { systems: { operations: { rush: { contractors: { driller: unknown }[] } } } };
    expect(out.systems.operations.rush.contractors[0]!.driller).toEqual(contractorDriller("0000000000b10005", "ct-3"));
  });
});

describe("foreclosure (step 5's fix to a step 4 behaviour)", () => {
  it("the bank seizes the company's own rig, not the contractor's: a hired hole drills on", () => {
    const w = idleRigWorld();
    // Late in a month, with a rig still idle: the month's end comes while the hired hole is drilling.
    for (let d = 0; d < 400 && !(toCalendar(w.time).day >= 26 && (raw(w).rush.contractors ?? []).some((c) => !c.left && c.wellId === null)); d++) engine.advance(w, w.time + DAY);
    const rig = idleContractor(w);
    expect(rejected(cmd(w, "hire.engage", { ...OFFSET, contractorId: rig.id, depositCents: 70_000 }))).toBeUndefined();
    const hole = raw(w).well!;
    expect(hole.hired?.contractor).toBe(rig.id);
    // One strike already, and this month's interest more than the company has: the bank forecloses at the month's end.
    const o = raw(w);
    o.bank.strikes = 1;
    o.bank.accrued = (Math.max(0, balance(o.ledger, "cash")) + 1_000_000) * 36_500;
    // To the month's end, an hour at a time, noting whether the hole was still being drilled when the bank came.
    let goingWhenSeized = false;
    for (let h = 0; h < 40 * 24 && o.bank.rigOwned; h++) {
      const going = ["rigging", "drilling", "stuck"].includes(o.well!.status);
      engine.advance(w, w.time + 60);
      if (!o.bank.rigOwned) goingWhenSeized = going;
    }
    expect(o.bank.rigOwned).toBe(false);
    expect(goingWhenSeized).toBe(true);
    // The hired hole was not abandoned by the seizure (it ends, if it has ended, for its own reasons).
    expect(raw(w).well!.id).toBe(hole.id);
    expect(raw(w).well!.outcome ?? "").not.toMatch(/seized/);
  });
});

describe("step 5.1: the company's idle rig while a contractor drills the company's hole", () => {
  it("may be sold, and the company may hire a driller; the fixed contract is not refused as busy; venture work waits (one hole at a time)", () => {
    const w = idleRigWorld();
    const rig = idleContractor(w);
    expect(rejected(cmd(w, "hire.engage", { ...OFFSET, contractorId: rig.id, depositCents: 70_000 }))).toBeUndefined();
    expect(raw(w).well!.hired).toBeTruthy();
    // The lifeline's own terms decide it (this company is not lean), not a false "busy".
    const c = rejected(cmd(w, "company.contract"));
    expect(c?.reason ?? "").not.toMatch(/busy/);
    // Venture work: one hole at a time while the hired hole runs (the engine works one hole until M11).
    cmd(w, "contract.forHire", { form: "footage" });
    engine.advance(w, w.time + DAY);
    expect(["rigging", "drilling", "stuck"]).toContain(raw(w).well!.status);
    expect(raw(w).offer ?? null).toBeNull();
    // A new driller may be hired: the company's man is on no hole.
    const man = raw(w).crew.candidates[0]!;
    expect(rejected(cmd(w, "crew.hire", { id: man.id }))).toBeUndefined();
    expect(raw(w).crew.driller.id).toBe(man.id);
    // The idle rig may be sold; the hired hole drills on.
    const hole = raw(w).well!.id;
    expect(rejected(cmd(w, "company.sellRig"))).toBeUndefined();
    expect(raw(w).bank.rigOwned).toBe(false);
    expect(raw(w).well!.id).toBe(hole);
  });

  it("a lean company's idle rig may take the fixed contract while a contractor drills its hole", () => {
    const w = idleRigWorld();
    const rig = idleContractor(w);
    expect(rejected(cmd(w, "hire.engage", { ...OFFSET, contractorId: rig.id, depositCents: 70_000 }))).toBeUndefined();
    // Make the company lean: its cash goes to the bank (repaying debt), leaving less than another well would need.
    const o = raw(w);
    const cash = balance(o.ledger, "cash");
    post(o.ledger, w.time, "bank", "test: cash drawn down", [{ account: "cash", cents: -(cash - 20_000) }, { account: "equity", cents: cash - 20_000 }]);
    const r = rejected(cmd(w, "company.contract"));
    expect(r).toBeUndefined();
    expect(raw(w).contract).toBeTruthy();
    expect(raw(w).well!.hired).toBeTruthy();
  });
});
