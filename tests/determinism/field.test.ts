import { describe, expect, it } from "vitest";
import { strikeWorld } from "../fixtures/strike";
import { createEngine, GAME_SYSTEMS, hashState, MINUTES_PER_DAY, operationsOf, type Command, type WorldState } from "../../src/sim";
import { createSave, decodeSave, encodeSave } from "../../src/app/save/format";
import { gunzip, gzip } from "../../src/app/save/gzip";
import type { FieldState } from "../../src/sim/hidden/reservoir";

/**
 * M8's golden run: a strike, an offset beside it, and the Rush the strike brings, over five
 * years, on a seed whose dome has oil at 1,335 ft under ground free of running sand (A-121-7-5,
 * found once from truth for this test and fixed here as numbers). Same seed and commands, same
 * world; a save taken mid-rush continues exactly; however time is sliced, the same field.
 */
const SEED = "0000000000b10005";
const engine = createEngine(GAME_SYSTEMS);
const DAY = MINUTES_PER_DAY;
const STRIKE = { surveyId: "A-121-7-5", x: 19.5791, y: 11.4509 };
const OFFSET = { x: 19.6791, y: 11.4509 };
const FIVE_YEARS = 5 * 365 * DAY;

const script: Command[] = ([
  // The driller may case and fish on his own judgement, within a budget: the company does not answer him by script.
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

function run(until: number): WorldState {
  const w = strikeWorld(engine, SEED);
  engine.advance(w, until, { commands: script.filter((c) => c.t <= until) });
  return w;
}

describe("the field's golden run (M8)", () => {
  it("strikes, offsets, draws the Rush, and matches its golden hash after five years", () => {
    const w = run(FIVE_YEARS);
    const o = operationsOf(w);
    expect(o.production.producers.length).toBe(2);
    expect(o.rush.wells.length).toBeGreaterThan(3);
    expect(o.rush.wells.some((x) => x.status === "dry")).toBe(true);
    // CANDIDATE (step 5.2, for review): the control's Rush here had 16 rival wells, 3 of them oil. At the
    // calibrated pace, with other operators' holes lost as the company's are, it has 8, all dry (most lost
    // before their pay); the field still draws its Rush. Reported in docs/investigations/step5.2-validation.md.
    expect(o.rush.wells.every((x) => x.status === "dry" || x.status === "oil" || x.status === "gas")).toBe(true);
    const field = (w.systems.operations as unknown as { field: FieldState }).field;
    for (const t of Object.values(field.tanks)) expect(t.drawnBbl).toBeLessThanOrEqual(t.originalBbl);
    // If this changes, the field's behaviour changed. Update it only on purpose.
    expect(hashState(w)).toBe(GOLDEN_FIELD_HASH);
  });

  it("gives the identical field however time is sliced", () => {
    const whole = run(FIVE_YEARS);
    const w = strikeWorld(engine, SEED);
    const pending = [...script];
    let i = 0;
    while (w.time < FIVE_YEARS) {
      const to = Math.min(FIVE_YEARS, w.time + 1 + ((i++ * 7919) % (9 * DAY)));
      const due: Command[] = [];
      while (pending.length && pending[0]!.t <= to) due.push(pending.shift()!);
      engine.advance(w, to, { commands: due });
    }
    expect(hashState(w)).toBe(hashState(whole));
  });

  it("continues identically after save → gzip → load in the middle of the Rush", async () => {
    const mid = 420 * DAY + 13;
    const saved = run(mid);
    expect(operationsOf(saved).rush.wells.length).toBeGreaterThan(0);
    const loaded = decodeSave(await gunzip(await gzip(encodeSave(createSave(saved, "test", "1890-01-01T00:00:00Z")))), engine).world;
    engine.advance(loaded, FIVE_YEARS, { commands: script.filter((c) => c.t > mid) });
    expect(hashState(loaded)).toBe(hashState(run(FIVE_YEARS)));
  });
});

// Pinned on purpose for M8b: the strike, the offset and the Rush on this seed.
// Re-pinned on purpose for the phantom-tank fix (M10 Stage 2): rv-8 now draws the company's tank
// instead of a private 63,000-bbl one; every rival well's site, outcome and depth are unchanged.
// M9a-0 moved it from "0f035f101b1cbb" by state alone (the run of bails from about the same bottom
// kept on the well, and when a recommendation was declined); without those fields the run hashes as before.
// M9a moved it from "020b95cb185b0c" by words alone (accounts' text, how a hole ended, the walk's
// words); with those left out the run hashes identically before and after.
// M9a.1 moved it from "092bce47fa186b" by the recorded geology version alone (2, patchy open
// caprock): this run's holes meet no caprock that changed, and with the version set back the run hashes as before.
// M9b re-pinned it from "0ed7bbd0795103", on purpose: new worlds are made with geology version 3
// (the Willis sand lies higher or lower from place to place), so the field's holes meet the beds
// at other depths. That a version 2 world plays as before is pinned in determinism.test.ts.
// Re-pinned for the first-hour stabilization: the driller's counsel words (in his notes, the lapse notice
// and the stuck-tools message), the `unheeded` count
// and a "no word from you" notice in the event log; play identical, by strip-probe.
// Re-pinned on purpose for M10a: a new campaign's field hauls at the going rate (the teams shared
// with the Rush, the rate by distance, no 150-bbl cap). The ten-year run has no oil and is unchanged.
// Re-pinned on purpose for M10b: a purchaser lays a gathering line to this field (day 120, open day
// 139, taken up day 455 as the field declines), and its wells run oil to it (with what each made, before sediment).
// Contract-market step 1 (boundary hygiene) moved it from "0735b337e8f2ab" by state alone: a rival well
// no longer carries its finishing time in public state from the spud (`doneAt`, which encoded the hidden
// depth); a finished well carries `knownAt` instead. Mapping doneAt → knownAt (null while drilling), the
// world is byte-identical before and after (strip-probe over all 17 rival wells); play is unchanged.
// Re-pinned on purpose for contract-market step 2 (from "1c52ab3d8b1fc9"): other operators' ventures
// hire contractors' rigs. None is in the county before the strike, so the first venture waits (30 days'
// want, 14 by rail): the first rival spud moves from day 31 to day 75; four contractors come in over the
// five years; 15 rival wells instead of 17 (3 oil either way); the purchaser's line is still laid day 120
// and taken up day 485 instead of 455. The ten-year run has no strike and is unchanged.
// Then moved from "1bac88cc7b193b" by words alone: a second venture on a survey its operator already holds
// is reported as wanting another well there, not as leasing it again (one news line; strip-probe identical).
// Re-pinned on purpose for contract-market step 3 (from "0a4993ff26fdf3"): money passes. Ventures pay
// contractors by the foot or by the day; idle rigs cost their keep, and contractors ship out when the
// work in view no longer pays the waiting (counting the fare out). Here two of four rigs leave on days
// 153 and 169 after one hole each, a third on day 467 having lost three holes by the foot, the last on
// day 512; it comes back on day 1,490 when a venture has waited for a rig, and leaves again on day
// 1,540. 16 rival wells (3 oil). No venture is billed past its money.
// Contract-market step 4 moved it from "0586983f20449a" by state alone: contractors now have their drillers,
// Beaumont keeps those drillers' records, and contractors keep private notes of the holes they drill. With
// those three left out, the run is byte-identical to step 3's (strip-probe): the company never hires here.
// CANDIDATE re-pin (step 5.2, unified drilling; for review, not approved; the control is "0504016051e85f"): the
// strike takes about 55 days at the calibrated pace and is seen through with the test fixture's $200
// (tests/fixtures/strike.ts); other operators' holes follow the same model: 8 rival wells, all dry
// (16, 3 oil, in the control). docs/investigations/step5.2-validation.md. Moved again from "053cb9870cdba2" by
// the review's fix: a rig nobody works no longer breaks down (here, the idle day after each rig-up); then from
// "0575d11538f03f": the script's fishing orders that fall on a Sunday are refused (the crew rests).
// Then from "1fb9e02fa4d80c" by step 5.2 P0 (approved): the $2,500 purse (the $200 fixture is gone) and sticking by the foot.
const GOLDEN_FIELD_HASH = "1fb9e02fa4d80c";
