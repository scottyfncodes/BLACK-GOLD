/**
 * The guide card on the map: the road to first oil (five stops, the company's place on it), one
 * short line of what to do, and on a phone, where the notes are far below, the one action that
 * moves the company along, right where the player tapped.
 */
import type { GameRuntime, Snapshot } from "../app/runtime";
import type { Selection } from "../render/plate/map";
import { SURVEYS } from "../content/geography/surveys";
import { activeLease, askingTerms, COSTS, FIELD_COSTS, publicNews, rivalHolder, WALK_DAYS } from "../sim";
import { rigWell } from "./rigWell";
import { STATIONS, type Station } from "./road";

export function Road({ station }: { station: Station }) {
  const at = STATIONS.findIndex((s) => s.id === station);
  return (
    <ol class="road" data-testid="road" data-station={station} aria-label={`The road to first oil: step ${at + 1} of ${STATIONS.length}, ${STATIONS[at]!.name.toLowerCase()}`}>
      {STATIONS.map((s, i) => (
        // Keyed by whether it is the current stop, so the mark is stamped afresh when the company reaches it.
        <li key={i === at ? `${s.id}-now` : s.id} class={`road-stop${i < at ? " is-done" : i === at ? " is-now" : ""}`} aria-current={i === at ? "step" : undefined}>
          <span class="road-mark" aria-hidden="true" />
          <span class="road-name">{s.name}</span>
        </li>
      ))}
    </ol>
  );
}

export interface GuideAct {
  label: string;
  sub?: string;
  run: () => void;
  disabled?: boolean;
}

const usd = (n: number) => "$" + Math.floor(n).toLocaleString("en-US");
const going = (status: string) => status === "rigging" || status === "drilling" || status === "stuck";

/**
 * Find the Fun step 2: what a derrick leaves the company, said before the money is spent. A newcomer with
 * $424 raised a $350 derrick and the money was gone two days into the hole.
 */
export function afterDerrick(ops: Snapshot["ops"]): string {
  const days = Math.max(0, Math.floor((ops.cash - COSTS.rigUp) / ops.dayRate));
  return `then ${days} ${days === 1 ? "day" : "days"} of drilling`;
}

/** Whether the company can raise a derrick now (a lease to stand it on is the map's business). */
function canStake(snap: Snapshot): boolean {
  const w = rigWell(snap.ops);
  return !(w && going(w.status)) && snap.ops.bank.rigOwned && !snap.ops.contract && !snap.ops.outcome.ended && snap.ops.cash >= COSTS.rigUp;
}

/**
 * The one action the card offers. Nothing when a sheet is already asking the player something,
 * or when the next move is a choice better made in the notes.
 */
export function guideAct({ runtime, snap, selection, station, onStake, onOpenRig }: {
  runtime: GameRuntime; snap: Snapshot; selection: Selection; station: Station | null; onStake: () => void; onOpenRig: () => void;
}): GuideAct | null {
  const ops = snap.ops;
  if (ops.outcome.endedAt !== null || ops.crew.pending || ops.contracting.offer) return null;
  // The party is out: nothing comes of it until time runs.
  if (snap.knowledge.task) return snap.speed === "paused" ? { label: "Carry on", sub: "until they are back", run: () => runtime.setSpeed("skip") } : null;

  if (selection?.kind === "survey") {
    const s = SURVEYS.find((x) => x.id === selection.id);
    if (!s || rivalHolder(ops.rush, s.id, snap.time)) return null;
    if (activeLease(ops.leases, s.id, snap.time)) return canStake(snap) ? { label: "Stake a well", sub: `${usd(COSTS.rigUp)} · ${afterDerrick(ops)}`, run: onStake } : null;
    const walked = snap.knowledge.evidence.some((e) => e.kind === "walked" && e.surveyId === s.id);
    if (!walked) {
      const cents = WALK_DAYS(s.acres) * FIELD_COSTS.walkDayCents;
      const d = WALK_DAYS(s.acres);
      return { label: "Walk it", sub: `${d} ${d === 1 ? "day" : "days"} · $${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`, disabled: ops.cash * 100 < cents, run: () => runtime.command("fieldwork.walk", { surveyId: s.id }) };
    }
    // Lease where the party saw what the game's advice says oil gives away: gas, sour water, paraffin dirt.
    if (!signsOn(snap, s.id, { rise: false })) return null;
    const t = askingTerms(s, snap.print, publicNews(ops));
    return { label: "Lease it", sub: usd(t.askingCents / 100), disabled: ops.cash < t.askingCents / 100, run: () => runtime.command("lease.take", { surveyId: s.id, offer: "asking" }) };
  }
  if (selection) return null;

  const w = rigWell(ops);
  if (station === "oil") return { label: "Go to the rig", sub: "cap the well", run: onOpenRig };
  if (w && going(w.status)) return { label: "Go to the rig", run: onOpenRig };
  if (station === "stake" && canStake(snap)) return { label: "Stake a well", sub: `${usd(COSTS.rigUp)} · ${afterDerrick(ops)}`, run: onStake };
  return null;
}

/** Whether the company's party saw signs on this survey: gas, sour water, paraffin dirt, and (unless left out) a rise. */
export function signsOn(snap: Pick<Snapshot, "knowledge">, surveyId: string, { rise = true } = {}): boolean {
  return snap.knowledge.evidence.some((e) => e.kind === "surfaceSign" && e.surveyId === surveyId && (rise || e.sign !== "mound"));
}

interface CardProps {
  station: Station | null;
  /** The short line of what to do. */
  text: string | null;
  /** On a phone: what is selected, which leads down to its notes. */
  name: string | null;
  /** On a phone, beside the name: what the party found there, if nothing. */
  note?: string | null;
  act: GuideAct | null;
  onNotes: () => void;
}

export function GuideCard({ station, text, name, note, act, onNotes }: CardProps) {
  return (
    <div class={`guide${station ? "" : " guide-plain"}${name ? " has-name" : ""}`} data-testid="map-cue">
      {station && <Road station={station} />}
      <div class="guide-row">
        {text && <p class="guide-text" data-testid="guide-text">{text}</p>}
        {name && (
          <button type="button" class="guide-name" onClick={onNotes} aria-label={`${name}: its notes`}>
            <span class="guide-name-text">{name}</span>{note && <small>{note}</small>}<span class="guide-down" aria-hidden="true">↓</span>
          </button>
        )}
        {act ? (
          <button type="button" class="guide-act" data-testid="guide-act" disabled={act.disabled} onClick={act.run}>
            {act.label}{act.sub && <small>{act.sub}</small>}
          </button>
        ) : !name && (
          <button type="button" class="guide-more" onClick={onNotes}>More ↓</button>
        )}
      </div>
    </div>
  );
}
