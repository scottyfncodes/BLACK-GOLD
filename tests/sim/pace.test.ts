import { describe, expect, it } from "vitest";
import { CAMPAIGN_START, gameEngine, operationsOf, printedMap, toCalendar, type WorldState } from "../../src/sim";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { post } from "../../src/sim/company/ledger";
import { BREAKDOWN, isRestDay, SUNDAY_WORDS } from "../../src/sim/drilling/pace";

/**
 * Step 5.2: the crew's Sunday and the rig's breakdowns (src/sim/drilling/pace.ts). No hole is made on a
 * Sunday and no work is begun; a breakdown has one of the diary's causes and lasts its hours, then the
 * rig runs again and drilling resumes; a rig nobody works does not break down.
 */
const cmd = (w: WorldState, type: string, payload: unknown = null) => gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
type Report = { type: string; data?: { kind?: string; message?: string } };
const reports = (r: { events: unknown[] }, kind: string) => (r.events as Report[]).filter((e) => e.type === "rig.report" && e.data?.kind === kind);

/** A hole spudded beside the first hill of world i, rigged up, with money to drill on (a test fixture). */
function rigged(i: number): WorldState | null {
  const seed = (0xa0000 + i * 7919).toString(16).padStart(16, "0");
  const hill = printedMap(seed as never).hills[0];
  if (!hill) return null;
  const at = { x: hill.x + 0.3, y: hill.y + 0.2 };
  const sv = SURVEYS.find((s) => insidePoly(s.poly, at.x, at.y));
  if (!sv) return null;
  const w = gameEngine.createWorld(seed as never, CAMPAIGN_START);
  const ledger = (w.systems.operations as unknown as { ledger: Parameters<typeof post>[0] }).ledger;
  post(ledger, w.time, "opening", "Test fixture: money to drill on", [{ account: "cash", cents: 500_000 }, { account: "equity", cents: -500_000 }]);
  cmd(w, "lease.take", { surveyId: sv.id, offer: "asking" });
  cmd(w, "rig.spud", at);
  gameEngine.advance(w, w.time + 3 * 24 * 60 + 10);
  return w;
}

describe("Sunday and breakdowns (step 5.2)", () => {
  it("on Sunday no hole is made and no breakdown begins; on Monday the driller goes on", () => {
    let sundays = 0;
    for (let i = 0; i < 12 && sundays < 6; i++) {
      const w = rigged(i);
      if (!w) continue;
      cmd(w, "rig.auto", { on: true });
      for (let h = 0; h < 30 * 24; h++) {
        const o = operationsOf(w).well!;
        if (o.status === "dry" || o.status === "gusher") break;
        const sunday = isRestDay(toCalendar(w.time).weekday) && isRestDay(toCalendar(w.time + 60).weekday);
        const d0 = o.depthFt;
        const r = gameEngine.advance(w, w.time + 60);
        const p = operationsOf(w).crew.pending;
        if (p) cmd(w, p.kind === "quit" || p.kind === "decide" ? "crew.decline" : "crew.accept", { id: p.id });
        if (!sunday) continue;
        expect(operationsOf(w).well!.depthFt, "no hole on Sunday").toBe(d0);
        expect(reports(r, "breakdown"), "no breakdown begins on Sunday").toHaveLength(0);
        if (toCalendar(w.time).hour === 23) sundays++;
      }
    }
    expect(sundays).toBeGreaterThanOrEqual(6);
  });

  it("a breakdown has one of the diary's causes, lasts its hours, and the rig runs again and makes hole", () => {
    let seen = 0, working = 0;
    for (let i = 0; i < 40 && seen < 12; i++) {
      const w = rigged(i);
      if (!w) continue;
      cmd(w, "rig.auto", { on: true });
      let down: { at: number; what: string } | null = null;
      for (let h = 0; h < 120 * 24; h++) {
        const o = operationsOf(w).well!;
        if (o.status === "dry" || o.status === "gusher") break;
        if (!isRestDay(toCalendar(w.time).weekday)) working++;
        const r = gameEngine.advance(w, w.time + 60);
        const p = operationsOf(w).crew.pending;
        if (p) cmd(w, p.kind === "quit" || p.kind === "decide" ? "crew.decline" : "crew.accept", { id: p.id });
        const b = reports(r, "breakdown")[0];
        if (b) {
          const what = b.data!.message!.split(":")[0]!;
          expect(BREAKDOWN.causes.map((c) => c.what)).toContain(what);
          // The rig view shows what broke while it is repaired.
          expect(operationsOf(w).well!.busy).toMatchObject({ op: "repair", what });
          down = { at: w.time, what };
        }
        if (down && reports(r, "repaired").length) {
          const c = BREAKDOWN.causes.find((x) => x.what === down!.what)!;
          const hours = (w.time - down.at) / 60;
          expect(hours).toBeGreaterThanOrEqual(c.minHours - 1);
          expect(hours).toBeLessThanOrEqual(c.maxHours + 1);
          expect(operationsOf(w).well!.busy?.op).not.toBe("repair");
          // Recovery: the driller makes hole again within a day and a half (a Sunday may come between).
          const look = structuredClone(w), d1 = operationsOf(look).well!.depthFt;
          let resumed = false;
          for (let k = 0; k < 36 && !resumed; k++) {
            gameEngine.advance(look, look.time + 60);
            const lw = operationsOf(look).well!;
            resumed = lw.depthFt > d1 + 0.05 || lw.status === "dry" || lw.status === "gusher";
          }
          expect(resumed, "drilling resumes after the repair").toBe(true);
          seen++;
          down = null;
        }
      }
    }
    expect(seen).toBeGreaterThanOrEqual(12);
    // About one breakdown in thirteen working days (hours counted while the hole was going; loose bounds).
    expect(seen / (working / 24)).toBeGreaterThan(BREAKDOWN.perWorkingDay / 3);
    expect(seen / (working / 24)).toBeLessThan(BREAKDOWN.perWorkingDay * 3);
  }, 120_000);

  it("a rig nobody works (no driller, no hand on the line) does not break down", () => {
    let days = 0;
    for (let i = 0; i < 12 && days < 120; i++) {
      const w = rigged(i);
      if (!w) continue;
      const r = gameEngine.advance(w, w.time + 20 * 24 * 60);
      expect(reports(r, "breakdown")).toHaveLength(0);
      expect(operationsOf(w).well!.busy?.op).not.toBe("repair");
      days += 20;
    }
    expect(days).toBeGreaterThanOrEqual(120);
  });

  it("on Sunday the player's orders to work are refused in the crew's words; pipe agreed then is run on Monday", () => {
    let w: WorldState | null = null;
    for (let i = 0; !w; i++) w = rigged(i);
    // The driller makes some hole first (pipe needs open hole below the last shoe), then a Sunday morning.
    cmd(w, "rig.auto", { on: true });
    while (!(isRestDay(toCalendar(w.time).weekday) && toCalendar(w.time).hour === 10 && operationsOf(w).well!.depthFt > 120 && !operationsOf(w).well!.busy)) {
      gameEngine.advance(w, w.time + 5);
      const p = operationsOf(w).crew.pending;
      if (p) cmd(w, "crew.decline", { id: p.id });
    }
    expect(operationsOf(w).well!.status).toBe("drilling");
    const rejected = (r: { events: unknown[] }) => (r.events as { type: string; data?: { reason?: string } }[]).find((e) => e.type === "command.rejected")?.data?.reason;
    for (const t of ["rig.bail", "rig.dress", "rig.case", "rig.fish"]) expect(rejected(cmd(w, t)), t).toBe(SUNDAY_WORDS);
    expect(operationsOf(w).well!.busy).toBeFalsy();
    // Advice to run pipe, agreed on Sunday: recorded, nothing done until Monday, then the pipe goes in.
    const st = w.systems.operations as unknown as { crew: { pending: unknown }; well: { strings: unknown[] } };
    st.crew.pending = { id: 999, kind: "case", t: w.time, wellId: operationsOf(w).well!.id, text: "test", costCents: 0 };
    expect(rejected(cmd(w, "crew.accept", { id: 999 }))).toBeUndefined();
    expect(operationsOf(w).well!.busy).toBeFalsy();
    const strings = st.well.strings.length;
    while (isRestDay(toCalendar(w.time + 60).weekday)) { gameEngine.advance(w, w.time + 60); expect(operationsOf(w).well!.busy).toBeFalsy(); }
    gameEngine.advance(w, w.time + 70);
    expect(operationsOf(w).well!.busy?.op).toBe("case");
    gameEngine.advance(w, w.time + 3 * 24 * 60);
    expect(st.well.strings.length).toBe(strings + 1);
  });
});
