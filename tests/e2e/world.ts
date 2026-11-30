import { expect, type Page } from "@playwright/test";
import { gzipSync } from "node:zlib";
import { CAMPAIGN_START, gameEngine, type WorldState } from "../../src/sim";
import { post } from "../../src/sim/company/ledger";
import { createSave, encodeSave } from "../../src/app/save/format";

/** Load a world made by the sim (a test fixture) into the game, as a player imports a save; the map is left open. */
export async function loadWorld(page: Page, w: WorldState, name = "fixture.blackgold"): Promise<void> {
  await page.goto("/");
  await expect(page.getByTestId("date")).toBeVisible();
  await page.getByRole("button", { name: "Campaign", exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType: "application/gzip", buffer: gzipSync(Buffer.from(encodeSave(createSave(w, "e2e", "2026-11-30T00:00:00Z")))) });
  await expect(page.getByTestId("status")).toContainText("Imported");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("map")).toHaveAttribute("data-view", /,/);
}

/**
 * Step 5.2: a new campaign on `seed` with more opening capital (a TEST FIXTURE, not a game rule), for the
 * scenarios that drill a hole out to its end to look at what comes after: at the calibrated pace the
 * $1,500 the company starts with runs out first (reported in docs/investigations/step5.2-validation.md).
 */
export function fundedCampaign(seed: string, extraCents: number): WorldState {
  const w = gameEngine.createWorld(seed as never, CAMPAIGN_START);
  const ledger = (w.systems.operations as unknown as { ledger: Parameters<typeof post>[0] }).ledger;
  post(ledger, w.time, "opening", "Test fixture (step 5.2): capital to drill the hole out", [{ account: "cash", cents: extraCents }, { account: "equity", cents: -extraCents }]);
  return w;
}

/**
 * Tap a place on the map given in km. Zooms out first if the place is off the map or hidden from the
 * player's finger: under the guide card, under a phone's clock bar, or under one of the guide's pointers.
 */
export async function tapKm(page: Page, x: number, y: number): Promise<void> {
  const map = page.getByTestId("map");
  for (let i = 0; i < 6; i++) {
    await map.scrollIntoViewIfNeeded();
    const box = (await map.boundingBox())!;
    const [cx, cy, s] = (await map.getAttribute("data-view"))!.split(",").map(Number);
    const px = (x - cx!) * s! + box.width / 2, py = (y - cy!) * s! + box.height / 2;
    const clear = px > 24 && px < box.width - 24 && py > 24 && py < box.height - 24 && await page.evaluate(([ax, ay, lx, ly]) => {
      const cv = document.querySelector<HTMLCanvasElement>("canvas.map")!;
      // Nothing laid over the map at the place, or a finger's width around it.
      for (const [dx, dy] of [[0, 0], [-12, 0], [12, 0], [0, -12], [0, 12]] as const) if (document.elementFromPoint(ax! + dx, ay! + dy) !== cv) return false;
      return !(cv.dataset.pointers ?? "").split(" ").filter(Boolean).some((p) => {
        const [x0, y0, x1, y1] = p.slice(p.lastIndexOf(":") + 1).split(",").map(Number);
        return lx! > x0! - 8 && lx! < x1! + 8 && ly! > y0! - 8 && ly! < y1! + 8;
      });
    }, [box.x + px, box.y + py, px, py]);
    if (clear) { await map.click({ position: { x: px, y: py } }); return; }
    const before = await map.getAttribute("data-view");
    await page.getByRole("button", { name: "Zoom out" }).click();
    await expect(map).not.toHaveAttribute("data-view", before!);
  }
  throw new Error(`(${x}, ${y}) km is not on the map, or is hidden`);
}
