import { expect, test, type Page } from "@playwright/test";
import { CAMPAIGN_START, gameEngine, MINUTES_PER_DAY, operationsOf, printedMap, toCalendar, type WorldState } from "../../src/sim";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { STRIKE_SCRIPT, strikeWorld } from "../fixtures/strike";
import { loadWorld, tapKm } from "./world";

/**
 * Find the Fun P0: the defects the gameplay audit found (docs/investigations/find-the-fun.md §2), on phone
 * and desktop. Worlds are made by the sim at the point to look at.
 */
const SEED = "e459b94df4abf2ce";
const cmd = (w: WorldState, type: string, payload: unknown = null) =>
  gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const ops = (w: WorldState) => operationsOf(w);
const snapOf = (page: Page) => page.evaluate(() => (window as unknown as { blackGold: { snapshot(): { time: number; speed: string; ops: { well: { status: string } | null } } } }).blackGold.snapshot());

/**
 * A hole on the review's quicksand world, drilled by the driller for a few days, then (TEST FIXTURE, as in
 * driving.spec) its tools set fast and his counsel cleared, at the first moment `when` accepts.
 */
function stuckHole(when: (t: number) => boolean = () => true): WorldState {
  const w = gameEngine.createWorld(SEED, CAMPAIGN_START);
  const hill = printedMap(SEED).hills[0]!;
  const at = { x: hill.x - 0.15, y: hill.y - 0.1 };
  cmd(w, "lease.take", { surveyId: SURVEYS.find((s) => insidePoly(s.poly, at.x, at.y))!.id, offer: "asking" });
  cmd(w, "rig.spud", at);
  gameEngine.advance(w, w.time + 3 * MINUTES_PER_DAY + 10);
  cmd(w, "rig.auto", { on: true });
  gameEngine.advance(w, w.time + 2 * MINUTES_PER_DAY);
  for (let k = 0; k < 24 * 14 && (!when(w.time) || ops(w).well!.busy); k++) gameEngine.advance(w, w.time + 60);
  const o = w.systems.operations as unknown as { well: { status: string; busy: unknown }; crew: { pending: unknown } };
  o.well.status = "stuck";
  o.well.busy = null;
  o.crew.pending = null;
  return w;
}

/** The same hole, stuck on a Sunday morning: no fishing can begin until midnight. */
const stuckOnSunday = () => stuckHole((t) => toCalendar(t).weekday === 0 && toCalendar(t).hour >= 1 && toCalendar(t).hour < 6);

async function openRig(page: Page, w: WorldState) {
  await loadWorld(page, w);
  await page.getByTestId("to-rig").click();
  return page.getByRole("dialog", { name: /The rig/ });
}

test("stuck on a Sunday at the rig: the panel says why and carries the clock, and Carry on lets the day pass", async ({ page }) => {
  test.setTimeout(90_000);
  const rig = await openRig(page, stuckOnSunday());
  await expect(rig.getByTestId("stuck-sunday")).toContainText("Sunday");
  await expect(rig.getByRole("button", { name: "Fishing job" })).toBeDisabled();
  const carry = rig.getByRole("radio", { name: "Carry on" });
  await expect(carry).toBeInViewport();
  const before = (await snapOf(page)).time;
  await carry.click();
  // The rest of Sunday passes, and on Monday the driller's counsel is the next thing that needs the player.
  const monday = Math.ceil(before / MINUTES_PER_DAY) * MINUTES_PER_DAY;
  await expect.poll(async () => (await snapOf(page)).time, { timeout: 15_000 }).toBeGreaterThanOrEqual(monday);
  await expect(rig.getByRole("group", { name: "The driller's advice" })).toBeVisible();
});

test("a dry hole's verdict and its way back to the map are in view, on a phone too", async ({ page }) => {
  test.setTimeout(90_000);
  const rig = await openRig(page, stuckHole());
  await rig.getByRole("button", { name: "Abandon the hole" }).click();
  const result = rig.getByTestId("rig-result");
  await expect(result).toContainText("Dry hole.");
  const back = result.getByRole("button", { name: "Back to the map" });
  await expect(back).toBeInViewport({ ratio: 1 });
  const box = (await result.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
});

test("a stake off the lease is refused on the map, says why, and stays ready for another tap or a cancel", async ({ page }) => {
  const w = gameEngine.createWorld(SEED, CAMPAIGN_START);
  const hill = printedMap(SEED).hills[0]!;
  const lease = SURVEYS.find((s) => insidePoly(s.poly, hill.x - 0.15, hill.y - 0.1))!;
  cmd(w, "lease.take", { surveyId: lease.id, offer: "asking" });
  await loadWorld(page, w);
  await tapKm(page, hill.x - 0.15, hill.y - 0.1);
  await page.getByRole("button", { name: /Stake a well/ }).first().click();
  // Somewhere on the plate that is not the company's lease: another survey's middle.
  const other = SURVEYS.find((s) => s.id !== lease.id && Math.hypot(s.poly[0]![0] - hill.x, s.poly[0]![1] - hill.y) > 2)!;
  const [ox, oy] = other.poly.reduce(([a, b], p) => [a + p[0] / other.poly.length, b + p[1] / other.poly.length], [0, 0]);
  await tapKm(page, ox, oy);
  const hint = page.getByTestId("map-hint");
  await expect(hint).toContainText("Lease it first");
  await expect(hint).toContainText("Tap again, or cancel.");
  expect((await snapOf(page)).ops.well).toBeNull();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(hint).toHaveCount(0);
});

test("an oil strike's card offers capping, not pulling the casing", async ({ page }) => {
  test.setTimeout(120_000);
  const w = strikeWorld(gameEngine);
  const script = STRIKE_SCRIPT.filter((c) => c.type !== "prod.cap");
  for (let d = 1; d <= 200 && ops(w).well?.status !== "gusher"; d++) {
    gameEngine.advance(w, d * MINUTES_PER_DAY, { commands: script.filter((c) => c.t > (d - 1) * MINUTES_PER_DAY && c.t <= d * MINUTES_PER_DAY) });
  }
  expect(ops(w).well!.outcome).toMatch(/^OIL/);
  const rig = await openRig(page, w);
  const result = rig.getByTestId("rig-result");
  await expect(result).toContainText("Oil.");
  await expect(result.getByTestId("cap")).toBeVisible();
  await expect(result.getByTestId("pull")).toHaveCount(0);
});
