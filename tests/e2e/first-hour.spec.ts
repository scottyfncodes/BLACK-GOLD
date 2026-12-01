import { expect, test, type Page } from "@playwright/test";
import { tapKm } from "./world";

/**
 * The first-hour stabilization through the UI, on phone and desktop:
 * - on a phone the next step, and what is selected, show on the map itself (the notes are below);
 * - a survey beside a hill says where the hill's crest is, and leads there.
 * Played world of M10 Stage 2: Big Hill's crest on the N. Bell survey.
 */
const SEED = "ac901e6d25c2742e";
const CREST = { x: 16.99, y: 7.15 };

type Runtime = { newCampaign(s: string): Promise<void> };
const newCampaign = (page: Page, seed: string) => page.evaluate((s) => (window as unknown as { blackGold: Runtime }).blackGold.newCampaign(s), seed);

test("on a phone the map says what to do next, and names the selection with a way to its notes", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the selection on the card is for phones; on desktop the notes stand beside the map");
  await page.goto("/");
  await newCampaign(page, SEED);
  const cue = page.getByTestId("map-cue");
  await expect(cue).toContainText("Send the party round a ringed hill.");
  // Above the fold and clear of the clock bar fixed at the foot of the screen, where the player is looking.
  const box = (await cue.boundingBox())!;
  const clock = (await page.locator("footer.clock").boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(clock.y);
  await tapKm(page, CREST.x, CREST.y);
  await expect(cue).toContainText("N.\u00a0Bell Survey");
  await cue.getByRole("button", { name: "N.\u00a0Bell Survey: its notes" }).click();
  await expect(page.getByRole("heading", { name: "N. Bell Survey" })).toBeInViewport();
});

test("a survey beside a hill says the crest is elsewhere, and leads to it", async ({ page }) => {
  await page.goto("/");
  await newCampaign(page, SEED);
  let found = false;
  for (const [dx, dy] of [[-1.3, 0], [1.3, 0], [0, 1.3], [0, -1.3], [-1, 1], [1, -1], [1, 1], [-1, -1]] as const) {
    await page.keyboard.press("Escape");
    await tapKm(page, CREST.x + dx, CREST.y + dy);
    const note = page.getByTestId("crest-elsewhere");
    if (!(await note.isVisible().catch(() => false))) continue;
    await expect(note).toContainText("The crest of Big Hill is on the N. Bell survey, not this one.");
    await note.getByRole("button", { name: "Go to the N. Bell survey" }).click();
    await expect(page.getByRole("heading", { name: "N. Bell Survey" })).toBeVisible();
    await expect(page.getByTestId("crest-elsewhere")).toHaveCount(0);
    found = true;
    break;
  }
  expect(found).toBe(true);
});
