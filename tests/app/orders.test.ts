import { describe, expect, it } from "vitest";
import { CAMPAIGN_START, gameEngine, operationsOf, type WorldState } from "../../src/sim";
import { POSTURE_BUDGET, postureOf, pristineOrders } from "../../src/ui/Orders";
import type { Snapshot } from "../../src/app/runtime";

/** Find the Fun step 2: the three postures are only names for the company's existing standing orders. */
const cmd = (w: WorldState, type: string, payload: unknown = null) =>
  gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const snapOf = (w: WorldState) => ({ ops: operationsOf(w) }) as unknown as Snapshot;

describe("postures over standing orders", () => {
  it("reads ask as Careful, and a trusting budget as Balanced or Bold", () => {
    expect(postureOf({ authority: "ask", budgetCents: 100_000 })).toBe("careful");
    expect(postureOf({ authority: "judgement", budgetCents: 15_000 })).toBe("balanced");
    expect(postureOf({ authority: "judgement", budgetCents: POSTURE_BUDGET.balanced })).toBe("balanced");
    expect(postureOf({ authority: "judgement", budgetCents: POSTURE_BUDGET.balanced + 1 })).toBe("bold");
    expect(postureOf({ authority: "judgement", budgetCents: POSTURE_BUDGET.bold })).toBe("bold");
  });

  it("each posture's orders are ones the simulation accepts", () => {
    const w = gameEngine.createWorld("0000000000b10005" as never, CAMPAIGN_START);
    for (const b of [POSTURE_BUDGET.balanced, POSTURE_BUDGET.bold]) {
      const r = cmd(w, "crew.orders", { authority: "judgement", budgetCents: b });
      expect(r.events.some((e) => e.type === "command.rejected")).toBe(false);
      expect(operationsOf(w).crew.orders.budgetCents).toBe(b);
    }
  });

  it("only a company that has never drilled or changed its orders gets the Balanced default", () => {
    const w = gameEngine.createWorld("0000000000b10005" as never, CAMPAIGN_START);
    expect(pristineOrders(snapOf(w))).toBe(true);
    cmd(w, "crew.orders", { authority: "ask", budgetCents: 20_000 });
    expect(pristineOrders(snapOf(w))).toBe(false);
  });
});
