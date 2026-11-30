import { expect, test, type Page } from "@playwright/test";
import { gameEngine } from "../../src/sim";
import { strikeCapped } from "../fixtures/strike";
import { loadWorld } from "./world";

/**
 * Contract-market step 5, through the UI on phone and desktop: after the company's strike it puts its
 * rig out for hire from the field notes; in its turn a venture's man asks for the rig, by name, with
 * the terms and how deep his money goes; the company takes the job; the rig view shows the venture's
 * well, the company's crew on the line, and no pipe of the venture's to order; the hole ends and is
 * settled. The same world as rush.spec.ts.
 */

type Snap = {
  speed: string;
  ops: {
    well: { status: string; outcome?: string } | null;
    crew: { pending: { id: number; kind: string } | null };
    production: { producers: unknown[] };
    contracting: { forHire: { form: string } | null; offer: { principal: { name: string }; operator: string } | null; client: { hole: { status: string }; settled: { owedCents: number; paidCents: number } | null } | null };
  };
};
type Runtime = { snapshot(): Snap; newCampaign(s: string): Promise<void>; command(t: string, p: unknown): string | null; setSpeed(s: string): void };
const rt = <T,>(page: Page, fn: (g: Runtime, arg: never) => T, arg?: unknown) => page.evaluate(([f, a]) => new Function("g", "a", `return (${f})(g, a)`)((window as unknown as { blackGold: Runtime }).blackGold, a), [fn.toString(), arg] as const) as Promise<Awaited<T>>;
const snap = (page: Page) => rt(page, (g) => g.snapshot());

async function skipOnce(page: Page) {
  await rt(page, (g) => g.setSpeed("skip"));
  await expect.poll(async () => (await snap(page)).speed, { timeout: 15_000 }).toBe("paused");
}

test("the company's rig goes out for hire; a venture's man asks for it by name; the company takes the job and drills the venture's well", async ({ page }) => {
  test.setTimeout(240_000);
  // Step 5.2: the strike is drilled and capped by the sim with the shared test fixture (tests/fixtures/strike.ts:
  // at the calibrated pace the company of the script cannot pay to cap it unaided), then loaded as a save.
  await loadWorld(page, strikeCapped(gameEngine));
  expect((await snap(page)).ops.well!.outcome).toMatch(/^OIL/);
  expect((await snap(page)).ops.production.producers.length).toBe(1);
  await page.keyboard.press("Escape");
  // Months pass until the Rush brings other operators; the notes then offer the rig for hire.
  for (let i = 0; i < 12; i++) {
    if (await page.getByTestId("contracting").count()) break;
    await skipOnce(page);
    await page.getByTestId("carry-on").click({ timeout: 500 }).catch(() => {});
  }
  const block = page.getByTestId("contracting");
  await block.scrollIntoViewIfNeeded();
  await page.getByTestId("for-hire-footage").click();
  await expect(page.getByTestId("for-hire-footage")).toHaveAttribute("aria-checked", "true");
  expect((await snap(page)).ops.contracting.forHire?.form).toBe("footage");

  // In its turn, a venture's man asks for the rig.
  for (let i = 0; i < 40 && !(await snap(page)).ops.contracting.offer; i++) await skipOnce(page);
  const offer = (await snap(page)).ops.contracting.offer!;
  expect(offer).toBeTruthy();
  const sheet = page.getByTestId("offer-sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText(offer.principal.name);
  await expect(sheet).toContainText(/By the foot, at 60¢/);
  await expect(sheet).toContainText(/ft, what his money pays for/);
  await expect(sheet).toContainText(/The derrick and the pipe/);
  await page.getByTestId("offer-accept").click();

  // The rig view: the venture's well, the company's crew on the line, no pipe of the venture's to order.
  const panel = page.getByTestId("client-panel");
  await expect(panel).toBeVisible();
  await expect(panel).toContainText(`for ${offer.principal.name}`);
  await expect(page.getByTestId("client-withdraw")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Set .*inch/ })).toHaveCount(0);
  await page.keyboard.press("Escape");

  // The hole runs to its end and is settled.
  for (let i = 0; i < 40; i++) {
    const s = await snap(page);
    if (s.ops.contracting.client?.settled) break;
    if (s.ops.crew.pending) await rt(page, (g, p: { id: number }) => g.command("crew.accept", { id: p.id }), s.ops.crew.pending);
    await skipOnce(page);
  }
  const done = (await snap(page)).ops.contracting.client!;
  expect(done.settled).toBeTruthy();
  expect(["gusher", "dry"]).toContain(done.hole.status);
  await expect(page.getByTestId("contracting-book")).toContainText("1 job");
});
