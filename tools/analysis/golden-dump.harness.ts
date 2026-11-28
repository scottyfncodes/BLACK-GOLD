/* Dump the golden runs' worlds as JSON (for strip-probes of a deliberate re-pin). Analysis only. */
import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { CAMPAIGN_START, createEngine, fromCalendar, GAME_SYSTEMS, GEOLOGY_VERSION, useGeologyVersion, MINUTES_PER_DAY, type Command } from "../../src/sim";
import { commandScript, stressSystem } from "../../tests/fixtures/stress-system";
import { SURVEYS, centroid } from "../../src/content/geography/surveys";
it("dump", () => {
  const SEED = "b1ac6017d0000001", TEN = fromCalendar(1900, 1, 1, 6, 0), DAY = 24 * 60;
  const engine = createEngine([...GAME_SYSTEMS, stressSystem({ meanIntervalMinutes: 36 * 60 })]);
  const survey = SURVEYS[3]!, [sx, sy] = centroid(survey.poly);
  const game: Command[] = ([[1, "fieldwork.walk", { surveyId: survey.id }], [5, "fieldwork.inquire", { wellId: "well-0" }], [8, "fieldwork.consult", { surveyId: survey.id, who: "geologist" }], [16, "lease.take", { surveyId: survey.id, offer: "asking" }], [16, "rig.spud", { x: sx, y: sy }], [20, "rig.auto", { on: true }], [70, "rig.abandon", null], [72, "fieldwork.consult", { surveyId: survey.id, who: "geologist" }], [80, "fieldwork.consult", { surveyId: survey.id, who: "gossip" }]] as const)
    .map(([d, type, payload]) => ({ t: CAMPAIGN_START + d * DAY + 7 * 60, actor: "player", type, payload: payload as Command["payload"] }));
  const script = [...commandScript(CAMPAIGN_START, 10), ...game].sort((a, b) => a.t - b.t);
  const out: Record<string, unknown> = {};
  for (const g of [undefined, 2]) {
    const w = engine.createWorld(SEED, CAMPAIGN_START);
    if (g !== undefined) { (w.systems.geology as { version: number }).version = g; useGeologyVersion(SEED, g); }
    engine.advance(w, TEN, { commands: script.filter((c) => c.t <= TEN) });
    if (g !== undefined) useGeologyVersion(SEED, GEOLOGY_VERSION);
    out[`ten${g ?? ""}`] = w;
  }
  // The field golden (M8).
  const fe = createEngine(GAME_SYSTEMS), F = createEngine;
  void F;
  const STRIKE = { surveyId: "A-121-7-5", x: 19.5791, y: 11.4509 }, OFFSET = { x: 19.6791, y: 11.4509 };
  const fs: Command[] = ([[1, "crew.orders", { authority: "judgement", budgetCents: 100_000 }], [1, "lease.take", { surveyId: STRIKE.surveyId, offer: "asking" }], [1, "rig.spud", { x: STRIKE.x, y: STRIKE.y }], [5, "rig.auto", { on: true }], [10, "bank.borrow", { cents: 30_000 }],
    ...Array.from({ length: 40 }, (_, i) => [6 + i * 4, "rig.fish", null] as const), ...Array.from({ length: 20 }, (_, i) => [30 + i * 6, "prod.cap", null] as const),
    [200, "rig.spud", OFFSET], [204, "rig.auto", { on: true }],
    ...Array.from({ length: 40 }, (_, i) => [206 + i * 4, "rig.fish", null] as const), ...Array.from({ length: 20 }, (_, i) => [230 + i * 6, "prod.cap", null] as const)] as const)
    .map(([d, type, payload]) => ({ t: d * MINUTES_PER_DAY + 7 * 60, actor: "player", type, payload: payload as Command["payload"] })).sort((a, b) => a.t - b.t);
  const fw = fe.createWorld("0000000000b10005", 0);
  fe.advance(fw, 5 * 365 * MINUTES_PER_DAY, { commands: fs });
  out.field = fw;
  writeFileSync(process.env.OUT!, JSON.stringify(out));
});
