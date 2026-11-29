import { describe, expect, it } from "vitest";
import { createEngine, GAME_SYSTEMS, knowledgeOf, MINUTES_PER_DAY, type Command, type WorldState } from "../../src/sim";
import { affordableFt, CONTRACT, leaves, priorJobCents, reckonedDays, settlement, termsFor, ventureCapitalCents } from "../../src/sim/commercial/contracts";
import { HOLE } from "../../src/sim/rush/decide";
import { v12ToV13 } from "../../src/sim/migrations";
import type { OperationsState } from "../../src/sim/operations";

/**
 * Contract-market step 3: money between other operators' ventures and their contractors. A venture
 * commits its capital; a contractor drills by the foot (carrying the hole's risk) only when it can
 * stand to lose the hole, else by the day; the hole is settled when it is done; an idle rig costs its
 * keep; a contractor ships out when its money is gone or the work in view no longer pays the waiting,
 * and one that left with money comes back first when rigs are wanted again.
 */
const DAY = MINUTES_PER_DAY;
const engine = createEngine(GAME_SYSTEMS);
const raw = (w: WorldState) => w.systems.operations as unknown as OperationsState;

/** The field golden (tests/determinism/field.test.ts): a strike, an offset, and five years of the Rush. */
function fieldRun(days: number, each?: (w: WorldState, d: number) => void): WorldState {
  const STRIKE = { surveyId: "A-121-7-5", x: 19.5791, y: 11.4509 }, OFFSET = { x: 19.6791, y: 11.4509 };
  const script: Command[] = ([[1, "crew.orders", { authority: "judgement", budgetCents: 100_000 }], [1, "lease.take", { surveyId: STRIKE.surveyId, offer: "asking" }], [1, "rig.spud", { x: STRIKE.x, y: STRIKE.y }], [5, "rig.auto", { on: true }], [10, "bank.borrow", { cents: 30_000 }],
    ...Array.from({ length: 40 }, (_, i) => [6 + i * 4, "rig.fish", null] as const), ...Array.from({ length: 20 }, (_, i) => [30 + i * 6, "prod.cap", null] as const),
    [200, "rig.spud", OFFSET], [204, "rig.auto", { on: true }],
    ...Array.from({ length: 40 }, (_, i) => [206 + i * 4, "rig.fish", null] as const), ...Array.from({ length: 20 }, (_, i) => [230 + i * 6, "prod.cap", null] as const)] as const)
    .map(([d, type, payload]) => ({ t: d * DAY + 7 * 60, actor: "player", type, payload: payload as Command["payload"] })).sort((a, b) => a.t - b.t);
  const w = engine.createWorld("0000000000b10005", 0);
  for (let d = 1; d <= days; d++) {
    engine.advance(w, d * DAY, { commands: script.filter((c) => c.t > (d - 1) * DAY && c.t <= d * DAY) });
    each?.(w, d);
  }
  return w;
}

describe("the arithmetic of a contract", () => {
  it("a venture is never billed past the money it set aside, by the foot or by the day, whatever the hole", () => {
    for (let k = 0; k <= 100; k++) {
      const capital = ventureCapitalCents(k / 100);
      const left = capital - CONTRACT.derrickCents;
      for (const form of ["footage", "day"] as const) {
        const ft = affordableFt(capital, form);
        expect(Number.isInteger(ft)).toBe(true);
        // A hole to the full affordable depth, as the rivals' resolution makes it (whole feet, days rounded up).
        const days = Math.ceil(HOLE.rigUpDays + ft / HOLE.ftPerDay);
        expect(settlement(form, ft, days, false).owedCents, `${form} at purse ${k / 100}`).toBeLessThanOrEqual(left);
      }
    }
  });

  it("by the foot a lost hole earns the contractor nothing; by the day the venture pays every day", () => {
    expect(settlement("footage", 900, 29, true)).toEqual({ owedCents: 0, costCents: 29 * CONTRACT.workDayCents });
    expect(settlement("footage", 900, 29, false).owedCents).toBe(900 * CONTRACT.footageCents);
    expect(settlement("day", 900, 29, true).owedCents).toBe(29 * CONTRACT.dayRateCents);
  });

  it("a contractor drills by the foot only when it can stand to lose the hole", () => {
    const capital = ventureCapitalCents(0.5);
    const exposure = Math.ceil(reckonedDays(affordableFt(capital, "footage")) * CONTRACT.workDayCents);
    expect(termsFor(exposure, capital)).toBe("footage");
    expect(termsFor(exposure - 1, capital)).toBe("day");
  });

  it("an idle contractor ships out when its money is gone, or when the waiting would cost more than a job clears", () => {
    expect(leaves(CONTRACT.railCents, 1, 0.5, priorJobCents)).toBe("broke");
    expect(leaves(100_000, 1, 0, priorJobCents)).toBe("slack");
    // Fourth in line at one venture in twenty days: 80 days' keep against what a job clears and the fare out.
    expect(leaves(100_000, 4, 0.05, 80 * CONTRACT.idleDayCents - CONTRACT.railCents + 1)).toBeNull();
    expect(leaves(100_000, 4, 0.05, 80 * CONTRACT.idleDayCents - CONTRACT.railCents - 1)).toBe("slack");
  });
});

describe("five years of the field's Rush, with money", () => {
  it("every contractor's books balance every day; no venture is billed past its money; contracts follow the rigs", () => {
    const arrivals = new Map<string, number>();
    fieldRun(5 * 365, (w) => {
      const r = raw(w).rush;
      const c = raw(w).commercial;
      for (const k of r.contractors ?? []) {
        const b = c?.books?.[k.id];
        expect(b, k.id).toBeDefined();
        if (!arrivals.has(k.id)) arrivals.set(k.id, b!.cashCents + b!.spentCents - b!.earnedCents);
        // Money in = money out: what it came with, plus what ventures paid, less what it spent.
        expect(b!.cashCents, k.id).toBe(arrivals.get(k.id)! + b!.earnedCents - b!.spentCents);
        expect(b!.unpaidCents, `${k.id} billed past a venture's money`).toBe(0);
        if (k.left) expect(k.wellId, `${k.id} gone but on a well`).toBeNull();
        if (k.wellId) expect(c!.contracts?.[k.wellId]?.contractor, `${k.wellId} has a contract with its rig`).toBe(k.id);
      }
      for (const wellId of Object.keys(c?.contracts ?? {})) expect(r.wells.find((x) => x.id === wellId)?.status, `contract on ${wellId}`).toBe("drilling");
    });
    for (const v of arrivals.values()) expect(v).toBe(CONTRACT.arrivalCashCents);
  });

  it("a new contractor comes only when no contractor that left with money could come back instead", () => {
    let known = new Set<string>();
    fieldRun(5 * 365, (w) => {
      const r = raw(w).rush;
      const books = raw(w).commercial?.books ?? {};
      for (const c of r.contractors ?? []) {
        if (known.has(c.id)) continue;
        // A new contractor today: every one that left for want of work had too little for the fare back.
        for (const o of (r.contractors ?? []).filter((x) => known.has(x.id) && x.left?.why === "slack")) expect(books[o.id]!.cashCents, `${o.id} could have come back`).toBeLessThan(CONTRACT.railCents);
      }
      known = new Set((r.contractors ?? []).map((c) => c.id));
    });
  });

  it("rigs ship out when the work dries up, and one that left with money is the one that comes back", () => {
    const w = fieldRun(5 * 365);
    const r = raw(w).rush;
    const news = knowledgeOf(w).evidence.filter((e) => e.kind === "news").map((e) => (e as { text: string }).text);
    expect(news.filter((t) => /has shipped its rig out of Beaumont by rail/.test(t)).length).toBeGreaterThan(0);
    const back = news.filter((t) => /has come back to Beaumont by rail, for hire\.$/.test(t));
    expect(back.length).toBeGreaterThan(0);
    // The one that came back is an existing contractor (same name, same books), not a new one.
    const name = back[0]!.replace(/'s rig has come back.*$/, "");
    const c = r.contractors!.find((k) => k.name.toLowerCase() === name.toLowerCase())!;
    expect(c).toBeDefined();
    expect(raw(w).commercial!.books![c.id]!.jobs).toBeGreaterThan(1);
    // A contractor that went broke never comes back: none here did.
    expect(r.contractors!.every((k) => k.left?.why !== "broke")).toBe(true);
  });
});

describe("schema 13 migration", () => {
  it("gives every contractor a newcomer's books, and the wells being drilled a contract paid in full by the foot", () => {
    const w = { systems: { operations: { rush: { wells: [{ id: "rv-1", status: "dry", spudAt: 10 }, { id: "rv-2", status: "drilling", spudAt: 20 }], contractors: [{ id: "ct-3", wellId: "rv-2" }, { id: "ct-4", wellId: null }] }, commercial: { rigsEnRoute: 1 } } } };
    const out = v12ToV13(w) as unknown as { systems: { operations: { commercial: { rigsEnRoute: number; books: Record<string, { cashCents: number }>; contracts: Record<string, unknown> } } } };
    const c = out.systems.operations.commercial;
    expect(c.rigsEnRoute).toBe(1);
    expect(Object.keys(c.books)).toEqual(["ct-3", "ct-4"]);
    expect(c.books["ct-3"]!.cashCents).toBe(CONTRACT.arrivalCashCents);
    expect(c.contracts).toEqual({ "rv-2": { contractor: "ct-3", form: "footage", capitalCents: null, startedAt: 20 } });
  });

  it("leaves a world with no contractor as it was", () => {
    const w = { systems: { operations: { rush: { wells: [], contractors: [] } } } };
    expect(v12ToV13(w)).toEqual(w);
  });
});
