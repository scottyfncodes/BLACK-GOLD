import { expect, test, type Page } from "@playwright/test";

/**
 * Contract-market step 4, through the UI on phone and desktop: once a contractor's rig has come to
 * the county (after the company's strike), the company's own survey offers to hire it. The terms
 * are the contractor's; the company chooses the rig and what to set aside, taps the spot, and the
 * rig view shows the contractor's crew on the tools with no line for the player to work. When the
 * hole is done the rig is free again. The same world as rush.spec.ts (oil at 1,335 ft).
 */
const SEED = "0000000000b10005";
const STRIKE = { surveyId: "A-121-7-5", x: 19.5791, y: 11.4509 };

type Hired = { contractor: string; form: string };
type Snap = {
  speed: string;
  ops: {
    cash: number;
    well: { id: string; status: string; outcome?: string; hired?: Hired | null } | null;
    crew: { pending: { id: number; kind: string } | null };
    rush: { contractors?: { id: string; wellId: string | null; left?: unknown }[] };
    hire: { offers: { contractorId: string }[]; waiting: unknown } | null;
  };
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

test("a contractor's rig is hired from the field notes: the contractor's terms, its crew on the tools, the rig free again after", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/");
  await expect(page.getByTestId("date")).toBeVisible();
  await rt(page, (g, s: string) => g.newCampaign(s), SEED);
  await expect(page.getByTestId("map")).toHaveAttribute("data-view", /,/);
  // The strike, through the runtime's command path (the same the buttons use).
  for (const [type, payload] of [["crew.orders", { authority: "judgement", budgetCents: 100_000 }], ["lease.take", { surveyId: STRIKE.surveyId, offer: "asking" }], ["rig.spud", { x: STRIKE.x, y: STRIKE.y }], ["rig.auto", { on: true }]] as const) {
    expect(await rt(page, (g, a: [string, unknown]) => g.command(a[0], a[1]), [type, payload])).toBeNull();
  }
  for (let i = 0; i < 80; i++) {
    const s = await snap(page);
    if (s.ops.well?.status === "gusher" || s.ops.well?.status === "dry") break;
    if (s.ops.crew.pending) await rt(page, (g, p: { id: number; kind: string }) => g.command(p.kind === "quit" || p.kind === "decide" ? "crew.decline" : "crew.accept", { id: p.id }), s.ops.crew.pending);
    if (s.ops.well?.status === "stuck") await rt(page, (g) => g.command("rig.fish", {}));
    await skipOnce(page);
  }
  expect((await snap(page)).ops.well!.outcome).toMatch(/^OIL/);
  expect(await rt(page, (g) => g.command("bank.borrow", { cents: 5_000 }) ?? g.command("prod.cap", {}))).toBeNull();

  // Before any contractor has come, nothing is offered.
  expect((await snap(page)).ops.hire).toBeNull();
  // Months pass until a contractor's rig stands idle in the county.
  for (let i = 0; i < 40 && !((await snap(page)).ops.hire?.offers.length); i++) await skipOnce(page);
  const offer = (await snap(page)).ops.hire!.offers[0]!;
  expect(offer).toBeDefined();

  // The company's survey offers the rig, on the contractor's terms.
  await page.keyboard.press("Escape");
  await tapKm(page, STRIKE.x, STRIKE.y + 0.35);
  const hire = page.getByTestId("hire");
  await hire.scrollIntoViewIfNeeded();
  await expect(hire).toContainText("Or hire a contractor's rig");
  await page.getByTestId("deposit-700").click();
  await expect(page.getByTestId("deposit-700")).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("hire-offers")).toContainText(/By the foot, to 1,166 ft|By the day only, for 33 days/);
  await page.getByTestId(`hire-${offer.contractorId}`).click();
  await expect(page.locator(".map-hint")).toContainText("derrick should stand");
  await tapKm(page, STRIKE.x, STRIKE.y + 0.35);

  // The rig view: the contractor's crew on the tools, no line and no controls to take.
  const panel = page.getByTestId("hired-panel");
  await expect(panel).toBeVisible();
  await expect(panel).toContainText(/on the tools · by the (foot|day)/);
  await expect(page.getByTestId("driller")).toHaveCount(0);
  await expect(page.getByTestId("feed")).toHaveCount(0);
  const w = (await snap(page)).ops.well!;
  expect(w.hired?.contractor).toBe(offer.contractorId);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);

  // The hole runs to its end; the contractor's rig is free again.
  for (let i = 0; i < 30; i++) {
    const s = await snap(page);
    if (s.ops.well?.status === "gusher" || s.ops.well?.status === "dry") break;
    if (s.ops.crew.pending) await rt(page, (g, p: { id: number; kind: string }) => g.command(p.kind === "quit" || p.kind === "decide" ? "crew.decline" : "crew.accept", { id: p.id }), s.ops.crew.pending);
    await skipOnce(page);
  }
  const end = await snap(page);
  expect(["gusher", "dry"]).toContain(end.ops.well!.status);
  expect(end.ops.rush.contractors!.find((c) => c.id === offer.contractorId)!.wellId).not.toBe(w.id);
});
