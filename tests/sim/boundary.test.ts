import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createEngine, GAME_SYSTEMS, knowledgeOf, MINUTES_PER_DAY, operationsOf, type WorldState } from "../../src/sim";
import { decodeSave } from "../../src/app/save/format";
import type { FieldState } from "../../src/sim/hidden/reservoir";
import { v10ToV11 } from "../../src/sim/migrations";

/**
 * Contract-market step 1, boundary hygiene (docs/investigations/contract-market-plan.md §1–§2).
 * I3: nothing in what the player is shown follows from a hidden outcome before that outcome could
 * be observed. I4: the view holds only allow-listed public facts, never the hidden field or a
 * counterparty's private commercial knowledge.
 */
const engine = createEngine(GAME_SYSTEMS);
const fixture = JSON.parse(readFileSync("tests/fixtures/m10a-parity.json", "utf8")) as { save: unknown };
const DAY = MINUTES_PER_DAY;

/** The field golden at day 330 (a Rush under way), run on until another operator's well is drilling. */
function drillingWorld(): { w: WorldState; id: string } {
  const w = decodeSave(JSON.stringify(fixture.save), engine).world as WorldState;
  for (let d = 0; d < 720; d++) {
    const r = operationsOf(w).rush.wells.find((x) => x.status === "drilling");
    if (r) return { w, id: r.id };
    engine.advance(w, w.time + DAY);
  }
  throw new Error("no rival well drilling");
}
const field = (w: WorldState) => (w.systems.operations as unknown as { field: FieldState }).field;
const shown = (w: WorldState) => JSON.stringify({ ops: operationsOf(w), knowledge: knowledgeOf(w) });

/** What the view may hold. A new key is a deliberate decision, made here. */
const VIEW_KEYS = ["cash", "debt", "ledger", "leases", "production", "bank", "contract", "outcome", "crew", "tools", "dayRate", "oilPriceCents", "well", "past", "rush", "haul", "hire", "contracting"];
const RUSH_KEYS = ["wells", "leases", "operators", "monthOthersBbl", "lastMonthOthersBbl", "next", "contractors", "waiting", "drillerRecords"];
const RIVAL_WELL_KEYS = ["id", "name", "operator", "surveyId", "x", "y", "spudAt", "knownAt", "status", "depthFt"];
/** Step 2: a contractor shows which well its rig is on, never when that hole will end. */
const CONTRACTOR_KEYS = ["id", "name", "arrivedAt", "wellId", "driller"];
const WAITING_KEYS = ["id", "operator", "surveyId", "x", "y", "since"];

describe("I4: the view holds public facts only", () => {
  it("has exactly the allow-listed keys: no hidden field, nothing private", () => {
    const { w } = drillingWorld();
    const v = operationsOf(w);
    expect(Object.keys(v).sort()).toEqual([...VIEW_KEYS].sort());
    // drillerRecords appears once a contractor's driller has a record (step 4).
    expect(Object.keys(v.rush).filter((k) => k !== "drillerRecords").sort()).toEqual(RUSH_KEYS.filter((k) => k !== "drillerRecords").sort());
    for (const r of v.rush.wells) expect(Object.keys(r).sort(), r.id).toEqual([...RIVAL_WELL_KEYS].sort());
    expect(v.rush.contractors?.length).toBeGreaterThan(0);
    // `left` is present only once a contractor has shipped its rig out (step 3).
    for (const c of v.rush.contractors ?? []) expect(Object.keys(c).filter((k) => k !== "left").sort(), c.id).toEqual([...CONTRACTOR_KEYS].sort());
    for (const q of v.rush.waiting ?? []) expect(Object.keys(q).sort(), q.id).toEqual([...WAITING_KEYS].sort());
    // A contractor's plan to send a rig is its own until the rig comes in; its books and contracts are its own (step 3).
    for (const k of ["rigsEnRoute", "earnedCents", "unpaidCents", "marginCents", "lostByFoot", "fullDrillDays", "ventureCapital", "\"contracts\"", "\"books\"", "\"holder\""]) expect(JSON.stringify(v), k).not.toContain(k);
  });

  it("a rival well still drilling shows no finishing time and no depth", () => {
    const { w, id } = drillingWorld();
    const r = operationsOf(w).rush.wells.find((x) => x.id === id)!;
    expect(r.knownAt).toBeNull();
    expect(r.depthFt).toBeNull();
  });
});

describe("I3: no hidden outcome reaches the view before it is observable", () => {
  it("two worlds that differ only in a pending rival outcome show the player the same thing until it is known", () => {
    const { w: a, id } = drillingWorld();
    const b = structuredClone(a);
    const due = a.queue.find((e) => e.type === "rush.done" && (e.payload as { id: string }).id === id)!.at;
    // The other world's ground gives this hole a different end: dry where it found oil, oil where it did not, at another depth.
    const p = field(b).pending[id]!;
    field(b).pending[id] = { result: p.result === "dry" ? "oil" : "dry", depthFt: p.depthFt + 333 };
    for (let t = a.time + DAY; t < due; t += DAY) {
      engine.advance(a, t);
      engine.advance(b, t);
      expect(shown(b), `day ${(t - due) / DAY} before it is known`).toBe(shown(a));
    }
    engine.advance(a, due + 1);
    engine.advance(b, due + 1);
    expect(shown(b)).not.toBe(shown(a));
  });
});

describe("schema 11 migration", () => {
  it("keeps a finished rival well's finishing time as the day it was known, and forgets a drilling one's", () => {
    const w = { systems: { operations: { rush: { wells: [{ id: "rv-1", status: "dry", doneAt: 123 }, { id: "rv-2", status: "drilling", doneAt: 456 }] } } } };
    const out = v10ToV11(w) as unknown as typeof w & { systems: { operations: { rush: { wells: Record<string, unknown>[] } } } };
    expect(out.systems.operations.rush.wells).toEqual([{ id: "rv-1", status: "dry", knownAt: 123 }, { id: "rv-2", status: "drilling", knownAt: null }]);
  });

  it("an old save still plays: the parity fixture loads, and its finished rivals carry when they were known", () => {
    const w = decodeSave(JSON.stringify(fixture.save), engine).world as WorldState;
    const wells = operationsOf(w).rush.wells;
    expect(wells.length).toBeGreaterThan(0);
    for (const r of wells) {
      expect(r as unknown as Record<string, unknown>).not.toHaveProperty("doneAt");
      if (r.status === "drilling") expect(r.knownAt).toBeNull();
      else expect(r.knownAt).toBeGreaterThanOrEqual(r.spudAt);
    }
  });
});
