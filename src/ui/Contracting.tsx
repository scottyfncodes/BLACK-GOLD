import { useEffect, useRef } from "preact/hooks";
import type { GameRuntime, Snapshot } from "../app/runtime";
import { formatClock, formatDate } from "../app/runtime";
import { SURVEYS } from "../content/geography/surveys";

/**
 * Step 5: the company sells drilling. A venture asks for the company's rig through a man of its
 * own: who he is, what he wants drilled and where, on the company's terms, how deep his money goes,
 * and that he wants an answer within the day. Minimal by decision; a transaction with a person,
 * not a task.
 */
const usd = (cents: number) => "$" + (cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });
const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function OfferSheet({ runtime, snap, hidden, onOpenRig }: { runtime: GameRuntime; snap: Snapshot; hidden: boolean; onOpenRig: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const o = snap.ops.contracting.offer;
  const open = !hidden && !!o;
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { runtime.setSpeed("paused"); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open, runtime]);
  const survey = o ? SURVEYS.find((s) => s.id === o.surveyId)?.name ?? "" : "";
  return (
    <dialog ref={ref} class="sheet outcome offer-sheet" aria-label="An offer of work for the rig" data-testid="offer-sheet" onCancel={(e) => e.preventDefault()}>
      {open && o && (
        <div class="sheet-body">
          <p class="outcome-kicker">Wanted: the company's rig</p>
          <h2 class="outcome-title">{o.principal.name}</h2>
          <p class="meta">{cap1(o.principal.calling)}, for {o.operator}</p>
          <p class="outcome-lede">{cap1(o.operator)} has the {survey} survey and wants a well drilled on it. {o.principal.name} asks whether the company's rig will take the job.</p>
          <dl class="offer-terms">
            <dt>Terms</dt><dd>{o.form === "footage" ? "By the foot, at 60¢" : "By the day, at $21"}: the company's terms</dd>
            <dt>As deep as</dt><dd>{o.form === "footage" ? `${o.limitFt!.toLocaleString("en-US")} ft, what his money pays for` : `${o.limitDays} days, what his money pays for`}</dd>
            <dt>He pays for</dt><dd>The derrick and the pipe{o.form === "day" ? ", and any fishing" : ""}</dd>
            <dt>The company risks</dt><dd>{o.form === "footage" ? "Its crew's days: a hole lost or left unfinished earns nothing" : "Being paid short, if his money runs out first"}</dd>
          </dl>
          <p class="meta">He wants an answer by {formatDate(o.until)}, {formatClock(o.until)}. Turned down, he looks for another rig.</p>
          <div class="acts">
            <button type="button" class="button button-primary" data-testid="offer-accept" onClick={() => { if (!runtime.command("contract.accept", {})) onOpenRig(); }}>Take the job<small>the crew moves the rig today</small></button>
            <button type="button" class="button" data-testid="offer-decline" onClick={() => runtime.command("contract.decline", {})}>Turn it down<small>he will look elsewhere</small></button>
          </div>
        </div>
      )}
    </dialog>
  );
}

/** The standing order on the company's rig, and its contract drilling so far. Shown once the field has other operators. */
export function ContractingBlock({ runtime, snap }: { runtime: GameRuntime; snap: Snapshot }) {
  const c = snap.ops.contracting;
  if (!snap.ops.rush.operators.length || !snap.ops.bank.rigOwned) return null;
  const form = c.forHire?.form ?? null;
  const b = c.book;
  const set = (f: "footage" | "day" | null) => () => { if (f !== form) runtime.command("contract.forHire", { form: f }); };
  return (
    <div class="hire contracting" data-testid="contracting">
      <h3>Contract drilling</h3>
      <p class="meta">Put the rig out for hire and the field's ventures will ask for it in their turn, after the rigs already idle in the county. Each asks in person; the company may turn a job down.</p>
      <div class="hire-deposit" role="radiogroup" aria-label="The company's rig for hire">
        <button type="button" role="radio" aria-checked={form === null} data-testid="for-hire-off" onClick={set(null)}>Not for hire</button>
        <button type="button" role="radio" aria-checked={form === "footage"} data-testid="for-hire-footage" onClick={set("footage")}>By the foot</button>
        <button type="button" role="radio" aria-checked={form === "day"} data-testid="for-hire-day" onClick={set("day")}>By the day</button>
      </div>
      {b && b.jobs > 0 && (
        <p class="meta" data-testid="contracting-book">{b.jobs === 1 ? "1 job" : `${b.jobs} jobs`} · {usd(b.paidCents)} paid{b.shortCents > 0 ? ` · ${usd(b.shortCents)} owed and not paid` : ""}{b.lost > 0 ? ` · ${b.lost} lost by the foot` : ""}{b.declined > 0 ? ` · ${b.declined} turned down` : ""}</p>
      )}
    </div>
  );
}
