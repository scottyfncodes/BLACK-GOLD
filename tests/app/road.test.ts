import { describe, expect, it } from "vitest";
import { CAMPAIGN_START, gameEngine, knowledgeOf, MINUTES_PER_DAY, operationsOf, positionOf, printedMap, recoveryPaths, type WorldState } from "../../src/sim";
import { SURVEYS, centroid, insidePoly } from "../../src/content/geography/surveys";
import { guideTargets, roadStation } from "../../src/ui/road";
import { firstSentence, keepInitials, nextStep } from "../../src/ui/advice";

/**
 * The road to first oil: where the company stands on it, and what the map points at for each stop.
 * Played world: Big Hill's crest on the N. Bell survey; the party finds a sour spring on the
 * G. Ostrander survey beside it.
 */
const SEED = "ac901e6d25c2742e";
const OSTRANDER = "A-186-7-3";

const cmd = (w: WorldState, type: string, payload: unknown = null) =>
  gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const station = (w: WorldState) => roadStation(operationsOf(w), knowledgeOf(w), w.time);
const targets = (w: WorldState) => guideTargets(station(w), operationsOf(w), knowledgeOf(w), printedMap(w.seed), w.time);
const walk = (w: WorldState, surveyId: string) => { cmd(w, "fieldwork.walk", { surveyId }); gameEngine.advance(w, w.time + 4 * MINUTES_PER_DAY); };
const advice = (w: WorldState, opts?: { lead: boolean }) => nextStep({
  ops: operationsOf(w),
  paths: operationsOf(w).outcome.endedAt === null ? recoveryPaths(positionOf(w.systems.operations as never, w.seed, w.time)) : [],
  knowledge: knowledgeOf(w),
  formatDate: (t) => String(t),
  surveyName: (id) => SURVEYS.find((s) => s.id === id)?.name ?? "",
}, opts);

describe("the road to first oil", () => {
  it("walks scout, read, lease, stake, drill, and points the map at each stop's place", () => {
    const w = gameEngine.createWorld(SEED, CAMPAIGN_START);
    const print = printedMap(SEED);

    // Scout: every printed hill is ringed.
    expect(station(w)).toBe("scout");
    expect(targets(w).map((t) => t.label).sort()).toEqual(print.hills.map((h) => h.name).sort());

    // A hill whose crest the party has walked drops out, so the eye moves on to the next.
    const big = print.hills.find((h) => h.name === "Big Hill")!;
    const crest = SURVEYS.find((s) => insidePoly(s.poly, big.x, big.y))!;
    walk(w, crest.id);
    expect(station(w)).toBe("scout");
    expect(targets(w).map((t) => t.label)).not.toContain("Big Hill");

    // Read (Find the Fun step 3): the party saw a sour spring; that survey is outlined, and the geologist is next.
    walk(w, OSTRANDER);
    expect(station(w)).toBe("read");
    expect(targets(w)).toEqual([expect.objectContaining({ id: `survey:${OSTRANDER}`, label: "G. Ostrander" })]);
    expect(advice(w)).toMatch(/^Have the geologist read the ground where the party saw signs\./);
    cmd(w, "fieldwork.consult", { surveyId: OSTRANDER, who: "geologist" });
    expect(station(w)).toBe("read");
    gameEngine.advance(w, w.time + 7 * MINUTES_PER_DAY);

    // Lease: read, the survey stays outlined.
    expect(station(w)).toBe("lease");
    expect(targets(w)).toEqual([expect.objectContaining({ id: `survey:${OSTRANDER}`, label: "G. Ostrander" })]);

    // Stake: the company's lease.
    cmd(w, "lease.take", { surveyId: OSTRANDER, offer: "asking" });
    expect(station(w)).toBe("stake");
    expect(targets(w).map((t) => t.id)).toEqual([`survey:${OSTRANDER}`]);
    expect(advice(w)).toMatch(/^Stake a well on the G\. Ostrander lease\./);

    // Drill: the derrick.
    const [x, y] = centroid(SURVEYS.find((s) => s.id === OSTRANDER)!.poly);
    cmd(w, "rig.spud", { x, y });
    expect(station(w)).toBe("drill");
    const well = operationsOf(w).well!;
    expect(targets(w)).toEqual([expect.objectContaining({ id: `well:${well.id}`, x: well.x, y: well.y })]);
  });

  it("falls back to every hill once all are walked, so a ring still says where to look", () => {
    const w = gameEngine.createWorld(SEED, CAMPAIGN_START);
    const print = printedMap(SEED);
    for (const h of print.hills) walk(w, SURVEYS.find((s) => insidePoly(s.poly, h.x, h.y))!.id);
    expect(station(w)).toBe("scout");
    expect(targets(w)).toHaveLength(print.hills.length);
  });

  it("ends at first oil, and for a finished company", () => {
    const base = gameEngine.createWorld(SEED, CAMPAIGN_START);
    const ops = operationsOf(base);
    expect(roadStation({ ...ops, outcome: { ...ops.outcome, firstOilAt: base.time } }, knowledgeOf(base), base.time)).toBeNull();
    expect(roadStation({ ...ops, outcome: { ...ops.outcome, ended: "broke" as never } }, knowledgeOf(base), base.time)).toBeNull();
    expect(guideTargets(null, ops, knowledgeOf(base), printedMap(SEED), base.time)).toEqual([]);
  });
});

describe("the map card's line", () => {
  it("says the party is out while it is, instead of sending it out again", () => {
    const w = gameEngine.createWorld(SEED, CAMPAIGN_START);
    expect(advice(w)).toMatch(/^Send the party round a ringed hill\./);
    cmd(w, "fieldwork.walk", { surveyId: OSTRANDER });
    expect(advice(w)).toBe("The party is out on the G. Ostrander survey. Carry on until they ride back.");
    expect(firstSentence(advice(w))).toBe("The party is out on the G. Ostrander survey.");
  });

  it("takes a sentence whole: a survey's initial does not end one", () => {
    expect(firstSentence("Choose a better spot on the N. Bell lease and drill again. More.")).toBe("Choose a better spot on the N. Bell lease and drill again.");
    expect(firstSentence("Signs found: lease it.")).toBe("Signs found:");
    expect(firstSentence("One line only.")).toBe("One line only.");
    // A well's number is not the end of a sentence (Find the Fun: the card read "Pull the casing from the T. Byrd No.").
    expect(firstSentence("Pull the casing from the T. Byrd No. 2 first: 3 days of rig time.")).toBe("Pull the casing from the T. Byrd No. 2 first:");
    expect(firstSentence("The N. Bell No. 1 is plugged. Drill again.")).toBe("The N. Bell No. 1 is plugged.");
    expect(keepInitials("the T. Byrd No. 2")).toBe("the T.\u00a0Byrd No.\u00a02");
  });

  it("keeps a survey's initials with its name", () => {
    expect(keepInitials("Stake a well on the G. Ostrander lease.")).toBe("Stake a well on the G. Ostrander lease.");
    expect(keepInitials("A. B. Noble Survey")).toBe("A. B. Noble Survey");
  });

  it("leaves out the consoling lead after a dry hole, for the card", () => {
    const w = gameEngine.createWorld("e459b94df4abf2ce", CAMPAIGN_START);
    const s = SURVEYS[3]!;
    cmd(w, "lease.take", { surveyId: s.id, offer: "asking" });
    const [x, y] = centroid(s.poly);
    cmd(w, "rig.spud", { x, y });
    cmd(w, "rig.auto", { on: true });
    for (let d = 0; d < 400 && operationsOf(w).well!.status !== "dry" && operationsOf(w).well!.status !== "gusher"; d++) {
      gameEngine.advance(w, w.time + MINUTES_PER_DAY);
      if (operationsOf(w).well!.status === "stuck") cmd(w, "rig.fish");
    }
    expect(operationsOf(w).well!.status).toBe("dry"); // the same failed well as advice.test.ts
    expect(advice(w)).toMatch(/^A dry hole still teaches you the ground\. /);
    expect(advice(w, { lead: false })).not.toMatch(/dry hole/);
    expect(advice(w, { lead: false })).toBe(advice(w).replace("A dry hole still teaches you the ground. ", ""));
  });
});
