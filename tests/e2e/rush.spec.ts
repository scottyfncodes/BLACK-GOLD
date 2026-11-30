import { expect, test, type Page } from "@playwright/test";
import { gameEngine } from "../../src/sim";
import { strikeCapped } from "../fixtures/strike";
import { loadWorld } from "./world";

/**
 * M8b, the Rush, through the UI on phone and desktop: after the company's strike, other
 * operators come; the field's news is told in the notes as hearsay; their wells are on the map,
 * each with a page; a finished one's driller can be asked for his log; land they hold cannot be
 * leased. A world whose dome has oil at 1,335 ft under ground free of running sand (found with
 * truth, test only).
 */

type Snap = {
  speed: string;
  ops: { well: { status: string; outcome?: string } | null; crew: { pending: { id: number; kind: string } | null }; rush: { wells: { id: string; x: number; y: number; status: string }[]; leases: { surveyId: string; until: number }[] }; production: { producers: unknown[] } };
  knowledge: { task: unknown; evidence: { kind: string; wellId?: string }[] };
  time: number;
};
type Runtime = { snapshot(): Snap; newCampaign(s: string): Promise<void>; command(t: string, p: unknown): string | null; setSpeed(s: string): void };
const rt = <T,>(page: Page, fn: (g: Runtime, arg: never) => T, arg?: unknown) => page.evaluate(([f, a]) => new Function("g", "a", `return (${f})(g, a)`)((window as unknown as { blackGold: Runtime }).blackGold, a), [fn.toString(), arg] as const) as Promise<Awaited<T>>;
const snap = (page: Page) => rt(page, (g) => g.snapshot());

async function skipOnce(page: Page) {
  await rt(page, (g) => g.setSpeed("skip"));
  await expect.poll(async () => (await snap(page)).speed, { timeout: 15_000 }).toBe("paused");
}

async function tapKm(page: Page, x: number, y: number) {
  const map = page.getByTestId("map");
  for (let i = 0; i < 6; i++) {
    await map.scrollIntoViewIfNeeded();
    const box = (await map.boundingBox())!;
    const [cx, cy, s] = (await map.getAttribute("data-view"))!.split(",").map(Number);
    const px = (x - cx!) * s! + box.width / 2, py = (y - cy!) * s! + box.height / 2;
    if (px > 24 && px < box.width - 24 && py > 24 && py < box.height - 24) { await map.click({ position: { x: px, y: py } }); return; }
    const before = await map.getAttribute("data-view");
    await page.getByRole("button", { name: "Zoom out" }).click();
    await expect(map).not.toHaveAttribute("data-view", before!);
  }
  throw new Error(`(${x}, ${y}) km is not on the map`);
}

test("after a strike other operators come: news in the notes, their wells on the map, their driller's log, their land closed", async ({ page }) => {
  test.setTimeout(150_000);
  // Step 5.2: the strike is drilled and capped by the sim with the shared test fixture (tests/fixtures/strike.ts:
  // at the calibrated pace the company of the script cannot pay to cap it unaided), then loaded as a save.
  await loadWorld(page, strikeCapped(gameEngine));
  expect((await snap(page)).ops.well!.outcome).toMatch(/^OIL/);
  expect((await snap(page)).ops.production.producers.length).toBe(1);
  // Months pass: the Rush comes and some of its wells finish.
  for (let i = 0; i < 14 && !(await snap(page)).ops.rush.wells.some((w) => w.status !== "drilling"); i++) await skipOnce(page);
  const s = await snap(page);
  const done = s.ops.rush.wells.find((w) => w.status !== "drilling")!;
  expect(done).toBeDefined();

  // The notes tell the field's news, as hearsay.
  await page.keyboard.press("Escape");
  const news = page.getByTestId("field-news");
  await news.scrollIntoViewIfNeeded();
  await expect(news).toContainText("news in Beaumont: hearsay");
  await expect(news).toContainText(/putting up a derrick|came in|abandoned dry|blew in gas/);

  // Their well has a page; its driller can be asked for his log, which then reads as hearsay.
  await tapKm(page, done.x, done.y);
  await expect(page.getByText("another operator's well")).toBeVisible();
  await page.getByTestId("ask-rival").click();
  for (let i = 0; i < 4 && (await snap(page)).knowledge.task; i++) await skipOnce(page);
  await expect(page.getByTestId("log")).toBeVisible();
  await expect(page.getByText(/Another man's log, as he remembers it: hearsay/)).toBeVisible();

  // Land another operator holds cannot be leased, and says whose it is.
  const held = (await snap(page)).ops.rush.leases.find((l) => l.until > s.time);
  if (held) expect(await rt(page, (g, id: string) => g.command("lease.take", { surveyId: id, offer: "asking" }), held.surveyId)).toMatch(/holds the .* lease/);
});
