import { expect, test, type Page } from "@playwright/test";
import { tapKm } from "./world";

/**
 * The guide: a new player finds the way to a first well from the map itself. The road to first oil
 * shows where the company stands, the map rings where the next step lies, and on a phone the card
 * offers the action there, so the player never has to find it in the notes below.
 * Played world: Big Hill's crest on the N. Bell survey; a sour spring on the G. Ostrander survey beside it.
 */
const SEED = "ac901e6d25c2742e";
const CREST = { x: 16.99, y: 7.15 };
const OSTRANDER = { x: 17.615, y: 8.589 };

type Runtime = { newCampaign(s: string): Promise<void>; snapshot(): { knowledge: { task: unknown } } };
const newCampaign = (page: Page, seed: string) => page.evaluate((s) => (window as unknown as { blackGold: Runtime }).blackGold.newCampaign(s), seed);
const partyBack = (page: Page) => expect.poll(() => page.evaluate(() => (window as unknown as { blackGold: Runtime }).blackGold.snapshot().knowledge.task), { timeout: 15_000 }).toBeNull();

test("on a phone, the road to a first well is walked from the map's card alone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "on desktop the actions stand in the notes beside the map");
  await page.goto("/");
  await newCampaign(page, SEED);
  const road = page.getByTestId("road"), act = page.getByTestId("guide-act");
  const carryOn = page.getByRole("radio", { name: "Carry on" });
  await expect(road).toHaveAttribute("data-station", "scout");
  await expect(page.locator(".road-stop[aria-current=step]")).toHaveText("Scout");

  // Scout: the hill's survey, walked from the card; only time brings the party back, and both the card and the clock say so.
  await tapKm(page, CREST.x, CREST.y);
  await expect(act).toContainText("Walk it");
  await act.click();
  await expect(page.getByTestId("guide-act")).toContainText("Carry on");
  await expect(carryOn).toHaveAttribute("data-ready", "");
  await act.click();
  await partyBack(page);
  await expect(carryOn).not.toHaveAttribute("data-ready", "");
  // A rise alone: the card does not push a lease, it says what was found, and the road stays at Scout.
  await expect(page.getByTestId("map-cue")).toContainText("a rise, no gas seen");
  await expect(act).toHaveCount(0);
  await expect(road).toHaveAttribute("data-station", "scout");

  // Gas or sour water: the road moves on to Read, and the card sends for the geologist (Find the Fun step 3).
  await page.keyboard.press("Escape");
  await tapKm(page, OSTRANDER.x, OSTRANDER.y);
  await act.click(); // Walk it
  await act.click(); // Carry on
  await partyBack(page);
  await expect(road).toHaveAttribute("data-station", "read");
  await expect(act).toContainText("Ask the geologist");
  await act.click();
  await expect(act).toContainText("Carry on");
  await act.click();
  await partyBack(page);

  // Read: the road moves on to Lease, and the card offers it.
  await expect(road).toHaveAttribute("data-station", "lease");
  await expect(act).toContainText("Lease it");
  await act.click();

  // Stake: the card takes the player to the stake, the map asks for the spot.
  await expect(road).toHaveAttribute("data-station", "stake");
  await expect(act).toContainText("Stake a well");
  await act.click();
  await expect(page.getByText("Tap where the derrick should stand.")).toBeVisible();
  await tapKm(page, OSTRANDER.x, OSTRANDER.y);
  await expect(page.getByTestId("rig-scene")).toBeVisible();
});

test("a pointer at the map's edge names a place out of view, and takes the map there", async ({ page }) => {
  await page.goto("/");
  await newCampaign(page, SEED);
  const map = page.getByTestId("map");
  // Close in, then drag the sheet away to the south-west of both hills, as a player looking elsewhere would.
  for (let i = 0; i < 2; i++) {
    const before = await map.getAttribute("data-view");
    await page.getByRole("button", { name: "Zoom in" }).click();
    await expect(map).not.toHaveAttribute("data-view", before!);
  }
  const box = (await map.boundingBox())!;
  for (let i = 0; i < 3 && !(await map.getAttribute("data-pointers")); i++) {
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.75);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.35, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(250);
  }
  await expect(map).toHaveAttribute("data-pointers", /hill:/);
  const first = (await map.getAttribute("data-pointers"))!.split(" ")[0]!;
  const id = first.slice(0, first.lastIndexOf(":"));
  const [x0, y0, x1, y1] = first.slice(first.lastIndexOf(":") + 1).split(",").map(Number);
  const view = await map.getAttribute("data-view");
  await map.click({ position: { x: (x0! + x1!) / 2, y: (y0! + y1!) / 2 } });
  // The map glides there; then the place is in view, so nothing points to it any more.
  await expect(map).not.toHaveAttribute("data-view", view!);
  await expect.poll(async () => (await map.getAttribute("data-pointers")) ?? "", { timeout: 5_000 }).not.toContain(`${id}:`);
});

test("on desktop the card keeps to the road and the line; the notes beside it carry the actions", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop layout");
  await page.goto("/");
  await newCampaign(page, SEED);
  await expect(page.getByTestId("road")).toBeVisible();
  await expect(page.getByTestId("guide-text")).toHaveText("Send the party round a ringed hill.");
  await tapKm(page, CREST.x, CREST.y);
  await expect(page.getByRole("heading", { level: 2, name: "N. Bell Survey" })).toBeVisible();
  await expect(page.getByTestId("guide-act")).toBeHidden();
  await expect(page.getByTestId("guide-text")).toBeVisible();
});

test("on a phone, one order sends the party round a hill, and the clock runs until they find something or come home", async ({ page, isMobile }) => {
  test.skip(!isMobile, "on desktop the same order stands in the notes beside the map");
  await page.goto("/");
  await newCampaign(page, SEED);
  const act = page.getByTestId("guide-act");
  await expect(act).toContainText("Walk round Big Hill");
  await expect(act).toContainText(/\d surveys · \d+ days · \$/);
  await act.click();
  await expect(page.getByTestId("guide-text")).toContainText("more to walk after it");
  // Carry on until a find that matters stops the clock, or the party is home.
  for (let k = 0; k < 8; k++) {
    const task = await page.evaluate(() => (window as unknown as { blackGold: Runtime }).blackGold.snapshot().knowledge.task);
    if (!task) break;
    await page.getByRole("radio", { name: "Carry on" }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { blackGold: { snapshot(): { speed: string } } }).blackGold.snapshot().speed), { timeout: 15_000 }).toBe("paused");
  }
  const walked = await page.evaluate(() => (window as unknown as { blackGold: { snapshot(): { knowledge: { evidence: { kind: string }[] } } } }).blackGold.snapshot().knowledge.evidence.filter((e) => e.kind === "walked").length);
  expect(walked).toBeGreaterThan(1);
});
