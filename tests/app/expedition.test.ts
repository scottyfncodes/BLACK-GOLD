import { describe, expect, it } from "vitest";
import { CAMPAIGN_START, gameEngine, knowledgeOf, MINUTES_PER_DAY, printedMap, type WorldState } from "../../src/sim";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { LOOKS_MAX, nextRound, ROUND_MAX } from "../../src/ui/expedition";

/** Find the Fun step 3: where the guide sends the party next, from the printed hills and the company's own record. */
const SEED = "ac901e6d25c2742e";
const cmd = (w: WorldState, type: string, payload: unknown = null) =>
  gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
/** Ride a round out to the party's return. */
function ride(w: WorldState, ids: string[]) {
  cmd(w, "fieldwork.expedition", { surveyIds: ids });
  for (let k = 0; k < 20 && knowledgeOf(w).task; k++) gameEngine.advance(w, w.time + MINUTES_PER_DAY);
}

describe("the next round", () => {
  it("starts on the first hill's own survey and keeps to its neighbourhood, priced as single walks", () => {
    const w = gameEngine.createWorld(SEED, CAMPAIGN_START);
    const hill = printedMap(SEED).hills[0]!;
    const r = nextRound(printedMap(SEED), knowledgeOf(w))!;
    expect(r.hill.name).toBe(hill.name);
    expect(insidePoly(r.surveys[0]!.poly, hill.x, hill.y)).toBe(true);
    expect(r.surveys.length).toBeLessThanOrEqual(ROUND_MAX);
    expect(new Set(r.surveys.map((s) => s.id)).size).toBe(r.surveys.length);
    expect(r.cents).toBe(r.days * 50);
    expect(r.further || r.again).toBe(false);
  });

  it("moves on from land walked, goes further out, then looks again, and runs out after the last look", () => {
    const w = gameEngine.createWorld(SEED, CAMPAIGN_START);
    const seen: { further: boolean; again: boolean }[] = [];
    for (let k = 0; k < 60; k++) {
      const r = nextRound(printedMap(SEED), knowledgeOf(w));
      if (!r) break;
      // Never offers a survey looked at the most times already.
      const walks = (id: string) => knowledgeOf(w).evidence.filter((e) => e.kind === "walked" && e.surveyId === id).length;
      expect(r.surveys.every((s) => walks(s.id) < LOOKS_MAX)).toBe(true);
      seen.push({ further: r.further, again: r.again });
      ride(w, r.surveys.map((s) => s.id));
    }
    expect(nextRound(printedMap(SEED), knowledgeOf(w))).toBeNull();
    const firstFurther = seen.findIndex((x) => x.further), firstAgain = seen.findIndex((x) => x.again);
    expect(firstFurther).toBeGreaterThan(0);
    expect(firstAgain).toBeGreaterThan(firstFurther);
    expect(seen.slice(firstAgain).every((x) => x.again)).toBe(true);
    expect(SURVEYS.length).toBeGreaterThan(0);
  });
});
