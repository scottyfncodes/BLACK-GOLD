import { expect, test, type Page } from "@playwright/test";

/**
 * M9b through the UI on phone and desktop: the field notes count the logs the company holds that
 * reach the first water sand under the gravel; a geologist can be sent for to read how that sand
 * lies across the country; his reading comes back in his words, as a reading, not a fact.
 */
const SEED = "00000000000a3dde";
type Snap = { speed: string; print: { wells: { id: string }[] }; knowledge: { task: unknown } };
type Runtime = { snapshot(): Snap; newCampaign(s: string): Promise<void>; command(t: string, p: unknown): string | null; setSpeed(s: string): void };
const rt = <T,>(page: Page, fn: (g: Runtime, arg: never) => T, arg?: unknown) => page.evaluate(([f, a]) => new Function("g", "a", `return (${f})(g, a)`)((window as unknown as { blackGold: Runtime }).blackGold, a), [fn.toString(), arg] as const) as Promise<Awaited<T>>;
const snap = (page: Page) => rt(page, (g) => g.snapshot());
async function untilBack(page: Page) {
  for (let i = 0; i < 6 && (await snap(page)).knowledge.task; i++) {
    await rt(page, (g) => g.setSpeed("skip"));
    await expect.poll(async () => (await snap(page)).speed, { timeout: 15_000 }).toBe("paused");
  }
}

test("the logs: counted, read by a geologist, and his reading told as a reading", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await expect(page.getByTestId("date")).toBeVisible();
  await rt(page, (g, s: string) => g.newCampaign(s), SEED);
  const logs = page.getByTestId("logs");
  await logs.scrollIntoViewIfNeeded();
  await expect(logs).toContainText("The company holds 0 logs");
  // Ask the settlers about their wells: each account that reaches the sand is a log.
  for (const id of (await snap(page)).print.wells.map((w) => w.id).slice(0, 8)) {
    expect(await rt(page, (g, w: string) => g.command("fieldwork.inquire", { wellId: w }), id)).toBeNull();
    await untilBack(page);
  }
  await expect(logs).not.toContainText("The company holds 0 logs");
  await page.keyboard.press("Escape");
  await logs.scrollIntoViewIfNeeded();
  await logs.getByTestId("read-logs").click();
  await untilBack(page);
  await page.keyboard.press("Escape");
  const reading = page.getByTestId("beds-reading");
  await reading.scrollIntoViewIfNeeded();
  await expect(reading).toContainText(/From \d+ logs: the sand (dips|lies)|too few to judge/);
  await expect(reading).toContainText("not a fact");
  await expect(reading).not.toContainText(/%|probab|certain/i);
});
