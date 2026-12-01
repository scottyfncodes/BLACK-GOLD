// The guided newcomer (Find the Fun, docs/investigations/find-the-fun.md §0). A scripted player with no
// oilfield knowledge that does only what the screen asks: it taps the ringed hills the guide points at,
// presses whatever the guide card (phone) or the survey's notes (desktop) offer next, accepts the driller's
// recommended choice, and lets time pass only with "Carry on". Analysis only; not part of CI.
//
// It measures what the game asks of a newcomer and how fast, not what a newcomer feels.
//
// Usage: npx vite build && npx vite preview --port 4173 &
//        node tools/playtest/newcomer.mjs [phone|desktop] [seed|fresh] [realSeconds=300] [ask|judgement] [outDir]
// Writes <outDir>/log.json (every action with real and game time, cash, the guide's line, every prompt) and
// screenshots of the first view of each kind of moment.
import { chromium, devices } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const [device = "phone", seed = "fresh", seconds = "300", orders = "ask", outArg] = process.argv.slice(2);
const out = outArg ?? `playtest-${device}-${seed}-${orders}`;
mkdirSync(out, { recursive: true });
const URL = process.env.PLAYTEST_URL ?? "http://localhost:4173/";

const browser = await chromium.launch();
const ctx = device === "phone" ? await browser.newContext({ ...devices["iPhone 13"] }) : await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const t0 = Date.now();
const now = () => +((Date.now() - t0) / 1000).toFixed(1);
const log = [], prompts = [], shots = new Set();
let taps = 0;

const state = () => page.evaluate(() => {
  const s = window.blackGold.snapshot(), w = s.ops.well, p = s.ops.crew.pending;
  return {
    time: s.time, speed: s.speed, cash: Math.round(s.ops.cash), status: s.status, milestone: s.milestone,
    ended: s.ops.outcome.endedAt !== null, producers: s.ops.production.producers.length, task: !!s.knowledge.task,
    well: w && { name: w.name, status: w.status, depth: Math.round(w.depthFt), outcome: w.outcome, auto: w.auto },
    pending: p && { kind: p.kind, text: p.text, cost: p.costCents },
    hills: s.print.hills.map((h) => ({ name: h.name, x: h.x, y: h.y, r: h.radius })),
    evidence: s.knowledge.evidence.map((e) => e.kind),
    // Where the party saw signs on land the company now holds: a newcomer stakes by the red mark.
    signsOnLeases: s.knowledge.evidence.filter((e) => e.kind === "surfaceSign" && e.sign !== "mound" && s.ops.leases.leases.some((l) => l.status === "active" && l.surveyId === e.surveyId)).map((e) => ({ x: e.x, y: e.y })),
    date: new Date(Date.UTC(1890, 0, 1) + s.time * 60_000).toISOString().slice(0, 10),
  };
});
const visible = (l) => l.isVisible().catch(() => false);
const enabled = async (l) => (await visible(l)) && (await l.isEnabled({ timeout: 300 }).catch(() => false));
const record = async (action, extra = {}) => {
  const s = await state();
  const guide = await page.getByTestId("guide-text").textContent({ timeout: 200 }).catch(() => null);
  log.push({ t: now(), date: s.date, cash: s.cash, action, guide, status: s.status, well: s.well, ...extra });
};
const tap = async (locator, action) => { await locator.click({ timeout: 5_000 }); taps++; await record(action); };
const shot = async (kind) => { if (shots.has(kind)) return; shots.add(kind); await page.screenshot({ path: `${out}/${String(shots.size).padStart(2, "0")}-${kind}.png` }); };

/** Tap a place on the map in km, zooming out when it is off the map or covered. */
async function tapKm(x, y) {
  const map = page.getByTestId("map");
  for (let i = 0; i < 6; i++) {
    await map.scrollIntoViewIfNeeded();
    const box = await map.boundingBox();
    const [cx, cy, s] = (await map.getAttribute("data-view")).split(",").map(Number);
    const px = (x - cx) * s + box.width / 2, py = (y - cy) * s + box.height / 2;
    const clear = px > 24 && px < box.width - 24 && py > 24 && py < box.height - 24
      && await page.evaluate(([ax, ay]) => document.elementFromPoint(ax, ay)?.tagName === "CANVAS", [box.x + px, box.y + py]);
    if (clear) { await map.click({ position: { x: px, y: py } }); taps++; return; }
    await page.getByRole("button", { name: "Zoom out" }).click();
    await page.waitForTimeout(250);
  }
}

await page.goto(URL);
await page.getByTestId("date").waitFor();
if (seed !== "fresh") await page.evaluate((s) => window.blackGold.newCampaign(s), seed);
if (orders === "judgement") await page.evaluate(() => window.blackGold.command("crew.orders", { authority: "judgement", budgetCents: 15_000 }));
await page.waitForTimeout(500);
await shot("opening");
await record("load");

// Places a newcomer would try, in order: each ringed hill's crest, then rings around them.
const places = [];
const walkedHere = new Set();
let lastPlace = null, stakeTry = 0, decides = 0;

while (now() < Number(seconds)) {
  const s = await state();
  if (s.ended) { await shot("ended"); await record("the company is finished"); break; }
  if (s.milestone) { await shot("milestone"); await tap(page.locator("dialog[open] button").first(), `milestone: ${s.milestone}`); if (s.producers) break; continue; }

  // The driller's recommendation: his red button, except "plug it or drill on" once, when he recommends nothing.
  if (s.pending && await visible(page.getByTestId("advice-yes"))) {
    prompts.push({ t: now(), date: s.date, depth: s.well?.depth, ...s.pending });
    await shot(`advice-${s.pending.kind}`);
    if (s.pending.kind === "decide" && decides++ === 0) await tap(page.getByTestId("advice-no"), "advice: drill on");
    else if (!(await enabled(page.getByTestId("advice-yes")))) await tap(page.getByTestId("advice-no"), `advice: cannot pay for ${s.pending.kind}, decline`);
    else await tap(page.getByTestId("advice-yes"), `advice: accept ${s.pending.kind}`);
    continue;
  }

  if (await visible(page.getByTestId("rig-scene"))) {
    const result = page.getByTestId("rig-result");
    if (await visible(result)) {
      await page.waitForTimeout(800);
      await shot(`result-${s.well?.status}`);
      if (await enabled(page.getByTestId("cap"))) { await tap(page.getByTestId("cap"), "cap the well"); continue; }
      await tap(result.getByRole("button", { name: "Back to the map" }), `back to the map: ${s.well?.outcome}`);
      continue;
    }
    const fish = page.getByRole("button", { name: /^(Fishing|Swaging) job/ });
    if (s.well?.status === "stuck" && await enabled(fish)) { await tap(fish, "fishing job"); continue; }
    const driller = page.getByTestId("driller").first();
    if (s.well && !s.well.auto && await enabled(driller)) { await shot("rig"); await tap(driller, "let the driller"); continue; }
    if (await visible(page.getByTestId("set-drive"))) { await tap(page.getByTestId("set-drive"), "set the drive pipe"); continue; }
    const carry = page.locator(".rig [role=radio]").filter({ hasText: "Carry on" }).first();
    if (s.speed !== "skip" && await visible(carry)) await tap(carry, "carry on (rig)");
    await page.waitForTimeout(600);
    continue;
  }

  // What the screen offers next: the guide card on a phone, the survey's notes on a desktop.
  let act = page.getByTestId("guide-act");
  if (!(await enabled(act))) {
    const heading = await page.locator("#notes-h").textContent({ timeout: 200 }).catch(() => null);
    for (const id of ["next-act", "walk", "lease-asking", "stake", "to-rig"]) {
      const b = page.getByTestId(id).first();
      if (id === "walk" && walkedHere.has(heading)) continue;
      if (await enabled(b)) { act = b; break; }
    }
  }
  if (await enabled(act)) {
    const label = (await act.textContent()).trim();
    if (/^Walk/.test(label)) walkedHere.add(await page.locator("#notes-h").textContent({ timeout: 200 }).catch(() => null));
    await tap(act, `screen: ${label}`);
    if (/^Stake/.test(label) && (lastPlace || s.signsOnLeases.length)) {
      const o = [[0.5, 0], [0, 0.5], [-0.5, 0], [0, -0.5], [0.3, 0.3], [0.15, 0]][stakeTry++ % 6];
      await page.waitForTimeout(300);
      const sign = s.signsOnLeases.at(-1);
      if (sign) await tapKm(sign.x + o[0] * 0.1, sign.y + o[1] * 0.1);
      else await tapKm(lastPlace.x + o[0] * lastPlace.r, lastPlace.y + o[1] * lastPlace.r);
      await page.waitForTimeout(400);
      await record("tap the spot for the derrick");
    }
    continue;
  }

  const guide = (await page.getByTestId("guide-text").textContent({ timeout: 200 }).catch(() => "")) ?? "";
  if (/Tap the land|Walk more land|Send the party|Lease a ringed survey/.test(guide) && !s.task) {
    if (!places.length) for (const ring of [0, 0.7, 1.4, 2.1]) for (const h of s.hills) for (let k = 0; k < (ring ? 8 : 1); k++) {
      const a = (k * Math.PI) / 4;
      places.push({ ...h, x: h.x + Math.cos(a) * ring * h.r, y: h.y + Math.sin(a) * ring * h.r });
    }
    // Leasing goes back to the last place walked; scouting moves on.
    const p = /Lease/.test(guide) ? lastPlace : places.shift();
    if (!p) { await record("the newcomer has run out of places to try"); break; }
    lastPlace = p;
    await page.keyboard.press("Escape");
    await tapKm(p.x, p.y);
    await page.waitForTimeout(150);
    if (/Lease/.test(guide) && !(await enabled(page.getByTestId("guide-act")))) lastPlace = null;
    continue;
  }

  const carry = page.locator(".speeds .speed[data-speed=skip]");
  if (s.speed !== "skip") await tap(carry, "carry on");
  await page.waitForTimeout(600);
}

await shot("final");
const s = await state();
const summary = { device, seed, orders, realSeconds: now(), taps, prompts: prompts.length, technical: prompts.filter((p) => ["case", "drive", "setdrive", "fish"].includes(p.kind)).length, final: { date: s.date, cash: s.cash, well: s.well, producers: s.producers } };
writeFileSync(`${out}/log.json`, JSON.stringify({ ...summary, prompts, log }, null, 1));
console.log(JSON.stringify(summary));
await browser.close();
