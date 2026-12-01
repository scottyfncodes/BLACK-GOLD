import { expect, test, type Page } from "@playwright/test";

/** Game time straight from the runtime (exposed on window for tests). */
const gameTime = (page: Page) => page.evaluate(() => (window as unknown as { blackGold: { snapshot(): { time: number } } }).blackGold.snapshot().time);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("date")).toHaveText("Wednesday, 1 January 1890");
});

test("opens on New Year's Day 1890, paused, on Plate I with the map and the road to first oil", async ({ page }) => {
  await expect(page.getByTestId("clock")).toHaveText("06:00");
  await expect(page.getByRole("radio", { name: "Pause" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("heading", { name: "Jefferson County, Texas" })).toBeVisible();
  await expect(page.getByRole("img", { name: /Map of Jefferson County/ })).toBeVisible();
  await expect(page.getByTestId("road")).toHaveAttribute("data-station", "scout");
  await expect(page.getByTestId("guide-text")).toHaveText("Send the party round a ringed hill.");
  // Nothing known yet, so nothing to draw a section from: the section and its tools wait.
  await expect(page.getByText("No line of section yet")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Draw section" })).toHaveCount(0);
  await expect(page.getByText("Blank paper means unknown, not empty.")).toBeAttached();
});

test("time runs at each speed and stops when paused", async ({ page }) => {
  await page.getByRole("radio", { name: "16×" }).click();
  await page.waitForTimeout(600);
  await page.getByRole("radio", { name: "Pause" }).click();
  const t1 = await gameTime(page);
  expect(t1).toBeGreaterThan(360 + 300); // more than 5 game hours in 0.6 s
  await page.waitForTimeout(300);
  expect(await gameTime(page)).toBe(t1);
});

test("Skip runs to the start of next month and pauses itself", async ({ page }) => {
  await page.getByRole("radio", { name: "Carry on" }).click();
  await expect(page.getByTestId("date")).toHaveText("Saturday, 1 February 1890");
  await expect(page.getByTestId("clock")).toHaveText("00:00");
  await expect(page.getByRole("radio", { name: "Pause" })).toHaveAttribute("aria-checked", "true");
});

test("autosaves at the month and resumes it after a reload", async ({ page }) => {
  await page.getByRole("radio", { name: "Carry on" }).click();
  await expect(page.getByTestId("date")).toHaveText("Saturday, 1 February 1890");
  await page.getByRole("button", { name: "Campaign", exact: true }).click();
  await expect(page.getByText("Autosave ·")).toBeVisible();
  const seed = await page.getByTestId("seed").textContent();

  await page.reload();
  await expect(page.getByTestId("date")).toHaveText("Saturday, 1 February 1890");
  await expect(page.getByTestId("status")).toContainText("Resumed your autosave");
  await page.getByRole("button", { name: "Campaign", exact: true }).click();
  await expect(page.getByTestId("seed")).toHaveText(seed!);
});

test("manual save, new campaign, then load the save back", async ({ page }) => {
  await page.getByRole("radio", { name: "Carry on" }).click();
  await expect(page.getByTestId("date")).toHaveText("Saturday, 1 February 1890");
  await page.getByRole("button", { name: "Campaign", exact: true }).click();
  await page.getByRole("button", { name: "Save now" }).click();
  await expect(page.getByTestId("status")).toHaveText("Saved: 1 Feb 1890.");

  await page.getByLabel(/World seed/).fill("00000000000000ab");
  await page.getByRole("button", { name: "New campaign…" }).click();
  await page.getByRole("button", { name: "Start new campaign" }).click();
  await expect(page.getByTestId("date")).toHaveText("Wednesday, 1 January 1890");

  await page.getByRole("button", { name: "Campaign", exact: true }).click();
  await expect(page.getByTestId("seed")).toHaveText("00000000000000ab");
  await page.locator(".save", { hasText: "Saved ·" }).getByRole("button", { name: "Load" }).click();
  await expect(page.getByTestId("date")).toHaveText("Saturday, 1 February 1890");
});

test("exports a save file and imports it back", async ({ page }) => {
  await page.getByRole("radio", { name: "Carry on" }).click();
  await expect(page.getByTestId("date")).toHaveText("Saturday, 1 February 1890");
  await page.getByRole("button", { name: "Campaign", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export file" }).click();
  const file = await (await download).path();

  await page.getByRole("button", { name: "New campaign…" }).click();
  await page.getByRole("button", { name: "Start new campaign" }).click();
  await expect(page.getByTestId("date")).toHaveText("Wednesday, 1 January 1890");

  await page.getByRole("button", { name: "Campaign", exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles(file);
  await expect(page.getByTestId("date")).toHaveText("Saturday, 1 February 1890");
  await expect(page.getByTestId("status")).toHaveText("Imported: 1 Feb 1890.");
});

test("rejects a file that is not a save, with a readable message", async ({ page }) => {
  await page.getByRole("button", { name: "Campaign", exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "notes.blackgold", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.getByTestId("status")).toHaveText("This file is not a BLACK GOLD save.");
});

test("keyboard: Space toggles pause, number keys set speed", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard shortcuts are a desktop feature");
  await page.keyboard.press("3");
  await expect(page.getByRole("radio", { name: "16×" })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press(" ");
  await expect(page.getByRole("radio", { name: "Pause" })).toHaveAttribute("aria-checked", "true");
});

test("layout: no horizontal scroll, touch-sized controls", async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  for (const name of ["Pause", "1×", "4×", "16×", "Carry on"]) {
    const box = (await page.getByRole("radio", { name }).boundingBox())!;
    expect(box.height, name).toBeGreaterThanOrEqual(44);
    expect(box.width, name).toBeGreaterThanOrEqual(44);
  }
  for (const name of ["Zoom in", "Zoom out"]) {
    const box = (await page.getByRole("button", { name }).boundingBox())!;
    expect(box.height, name).toBeGreaterThanOrEqual(44);
  }
  const map = (await page.getByRole("img", { name: /Map of Jefferson County/ }).boundingBox())!;
  expect(map.width).toBeGreaterThan(300);
  expect(map.height).toBeGreaterThan(280);
});

test("holds frame rate while running at 16×", async ({ page }) => {
  await page.getByRole("radio", { name: "16×" }).click();
  const fps = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let frames = 0;
        const start = performance.now();
        const step = (now: number) => {
          frames++;
          if (now - start < 2000) requestAnimationFrame(step);
          else resolve((frames * 1000) / (now - start));
        };
        requestAnimationFrame(step);
      }),
  );
  expect(fps).toBeGreaterThan(55);
});

test("has an app icon: the home-screen icon and the manifest's icons load at their stated sizes", async ({ page }) => {
  const href = (rel: string) => page.locator(`link[rel="${rel}"]`).getAttribute("href");
  const size = (src: string) => page.evaluate(async (u) => { const img = new Image(); img.src = u; await img.decode(); return `${img.naturalWidth}x${img.naturalHeight}`; }, src);
  expect(await size((await href("apple-touch-icon"))!)).toBe("180x180");
  expect(await size((await href("icon"))!)).toMatch(/^\d+x\d+$/);
  const res = await page.request.get((await href("manifest"))!);
  expect(res.ok()).toBe(true);
  const manifest = (await res.json()) as { name: string; icons: { src: string; sizes: string; purpose: string }[] };
  expect(manifest.name).toBe("BLACK GOLD");
  expect(manifest.icons.some((i) => i.purpose === "maskable")).toBe(true);
  for (const icon of manifest.icons) {
    const got = await size(icon.src);
    if (icon.sizes !== "any") expect(got, icon.src).toBe(icon.sizes);
  }
});
