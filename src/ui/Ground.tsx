import type { Snapshot } from "../app/runtime";
import type { Selection } from "../render/plate/map";
import { SURVEYS, insidePoly } from "../content/geography/surveys";
import { readSpot, riseNear, risesOf, type AccountEvidence, type Rise } from "../sim";

const ft = (n: number) => Math.round(n).toLocaleString("en-US");

/**
 * Where the company would look on a survey: its most prominent known rise (printed, or seen by the
 * party), else the middle of the survey. Public information only.
 */
export function riseOf(snap: Snapshot, surveyId: string): { x: number; y: number; named: string } {
  const s = SURVEYS.find((x) => x.id === surveyId)!;
  const hill = snap.print.hills.filter((h) => insidePoly(s.poly, h.x, h.y)).sort((a, b) => b.reliefFt - a.reliefFt)[0];
  if (hill) return { x: hill.x, y: hill.y, named: hill.name };
  const mound = snap.knowledge.evidence.filter((e) => e.kind === "surfaceSign" && e.sign === "mound" && e.surveyId === surveyId).sort((a, b) => ((b as { reliefFt?: number }).reliefFt ?? 0) - ((a as { reliefFt?: number }).reliefFt ?? 0))[0];
  if (mound && mound.kind === "surfaceSign") return { x: mound.x, y: mound.y, named: "the rise" };
  const xs = s.poly.map((p) => p[0]), ys = s.poly.map((p) => p[1]);
  return { x: xs.reduce((a, b) => a + b, 0) / xs.length, y: ys.reduce((a, b) => a + b, 0) / ys.length, named: "the survey" };
}

/**
 * What the company makes of a survey's ground: an interpretation, labelled as one, naming the
 * evidence it rests on. Blank when the company has nothing that bears on depth here.
 */
export function GroundReading({ snap, surveyId }: { snap: Snapshot; surveyId: string }) {
  const at = riseOf(snap, surveyId);
  const r = readSpot(snap.knowledge.evidence, at.x, at.y);
  if (!r.expect && !r.rockDry && !r.offRock) return null;
  const e = r.expect;
  return (
    <div class="reading" data-testid="reading">
      <h3>What the company makes of it <small>a reading, not a fact</small></h3>
      {e && (
        <p>
          Under {at.named}, the rock is looked for <b>{e.rockFt[1] === null ? `deeper than ${ft(e.rockFt[0])} ft` : `at ${ft(e.rockFt[0])} to ${ft(e.rockFt[1])} ft`}</b>.{" "}
          {e.source === "geologist" ? "On the geologist's reading of the rise: a guess from the lie of the land." : e.source === "settler" ? `Because ${e.basis}: a settler's memory, not a log.` : `Because ${e.basis}: our own log.`}
        </p>
      )}
      {r.offRock && <p data-testid="off-rock">Off the rock, by our reading: {r.offRock}. Rock is not to be looked for here at the crest's depth.</p>}
      {r.rockDry && <p class="red">No oil in the rock here, by our reading: {r.rockDry}.</p>}
      <p class="empty">Rock is no promise of oil. Where oil is found in this country, it is in that rock or in the sands against its flanks.</p>
    </div>
  );
}

const STATUS: Record<Rise["status"], string> = { untested: "no hole yet", partly: "partly tested", crest: "the crest tested", oil: "oil found" };

/** The rise a survey's ground belongs to, as the company has it: on the survey, or the nearest one whose holes reach it. */
export function riseFor(snap: Snapshot, surveyId: string): Rise | null {
  const rises = risesOf(snap.knowledge.evidence, snap.print);
  const at = riseOf(snap, surveyId);
  return rises.find((r) => r.surveyId === surveyId && Math.hypot(r.x - at.x, r.y - at.y) < 0.6) ?? rises.find((r) => r.surveyId === surveyId) ?? riseNear(rises, at.x, at.y);
}

/**
 * The case for a rise: what has been seen of it, what the company makes of that, and what is not
 * known. Built from the company's evidence only; it weighs nothing for the owner and never says a
 * rise is finished with.
 */
export function RiseCase({ snap, surveyId, onSelect }: { snap: Snapshot; surveyId: string; onSelect?: (s: Selection) => void }) {
  const r = riseFor(snap, surveyId);
  if (!r) return null;
  // The rise's crest is on another survey: say so, so fieldwork and a lease go where the rise is.
  const crestOn = r.surveyId && r.surveyId !== surveyId ? SURVEYS.find((x) => x.id === r.surveyId) : undefined;
  return (
    <details class="account rise-case" data-testid="rise-case" open={r.status !== "untested" || r.read.length > 0 || !!crestOn}>
      <summary>The case for {r.name}: {STATUS[r.status]}</summary>
      {crestOn && (
        <p class="crest-elsewhere" data-testid="crest-elsewhere">
          The crest of {r.name} is on the {crestOn.name} survey, not this one.{" "}
          {onSelect && <button type="button" class="link" onClick={() => onSelect({ kind: "survey", id: crestOn.id })}>Go to the {crestOn.name} survey</button>}
        </p>
      )}
      <h4>Seen</h4>
      <ul>{r.seen.map((p, i) => <li key={i}>{p}</li>)}</ul>
      {r.read.length > 0 && (
        <>
          <h4>What we make of it <small>readings, not facts</small></h4>
          <ul class="suggests" data-testid="rise-read">{r.read.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </>
      )}
      <h4>Not known</h4>
      <ul data-testid="rise-open">{r.open.map((p, i) => <li key={i}>{p}</li>)}</ul>
    </details>
  );
}

/** What a hole proved, what the company may make of it, and what it leaves unknown. */
export function HoleAccount({ account, open = false }: { account: AccountEvidence; open?: boolean }) {
  return (
    <details class="account" data-testid="account" open={open}>
      <summary>What the {account.name} proved</summary>
      <h4>Proved, by the bailer</h4>
      <ul>{account.proved.map((p, i) => <li key={i}>{p}</li>)}</ul>
      {account.suggests.length > 0 && (
        <>
          <h4>What we make of it <small>a reading</small></h4>
          <ul class="suggests">{account.suggests.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </>
      )}
      <h4>Still unknown</h4>
      <ul>{account.unknown.map((p, i) => <li key={i}>{p}</li>)}</ul>
      <p class="account-cost">The hole cost ${ft(account.costCents / 100)}.</p>
    </details>
  );
}

/** The account of a given well, if the company has written one. */
export const accountFor = (snap: Snapshot, wellId: string): AccountEvidence | undefined =>
  snap.knowledge.evidence.find((e): e is AccountEvidence => e.kind === "account" && e.wellId === wellId);
