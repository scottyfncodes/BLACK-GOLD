import { describe, expect, it } from "vitest";
import { CAMPAIGN_START, createEngine, fromCalendar, GAME_SYSTEMS, GEOLOGY_VERSION, hashState, useGeologyVersion, type Command, type WorldState } from "../../src/sim";
import { createSave, decodeSave, encodeSave } from "../../src/app/save/format";
import { gunzip, gzip } from "../../src/app/save/gzip";
import { commandScript, stressSystem } from "../fixtures/stress-system";
import { SURVEYS, centroid } from "../../src/content/geography/surveys";

/**
 * M0 acceptance: identical seed + identical command log ⇒ identical world, and a save
 * taken mid-run continues exactly as if it had never been saved.
 */
const SEED = "b1ac6017d0000001";
const TEN_YEARS = fromCalendar(1900, 1, 1, 6, 0);
const engine = createEngine([...GAME_SYSTEMS, stressSystem({ meanIntervalMinutes: 36 * 60 })]);
/**
 * The company's own play, so the golden run exercises the game and M7's reading of the ground:
 * fieldwork (paid for), a settler's account, the geologist's depth reading, a hole drilled with the
 * driller and abandoned (its account), and the geologist again once the company has a log of its own.
 */
const DAY = 24 * 60;
const survey = SURVEYS[3]!, [sx, sy] = centroid(survey.poly);
const game: Command[] = [
  [1, "fieldwork.walk", { surveyId: survey.id }],
  [5, "fieldwork.inquire", { wellId: "well-0" }],
  [8, "fieldwork.consult", { surveyId: survey.id, who: "geologist" }],
  [16, "lease.take", { surveyId: survey.id, offer: "asking" }],
  [16, "rig.spud", { x: sx, y: sy }],
  [20, "rig.auto", { on: true }],
  [70, "rig.abandon", null],
  [72, "fieldwork.consult", { surveyId: survey.id, who: "geologist" }],
  [80, "fieldwork.consult", { surveyId: survey.id, who: "gossip" }],
].map(([d, type, payload]) => ({ t: CAMPAIGN_START + (d as number) * DAY + 7 * 60, actor: "player", type: type as string, payload: payload as Command["payload"] }));
const script = [...commandScript(CAMPAIGN_START, 10), ...game].sort((a, b) => a.t - b.t);

function run(until: number, geology?: number): WorldState {
  const w = engine.createWorld(SEED, CAMPAIGN_START);
  // A world made with an earlier version of the ground, as a saved campaign would be.
  if (geology !== undefined) { (w.systems.geology as { version: number }).version = geology; useGeologyVersion(SEED, geology); }
  engine.advance(w, until, { commands: script.filter((c) => c.t <= until) });
  if (geology !== undefined) useGeologyVersion(SEED, GEOLOGY_VERSION);
  return w;
}

describe("determinism", () => {
  it("matches the golden hash after ten simulated years", () => {
    const w = run(TEN_YEARS);
    const stress = w.systems.stress as { ticks: number; bumps: number; echoes: number };
    // Sanity: the run actually exercised randomness, commands, rejections and follow-ups.
    expect(stress.ticks).toBeGreaterThan(2000);
    expect(stress.bumps).toBe(54);
    expect(stress.echoes).toBe(54);
    expect(w.log.some((e) => e.type === "command.rejected")).toBe(true);
    // ... and the company's play: a reading, an account of the hole, and fieldwork in the books.
    const k = w.systems.knowledge as { evidence: { kind: string }[] };
    expect(k.evidence.filter((e) => e.kind === "reading").length).toBe(2);
    expect(k.evidence.some((e) => e.kind === "account")).toBe(true);
    expect((w.systems.operations as { ledger: { entries: { category: string }[] } }).ledger.entries.filter((e) => e.category === "fieldwork").length).toBe(5);
    // If this changes, simulation behaviour changed. Update it only on purpose.
    expect(hashState(w)).toBe(GOLDEN_TEN_YEAR_HASH);
  });

  it("a campaign made with the previous ground (version 2) plays exactly as it did before M9b", () => {
    // M9a.1's pin for this run. M9b adds one field to a hole's account (where the bailer first met
    // the sand under the gravel); set it aside and nothing else may differ.
    const w = run(TEN_YEARS, 2);
    for (const e of [...(w.systems.knowledge as { evidence: Record<string, unknown>[] }).evidence, ...(w.systems.operations as { notebook: Record<string, unknown>[] }).notebook]) if (e.kind === "account") delete e.sandFt;
    // Re-pinned for the first-hour stabilization (words and the `unheeded` count only; play identical, by strip-probe).
    // CANDIDATE (step 5.2, for review; the control is "065856a2f9a063"): a version 2 campaign is drilled under the
    // same calibrated practice as any other (slower, Sundays, breakdowns), so it no longer plays as before.
    expect(hashState(w)).toBe("0538463288d307");
  });

  it("is reproducible run to run", () => {
    expect(hashState(run(TEN_YEARS))).toBe(hashState(run(TEN_YEARS)));
  });

  it("gives the identical world however time is sliced", () => {
    const whole = run(TEN_YEARS);
    for (const slicer of [() => 1440, (i: number) => 1 + ((i * 7919) % 50_000), () => 17]) {
      const w = engine.createWorld(SEED, CAMPAIGN_START);
      const pending = [...script];
      while (w.time < TEN_YEARS) {
        const to = Math.min(TEN_YEARS, w.time + slicer(pending.length + w.time));
        const due: Command[] = [];
        while (pending.length && pending[0]!.t <= to) due.push(pending.shift()!);
        engine.advance(w, to, { commands: due });
      }
      expect(hashState(w)).toBe(hashState(whole));
    }
  });

  it("depends on the seed", () => {
    const other = engine.createWorld("b1ac6017d0000002", CAMPAIGN_START);
    engine.advance(other, TEN_YEARS, { commands: script });
    expect(hashState(other)).not.toBe(hashState(run(TEN_YEARS)));
  });

  it("continues identically after save → gzip → load", async () => {
    const midpoint = fromCalendar(1894, 7, 15, 13, 7);
    const saved = engine.createWorld(SEED, CAMPAIGN_START);
    engine.advance(saved, midpoint, { commands: script.filter((c) => c.t <= midpoint) });

    const bytes = await gzip(encodeSave(createSave(saved, "test", "1890-01-01T00:00:00Z")));
    const loaded = decodeSave(await gunzip(bytes), engine).world;
    expect(hashState(loaded)).toBe(hashState(saved));

    engine.advance(loaded, TEN_YEARS, { commands: script.filter((c) => c.t > midpoint) });
    expect(hashState(loaded)).toBe(hashState(run(TEN_YEARS)));
  });
});

describe("performance", () => {
  it("simulates one busy year headless in under a second", () => {
    // An event every ~30 game minutes: ~17,500 events, far denser than M0's real load.
    const busy = createEngine([...GAME_SYSTEMS, stressSystem({ meanIntervalMinutes: 30 })]);
    const w = busy.createWorld(SEED, CAMPAIGN_START);
    const start = performance.now();
    busy.advance(w, fromCalendar(1891, 1, 1, 6, 0));
    const ms = performance.now() - start;
    expect((w.systems.stress as { ticks: number }).ticks).toBeGreaterThan(15_000);
    expect(ms).toBeLessThan(1000);
  });
});

// Re-pinned on purpose: M1 (geology, knowledge), the rig, the company's books (ledger), its leases, production, the bank, and the idle-rig guard and recovery review, the crew and his habits, and period economics (rig at $1,500, 10% interest, crude by the year), and running sand with driven casing.
// M7 (Reading the Ground) re-pinned it again, deliberately: the golden run now plays the company too
// (fieldwork paid for, a geologist's depth reading, a hole drilled and abandoned with its account),
// and the world carries the driller's notebook. The baseline before M7, for main at 65a7053, was
// "1e3c8857be2e29" (the stress-only run, no company play). The M7 refinement (a rainbow of oil on the
// bailer water, drawn from its own stream) moved it once more, from "06ce6a7704aa28".
// M8a (the hidden field: tanks shared by every well) moved it from "1a1dfac96d01af", the M7 baseline.
// M8b (the Rush's state in the world; no strike in this run, so no rival comes) moved it from "10b5a4766fa733".
// The field's own golden run, with a strike, an offset and the Rush, is tests/determinism/field.test.ts.
// M9a-0 (a hole that makes no footage: the run of bails from about the same bottom kept on the
// well, and when a recommendation was declined) moved it from "08458440c940d3" by state alone: with those
// two fields left out the run hashes exactly as before, so play is unchanged here.
// M9a (geological intelligence: a hole's account records how it ended and reads open and tight
// rock apart; the walk's words) moved it from "1496b4528ba93d" by words alone: with the accounts'
// text and the log's messages left out, the run hashes identically before and after.
// M9a.1 (new worlds are made with geology version 2: patchy open caprock) moved it from
// "0ea010e892dcc2" by the recorded version alone: with it set back to 1 the run hashes as before.
// M9b re-pinned it from "0c58a5746c48f3", on purpose: new worlds are made with geology version 3,
// in which the Willis sand lies higher or lower from place to place, so this run's hole meets the
// beds at other depths. The run on version 2 still hashes to the old pin (the test below).
// Re-pinned on purpose for the first-hour stabilization: words only. A strip-probe of the dumped
// worlds shows play identical; what changed is the gossip line (now matching its stance), the
// driller's stuck-tools counsel (it names the history and the caving sand, and stands in the
// stuck-tools message in the event log), and the well's new
// count of counsel not taken (`unheeded`).
// CANDIDATE re-pin (step 5.2, unified drilling; for review, not approved; the control is "0ec7ccad790c9c"):
// every hole is drilled at the calibrated pace (cuttings bailed every few feet, half the old rate on bottom,
// no work on Sundays, breakdowns), and other operators' holes are resolved from the same model
// (docs/investigations/step5.2-validation.md). Moved again from "131394aa125992" by the review's fix: a rig
// nobody works no longer breaks down.
// Then from "17fe6b3417f2f7" by step 5.2 P0 (approved): the $2,500 opening purse and sticking by the foot drilled.
const GOLDEN_TEN_YEAR_HASH = "17fe6b3417f2f7";
