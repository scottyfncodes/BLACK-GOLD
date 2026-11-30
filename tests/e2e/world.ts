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
