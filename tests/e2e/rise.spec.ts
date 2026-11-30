import { expect, test, type Page } from "@playwright/test";
import { fundedCampaign, loadWorld } from "./world";

/**
 * M9a through the UI on phone and desktop: after a hole goes through the rock under Big Hill to the
 * salt and comes up dry, the survey's page gives the case for the rise: what was seen, what the
 * company makes of it (tight rock: it tells nothing of the flanks), and what is not known. No
 * coordinates, no marker, no score. A world whose crest rock is tight (found by playing it).
 */
// Step 5.2: at the calibrated pace the crest hole of the world used before (000000000014077d) no longer
// reaches the salt; this world's does (found by playing it with tools/analysis, as before).
const SEED = "00000000000ad889";
const HILL = { surveyId: "A-186-7-3", x: 18.469660175120985, y: 8.811192896082435 };

type Snap = { speed: string; ops: { well: { status: string } | null; crew: { pending: { id: number; kind: string } | null } } };
type Runtime = { snapshot(): Snap; newCampaign(s: string): Promise<void>; command(t: string, p: unknown): string | null; setSpeed(s: string): void };
const rt = <T,>(page: Page, fn: (g: Runtime, arg: never) => T, arg?: unknown) => page.evaluate(([f, a]) => new Function("g", "a", `return (${f})(g, a)`)((window as unknown as { blackGold: Runtime }).blackGold, a), [fn.toString(), arg] as const) as Promise<Awaited<T>>;
const snap = (page: Page) => rt(page, (g) => g.snapshot());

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

test("the case for a rise: seen, what we make of it, and what is not known", async ({ page }) => {
  test.setTimeout(120_000);
  // Step 5.2: the crest is drilled out to the salt; $1,500 no longer gets it there (tests/e2e/world.ts).
  await loadWorld(page, fundedCampaign(SEED, 150_000));
  // Before any hole: the rise is on the map, and nothing is read into it.
  await tapKm(page, HILL.x, HILL.y);
  const before = page.getByTestId("rise-case");
  await expect(before).toContainText("The case for Big Hill: no hole yet");
  await expect(before.getByTestId("rise-read")).toHaveCount(0);
  await page.keyboard.press("Escape");

  for (const [type, payload] of [["crew.orders", { authority: "judgement", budgetCents: 100_000 }], ["lease.take", { surveyId: HILL.surveyId, offer: "asking" }], ["rig.spud", { x: HILL.x, y: HILL.y }], ["rig.auto", { on: true }]] as const) {
    expect(await rt(page, (g, a: [string, unknown]) => g.command(a[0], a[1]), [type, payload])).toBeNull();
  }
  for (let i = 0; i < 60; i++) {
    const s = await snap(page);
    if (s.ops.well?.status === "dry" || s.ops.well?.status === "gusher") break;
    if (s.ops.crew.pending) await rt(page, (g, p: { id: number; kind: string }) => g.command(p.kind === "quit" || p.kind === "decide" ? "crew.decline" : "crew.accept", { id: p.id }), s.ops.crew.pending);
    await rt(page, (g) => g.setSpeed("skip"));
    await expect.poll(async () => (await snap(page)).speed, { timeout: 15_000 }).toBe("paused");
  }
  expect((await snap(page)).ops.well!.status).toBe("dry");

  await page.keyboard.press("Escape");
  await tapKm(page, HILL.x, HILL.y);
  const c = page.getByTestId("rise-case");
  await expect(c).toContainText("The case for Big Hill: the crest tested");
  await expect(c).toContainText("Seen");
  await expect(c).toContainText(/hard, dry rock from [\d,]+ ft; salt at [\d,]+ ft/);
  await expect(c.getByTestId("rise-read")).toContainText("The rock under the crest is tight");
  await expect(c.getByTestId("rise-read")).toContainText("it tells nothing of the sands on the flanks");
  await expect(c.getByTestId("rise-open")).toContainText("Where the rock ends");
  await expect(c).not.toContainText(/%|probab|exhausted|barren/i);
});
