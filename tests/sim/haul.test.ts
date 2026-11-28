import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CAMPAIGN_START, createEngine, GAME_SYSTEMS, gameEngine, MINUTES_PER_DAY, operationsOf, type WorldState } from "../../src/sim";
import { decodeSave } from "../../src/app/save/format";
import { baseRateCents, HAUL, haulShare, rateFactor, roadMiles, teamDaysPerBbl } from "../../src/sim/company/haul";
import { MIGRATIONS } from "../../src/sim/migrations";

/**
 * M10a, oil above ground: the field's hauling. A pre-M10 save keeps the old terms exactly while
 * its standing contract runs; afterwards the field's teams carry what they can, at a rate that
 * depends on the distance to the railroad and on how short the teams are, and the company may
 * pinch in or shut in its wells with no cost but its neighbours' draw.
 */
const DAY = MINUTES_PER_DAY;
type Fixture = { save: unknown; daily: { d: number; prod: [string, number, number][]; tanks: Record<string, number>; cash: number }[] };
const fixture = JSON.parse(readFileSync("tests/fixtures/m10a-parity.json", "utf8")) as Fixture;
const engine = createEngine(GAME_SYSTEMS);
const ops = (w: WorldState) => operationsOf(w);
type Raw = { production: { producers: { wellId: string; cumBbl: number; monthBbl: number }[] }; field: { tanks: Record<string, { drawnBbl: number }> }; ledger: { balances: Record<string, number> } };
const raw = (w: WorldState) => w.systems.operations as unknown as Raw;
const cmd = (w: WorldState, type: string, payload: unknown = null) => engine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const rejected = (r: ReturnType<typeof cmd>) => r.events.find((e) => e.type === "command.rejected");

function loaded(): WorldState {
  return decodeSave(JSON.stringify(fixture.save), engine).world as WorldState;
}

describe("the grandfathered contract (a pre-M10 save)", () => {
  it("is written on loading a save whose field has wells, for a year, on the old terms", () => {
    const w = loaded();
    const h = ops(w).haul!;
    expect(h.contract).toEqual({ bblPerWellDay: 150, centsPerBbl: 20, until: w.time + 365 * DAY });
    // Idempotent: a world already carrying hauling is left as it is.
    const world = (fixture.save as { world: Record<string, unknown> }).world;
    const once = MIGRATIONS[9]!(world);
    expect(MIGRATIONS[9]!(once)).toEqual(once);
  });

  it("reproduces the pre-M10 build's books exactly, day by day, while it stands", () => {
    const w = loaded();
    const t0 = w.time;
    for (const day of fixture.daily.filter((d) => d.d < 365)) {
      engine.advance(w, t0 + day.d * DAY);
      const o = raw(w);
      expect(o.production.producers.map((p) => [p.wellId, p.cumBbl, p.monthBbl])).toEqual(day.prod);
      expect(Object.fromEntries(Object.entries(o.field.tanks).map(([k, t]) => [k, t.drawnBbl]))).toEqual(day.tanks);
      expect(o.ledger.balances.cash).toBe(day.cash);
    }
  });

  it("ends at its term, or at the player's word; until then the wells cannot be pinched", () => {
    const w = loaded();
    const id = ops(w).production.producers[0]!.wellId;
    expect(rejected(cmd(w, "prod.choke", { wellId: id, open: 0.5 }))?.data).toMatchObject({ reason: expect.stringMatching(/standing contract/) });
    expect(rejected(cmd(w, "haul.endContract"))).toBeUndefined();
    expect(ops(w).haul!.contract).toBeNull();
    expect(rejected(cmd(w, "prod.choke", { wellId: id, open: 0.5 }))).toBeUndefined();
    const v = loaded();
    const r = engine.advance(v, v.time + 366 * DAY);
    expect(ops(v).haul!.contract).toBeNull();
    expect(r.events.some((e) => /standing teamster contract has run its year/.test(String((e.data as { message?: string })?.message)))).toBe(true);
  });
});

describe("the going rate", () => {
  it("rises with distance from the railroad: near wells pay less than the old flat 20¢, far ones more", () => {
    expect(roadMiles(0, 0)).toBeGreaterThan(0);
    // Calibrated: at the median field (1.9 miles straight, 2.47 by road) the base rate is the old 20¢.
    expect(HAUL.fixedCents + HAUL.perMileCents * 1.9 * 1.3).toBeCloseTo(20, 0);
    expect(rateFactor(10, 25)).toBe(1);
    expect(rateFactor(50, 25)).toBeCloseTo(1 + HAUL.elasticity, 6);
    expect(rateFactor(1e6, 25)).toBe(4);
    expect(haulShare(50, 25)).toBe(0.5);
    expect(teamDaysPerBbl(0, 0)).toBeGreaterThan(0);
    expect(baseRateCents(0, 0)).toBeGreaterThan(HAUL.fixedCents);
  });

  it("a new campaign has no hauling until its field has a well; nothing before first oil changes", () => {
    const w = gameEngine.createWorld("b1ac6017d0000001", CAMPAIGN_START);
    gameEngine.advance(w, w.time + 60 * DAY);
    expect(ops(w).haul).toBeNull();
  });

  it("pinching in and shutting in a well: no penalty, the oil stays in the tank, the books keep produced, held back and sold apart", () => {
    // The field golden's strike, played under the new rules (no contract: a new campaign).
    const w = loaded();
    cmd(w, "haul.endContract");
    const p = () => ops(w).production.producers[0]!;
    engine.advance(w, w.time + 3 * DAY);
    const open = p().lastDayBbl;
    expect(open).toBeGreaterThan(0);
    expect(p().lastPotentialBbl).toBeGreaterThanOrEqual(open);
    cmd(w, "prod.choke", { wellId: p().wellId, open: 0 });
    const before = p().cumBbl;
    engine.advance(w, w.time + 3 * DAY);
    expect(p().cumBbl).toBe(before);
    expect(p().lastDayBbl).toBe(0);
    cmd(w, "prod.choke", { wellId: p().wellId, open: 1 });
    engine.advance(w, w.time + 2 * DAY);
    // Opened again, it flows again: shutting in costs nothing but what neighbours drew meanwhile.
    expect(p().lastDayBbl).toBeGreaterThan(0);
    // A month settles into an account with production, sales and money apart.
    engine.advance(w, w.time + 40 * DAY);
    const m = p().lastMonth!;
    expect(m.soldBbl).toBeGreaterThan(0);
    expect(m.potentialBbl).toBeGreaterThanOrEqual(m.soldBbl + m.chokedBbl);
    expect(m.haulCents).toBeGreaterThan(0);
    expect(m.grossCents).toBeGreaterThan(m.haulCents);
  });

  it("rejects settings that are not a well's, or not a choke a valve could hold", () => {
    const w = loaded();
    cmd(w, "haul.endContract");
    const id = ops(w).production.producers[0]!.wellId;
    expect(rejected(cmd(w, "prod.choke", { wellId: "nope", open: 1 }))).toBeDefined();
    expect(rejected(cmd(w, "prod.choke", { wellId: id, open: 0.3 }))).toBeDefined();
  });
});
