import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { createEngine, GAME_SYSTEMS, MINUTES_PER_DAY, type Command } from "../../src/sim";
const SEED = "0000000000b10005", DAY = MINUTES_PER_DAY;
const STRIKE = { surveyId: "A-121-7-5", x: 19.5791, y: 11.4509 }, OFFSET = { x: 19.6791, y: 11.4509 };
const script: Command[] = ([
  [1, "crew.orders", { authority: "judgement", budgetCents: 100_000 }], [1, "lease.take", { surveyId: STRIKE.surveyId, offer: "asking" }], [1, "rig.spud", { x: STRIKE.x, y: STRIKE.y }], [5, "rig.auto", { on: true }], [10, "bank.borrow", { cents: 30_000 }],
  ...Array.from({ length: 40 }, (_, i) => [6 + i * 4, "rig.fish", null] as const), ...Array.from({ length: 20 }, (_, i) => [30 + i * 6, "prod.cap", null] as const),
  [200, "rig.spud", OFFSET], [204, "rig.auto", { on: true }],
  ...Array.from({ length: 40 }, (_, i) => [206 + i * 4, "rig.fish", null] as const), ...Array.from({ length: 20 }, (_, i) => [230 + i * 6, "prod.cap", null] as const),
] as const).map(([d, type, payload]) => ({ t: d * DAY + 7 * 60, actor: "player", type, payload: payload as Command["payload"] })).sort((a, b) => a.t - b.t);
it("golden field probe", () => {
  const e = createEngine(GAME_SYSTEMS); const w = e.createWorld(SEED, 0);
  e.advance(w, 5 * 365 * DAY, { commands: script });
  const o = w.systems.operations as unknown as { rush: { wells: { id: string; x: number; y: number; status: string; depthFt: number }[] }; field: { tanks: Record<string, { originalBbl: number; drawnBbl: number }>; taps: { wellId: string; tank: string; q0: number }[] }; production: { producers: { wellId: string; cumBbl: number }[] }; cash: number };
  writeFileSync(process.env.OUT!, JSON.stringify({ rush: o.rush.wells.map((r) => [r.id, r.x.toFixed(3), r.y.toFixed(3), r.status, r.depthFt]), taps: o.field.taps, tanks: o.field.tanks, prod: o.production.producers.map((p) => [p.wellId, p.cumBbl]), cash: o.cash }, null, 1));
});
