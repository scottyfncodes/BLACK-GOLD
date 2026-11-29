import { expect, test, type Page } from "@playwright/test";

/**
 * M10a through the UI, on phone and desktop: what getting oil to market will cost is shown before
 * the company leases; once a well produces, its notes keep what it could make, what it makes, what
 * it sold and what hauling cost apart; and a well is pinched in or shut in with one standing setting.
 * The world of the "first producing well" e2e (oil under Big Hill, a little east of the crest).
 */
const SEED = "00000000000e0895";
type Producer = { wellId: string; lastDayBbl: number; lastMonth?: { soldBbl: number; haulCents: number } };
type Snap = { speed: string; print: { hills: { x: number; y: number }[] }; ops: { well: { status: string; outcome?: string } | null; production: { producers: Producer[] } } };
type Runtime = { snapshot(): Snap; newCampaign(s: string): Promise<void>; command(t: string, p: unknown): string | null; setSpeed(s: string): void; dismissMilestone(): void };
const rt = <T,>(page: Page, fn: (g: Runtime, arg: never) => T, arg?: unknown) => page.evaluate(([f, a]) => new Function("g", "a", `return (${f})(g, a)`)((window as unknown as { blackGold: Runtime }).blackGold, a), [fn.toString(), arg] as const) as Promise<Awaited<T>>;
const snap = (page: Page) => rt(page, (g) => g.snapshot());
async function skipOnce(page: Page) {
  await rt(page, (g) => g.setSpeed("skip"));
  await expect.poll(async () => (await snap(page)).speed, { timeout: 15_000 }).toBe("paused");
}
async function tapKm(page: Page, x: number, y: number) {
  const map = page.getByTestId("map");
  for (let i = 0; i < 5; i++) {
    await map.scrollIntoViewIfNeeded();
    const box = (await map.boundingBox())!;
    const [cx, cy, s] = (await map.getAttribute("data-view"))!.split(",").map(Number);
    const px = (x - cx!) * s! + box.width / 2, py = (y - cy!) * s! + box.height / 2;
    if (px > 24 && px < box.width - 24 && py > 90 && py < box.height - 24) { await map.click({ position: { x: px, y: py } }); return; }
    const before = await map.getAttribute("data-view");
    await page.getByRole("button", { name: "Zoom out" }).click();
    await expect(map).not.toHaveAttribute("data-view", before!);
  }
  throw new Error(`(${x}, ${y}) km is not on the map`);
}

test("hauling is quoted before leasing, and a producing well's account and valve are in its notes", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await rt(page, (g, s: string) => g.newCampaign(s), SEED);
  const hill = (await snap(page)).print.hills[0]!;
  const at = { x: hill.x + 0.25, y: hill.y + 0.1 };
  await tapKm(page, at.x, at.y);
  // Before any money is committed: the road to the railroad, the rate, and what is left of a barrel.
  const quote = page.getByTestId("haul-quote");
  await expect(quote).toContainText(/miles by road to the railroad; the teams haul it for about \d+¢ a barrel at today's rate/);
  await expect(quote).toContainText(/after the royalty and hauling/);
  await page.getByTestId("lease-asking").click();
  expect(await rt(page, (g, p: { x: number; y: number }) => g.command("rig.spud", p), at)).toBeNull();
  expect(await rt(page, (g) => g.command("rig.auto", { on: true }))).toBeNull();
  for (let i = 0; i < 60; i++) {
    const w = (await snap(page)).ops.well!;
    if (w.status === "gusher" || w.status === "dry") break;
    if (w.status === "stuck") await rt(page, (g) => g.command("rig.fish", {}));
    await skipOnce(page);
  }
  expect((await snap(page)).ops.well!.outcome).toMatch(/^OIL/);
  expect(await rt(page, (g) => g.command("prod.cap", null))).toBeNull();
  await rt(page, (g) => g.dismissMilestone());
  for (let i = 0; i < 3; i++) await skipOnce(page);
  await page.keyboard.press("Escape");
  const account = page.getByTestId("well-account").first();
  await expect(account).toContainText(/producing \d+ bbl a day/);
  // By the teams, or (M10b) by a purchaser's line if one has come to the field by now.
  await expect(account).toContainText(/hauling \d+¢ a barrel to the railhead|runs to .*'s line/);
  const month = page.getByTestId("month-account").first();
  await expect(month).toContainText("Sold at Beaumont");
  await expect(month).toContainText("Hauling");
  await expect(month).toContainText("Royalty");
  await expect(month).toContainText("Received");
  // Shut in with one standing setting; the notes say what that means, and the well stops.
  await account.getByRole("radio", { name: "Shut in" }).click();
  await expect(account.getByRole("radio", { name: "Shut in" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("status")).toContainText("shut in. Its oil stays in the ground, where a neighbour's well on the same pool may draw it");
  await skipOnce(page);
  expect((await snap(page)).ops.production.producers[0]!.lastDayBbl).toBe(0);
  await account.getByRole("radio", { name: "Open" }).click();
  await skipOnce(page);
  expect((await snap(page)).ops.production.producers[0]!.lastDayBbl).toBeGreaterThan(0);
});

test("a purchaser lays a gathering line to a producing field; its terms and the well's route are in the notes", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("/");
  await rt(page, (g, s: string) => g.newCampaign(s), SEED);
  const hill = (await snap(page)).print.hills[0]!;
  const at = { x: hill.x + 0.25, y: hill.y + 0.1 };
  await tapKm(page, at.x, at.y);
  // Before any line: the notes say none reaches here, and why one might come.
  await expect(page.getByTestId("line-quote")).toContainText("No purchaser's line reaches here");
  await page.getByTestId("lease-asking").click();
  expect(await rt(page, (g, p: { x: number; y: number }) => g.command("rig.spud", p), at)).toBeNull();
  expect(await rt(page, (g) => g.command("rig.auto", { on: true }))).toBeNull();
  for (let i = 0; i < 60; i++) {
    const w = (await snap(page)).ops.well!;
    if (w.status === "gusher" || w.status === "dry") break;
    if (w.status === "stuck") await rt(page, (g) => g.command("rig.fish", {}));
    await skipOnce(page);
  }
  expect(await rt(page, (g) => g.command("prod.cap", null))).toBeNull();
  await rt(page, (g) => g.dismissMilestone());
  // The field's shipments draw a purchaser within months; skip until its line is open.
  await page.keyboard.press("Escape");
  for (let i = 0; i < 10 && !(await page.getByTestId("line-status").filter({ hasText: "open;" }).count()); i++) await skipOnce(page);
  await expect(page.getByTestId("line-status").first()).toContainText(/line, [\d.]+ miles to the railroad: open/);
  const account = page.getByTestId("well-account").first();
  await expect(account.getByRole("radio", { name: "By the line" })).toHaveAttribute("aria-checked", "true");
  await expect(account).toContainText(/runs to .*'s line/);
  await skipOnce(page);
  await expect(page.getByTestId("month-account").first()).toContainText("Run to the line");
  await expect(page.getByTestId("month-account").first()).toContainText("Line charges");
});
