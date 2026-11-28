/* M10a: record a schema-9 save with producers and the pre-M10a build's outcome a contract-year on. Run once, before M10a. */
import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { createEngine, GAME_SYSTEMS, hashState, MINUTES_PER_DAY, type Command, type WorldState } from "../../src/sim";
import { createSave } from "../../src/app/save/format";
const DAY = MINUTES_PER_DAY;
it("parity fixture", () => {
  const e = createEngine(GAME_SYSTEMS);
  const STRIKE = { surveyId: "A-121-7-5", x: 19.5791, y: 11.4509 }, OFFSET = { x: 19.6791, y: 11.4509 };
  const script: Command[] = ([[1, "crew.orders", { authority: "judgement", budgetCents: 100_000 }], [1, "lease.take", { surveyId: STRIKE.surveyId, offer: "asking" }], [1, "rig.spud", { x: STRIKE.x, y: STRIKE.y }], [5, "rig.auto", { on: true }], [10, "bank.borrow", { cents: 30_000 }],
    ...Array.from({ length: 40 }, (_, i) => [6 + i * 4, "rig.fish", null] as const), ...Array.from({ length: 20 }, (_, i) => [30 + i * 6, "prod.cap", null] as const),
    [200, "rig.spud", OFFSET], [204, "rig.auto", { on: true }],
    ...Array.from({ length: 40 }, (_, i) => [206 + i * 4, "rig.fish", null] as const), ...Array.from({ length: 20 }, (_, i) => [230 + i * 6, "prod.cap", null] as const)] as const)
    .map(([d, type, payload]) => ({ t: d * DAY + 7 * 60, actor: "player", type, payload: payload as Command["payload"] })).sort((a, b) => a.t - b.t);
  const w: WorldState = e.createWorld("0000000000b10005", 0);
  const T0 = 330 * DAY; // both wells producing, the Rush on the field
  e.advance(w, T0, { commands: script.filter((c) => c.t <= T0) });
  const save = createSave(w, "pre-M10a", 0);
  const after = structuredClone(w);
  const daily: unknown[] = [];
  for (let d = 1; d <= 365; d++) {
    e.advance(after, T0 + d * DAY);
    const o = after.systems.operations as unknown as { production: { producers: { wellId: string; cumBbl: number; monthBbl: number }[] }; field: { tanks: Record<string, { drawnBbl: number }> }; ledger: { balances: Record<string, number> } };
    daily.push({ d, prod: o.production.producers.map((p) => [p.wellId, p.cumBbl, p.monthBbl]), tanks: Object.fromEntries(Object.entries(o.field.tanks).map(([k, t]) => [k, t.drawnBbl])), cash: o.ledger.balances.cash });
  }
  writeFileSync("tests/fixtures/m10a-parity.json", JSON.stringify({ about: "A schema-9 save (pre-M10a build) of the field golden at day 330, and that build's daily books for the 365 days after: the grandfathered contract must reproduce them exactly.", save, daily, hash: hashState(after) }));
  console.log("producers", (w.systems.operations as unknown as { production: { producers: unknown[] } }).production.producers.length, "hash", hashState(after));
});
