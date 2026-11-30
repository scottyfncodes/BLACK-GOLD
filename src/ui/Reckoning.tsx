import { useState } from "preact/hooks";
import type { GameRuntime, Snapshot } from "../app/runtime";

const ft = (n: number) => Math.round(n).toLocaleString("en-US");
const usd = (cents: number) => `$${Math.round(cents / 100).toLocaleString("en-US")}`;
const range = (a: number, b: number, f: (n: number) => string) => (Math.round(a) === Math.round(b) ? f(a) : `${f(a)}–${f(b)}`);

/**
 * Step 5.2 P1: the driller's reckoning, in one or two lines: how far the hole has to go and what that
 * costs at this pace, and how far the money goes. Public figures only (src/sim/company/reckoning.ts).
 */
export function ReckoningLine({ snap }: { snap: Snapshot }) {
  const r = snap.reckoning;
  if (!r) return null;
  const pace = `${Math.round(r.paceFtDay)} ft a day${r.paceFrom === "this hole" ? "" : " (the usual pace)"}`;
  const withBank = Math.floor(r.runwayDays) > Math.floor(r.cashDays) ? ` (${Math.floor(r.runwayDays)} with the bank's room)` : "";
  const money = `Money in hand for about ${Math.floor(r.cashDays)} days${withBank}: some ${ft(r.runwayFt)} ft deeper in all.`;
  if (!r.target) {
    return <p class="meta reckoning" data-testid="reckoning">At {pace}. {money} No depth to aim at: set one, or have the ground read.</p>;
  }
  const goal = r.target.kind === "set" ? `${ft(r.target.loFt)} ft, where you set it to stop,` : `the rock, looked for at ${range(r.target.loFt, r.target.hiFt, ft)} ft,`;
  return (
    <p class={`meta reckoning${r.short ? " red" : ""}`} data-testid="reckoning">
      At {pace}, {goal} is {r.daysLo! < 0.5 ? `up to ${Math.ceil(r.daysHi!)} days off: up to ${usd(r.costHiCents!)} more` : `about ${range(r.daysLo!, r.daysHi!, (n) => `${Math.ceil(n)}`)} days off: ${range(r.costLoCents!, r.costHiCents!, usd)} more`}{r.pipe ? `, with the ${r.pipe}` : ""}. {money}
      {r.short ? <b> It runs short.</b> : null}
    </p>
  );
}

/** Step 5.2 P1: the depth to stop at, set or cleared; while the crew holds there, drill on or plug. */
export function StopAt({ runtime, snap }: { runtime: GameRuntime; snap: Snapshot }) {
  const w = snap.ops.well;
  const [text, setText] = useState("");
  if (!w || !snap.reckoning) return null;
  const held = w.stopAtFt != null && w.depthFt >= w.stopAtFt && w.status === "drilling";
  if (held) {
    return (
      <div class="rig-row rig-row-two" data-testid="stop-held">
        <button type="button" class="button button-primary" onClick={() => runtime.command("rig.stopAt", { ft: null })}>Drill on<small>no depth set</small></button>
        <button type="button" class="button" onClick={() => runtime.command("rig.abandon", null)}>Plug the hole<small>at {ft(w.depthFt)} ft</small></button>
      </div>
    );
  }
  if (w.stopAtFt != null) {
    return (
      <p class="meta stop-at" data-testid="stop-at">
        The crew stops at <b>{ft(w.stopAtFt)} ft</b> and holds for your word.{" "}
        <button type="button" class="link" data-testid="stop-at-clear" onClick={() => runtime.command("rig.stopAt", { ft: null })}>Clear</button>
      </p>
    );
  }
  const n = Number(text);
  const ok = text.trim() !== "" && Number.isFinite(n) && n > w.depthFt;
  const set = () => { if (ok && !runtime.command("rig.stopAt", { ft: Math.round(n) })) setText(""); };
  return (
    <div class="stop-at" data-testid="stop-at">
      <label>Stop at <input type="number" inputMode="numeric" min={Math.ceil(w.depthFt) + 1} step={10} value={text} placeholder={`${Math.ceil((w.depthFt + 100) / 100) * 100}`} aria-label="Depth to stop at, in feet" data-testid="stop-at-ft" onInput={(e) => setText((e.currentTarget as HTMLInputElement).value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); set(); } }} /> ft</label>
      <button type="button" class="button" data-testid="stop-at-set" disabled={!ok} onClick={set}>Set</button>
    </div>
  );
}
