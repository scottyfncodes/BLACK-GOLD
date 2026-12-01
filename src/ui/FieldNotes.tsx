import type { GameRuntime, Snapshot } from "../app/runtime";
import { ReckoningLine } from "./Reckoning";
import { formatDate } from "../app/runtime";
import { SURVEYS, insidePoly } from "../content/geography/surveys";
import { haulQuote, worthHauling, activeLease, askingTerms, publicNews, lineAllInCents, lineCentsPerBbl as lineCentsPerBblUi, lineFor, lineOpen, LINE, BEDS_DAYS, bedLogs, CONSULT_DAYS, COSTS, FIELD_COSTS, INQUIRE_DAYS, MIN_LOGS, rivalHolder, WALK_DAYS, wholeFeet, type Evidence, type FieldTask, type NewsEvidence, type Well } from "../sim";
import { GroundReading, HoleAccount, RiseCase, riseOf } from "./Ground";
import type { Selection } from "../render/plate/map";
import { nextStep } from "./advice";
import { rigWell } from "./rigWell";
import { afterDerrick, type GuideAct } from "./Guide";
import { ContractingBlock } from "./Contracting";
import { useState } from "preact/hooks";
import type { HirePlan } from "./MapFigure";

interface Props {
  runtime: GameRuntime;
  snap: Snapshot;
  selection: Selection;
  onSelect: (s: Selection) => void;
  onStake: () => void;
  /** Step 4: stake a hole for a contractor's rig (an idle one, or the next free). */
  onHire: (plan: HirePlan) => void;
  onOpenRig: () => void;
  onOpenBooks: () => void;
  onOpenCrew: () => void;
  onOpenBook?: () => void;
  /** Find the Fun step 3: the guide's next action (an expedition, the geologist, a lease), offered here too. */
  nextAct?: GuideAct | null;
}

const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv", "xvi", "xvii", "xviii", "xix", "xx"];
const days = (n: number) => (n === 1 ? "1 day" : `${n} days`);
const cost = (cents: number) => `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;

function taskLine(task: FieldTask, snap: Snapshot): string {
  const back = `back ${formatDate(task.until)} at evening`;
  if (task.kind === "walk") return `The party is walking the ${SURVEYS.find((s) => s.id === task.surveyId)?.name ?? ""} survey; ${back}.`;
  if (task.kind === "inquire") return `Gone to ask ${snap.print.wells.find((w) => w.id === task.wellId)?.owner ?? "a settler"} about his well; ${back}.`;
  if (task.kind === "beds") return `A geologist from Austin is reading the company's logs; ${back}.`;
  return task.who === "geologist" ? `A geologist is coming from Austin; ${back}.` : `Asking around Beaumont; ${back}.`;
}

function evidenceLine(e: Evidence): { text: string; src: string; red?: boolean } {
  const when = formatDate(e.t);
  switch (e.kind) {
    case "surfaceSign": {
      const what = { mound: `A low rise, some ${e.reliefFt ?? "?"} ft above the prairie.`, gasSeep: "Gas bubbling up through standing water.", sourSpring: "A sour spring; the water smells of sulphur.", paraffinDirt: "Waxy, dark dirt that burns." }[e.sign];
      return { text: what, src: `Seen by the party, ${when} · ${e.strength}`, red: e.sign !== "mound" };
    }
    case "walked":
      return { text: e.found ? `Walked the survey: ${e.found} sign${e.found > 1 ? "s" : ""} noted.` : "Walked the survey: nothing noticed this time.", src: `${when}` };
    case "opinion":
      return { text: e.text, src: `${e.from === "geologist" ? "A geologist from Austin" : "Talk in Beaumont"}, ${when} · ${e.stance}` };
    case "sample":
      return { text: `Bailer sample, ${e.topFt}–${e.baseFt} ft: ${e.call}.`, src: `Our own well, ${when}`, red: !!e.show };
    case "wellRecord":
      return { text: `${e.owner}'s water well (${e.year}), ${e.depthFt} ft. ${e.intervals.length} beds described.`, src: `His account, ${when} · ${memoryWord(e.memory)}`, red: e.intervals.some((i) => i.show) };
    case "reading":
      return { text: e.text, src: `The geologist's reading, ${when} · an interpretation, from ${e.basis.join("; ")}` };
    case "news":
      return { text: e.text, src: `News in Beaumont, ${when} · hearsay`, red: false };
    case "beds":
      return { text: e.text, src: `The geologist's reading of the logs, ${when} · an interpretation, from ${e.logs} log${e.logs === 1 ? "" : "s"}` };
    case "account":
      return { text: `The ${e.name}, ended at ${e.deepestFt.toLocaleString("en-US")} ft${e.rock ? `: rock at about ${e.rock.topFt.toLocaleString("en-US")} ft${e.rockDry ? ", dry to the salt" : ""}` : ": no rock met"}.`, src: `Our own hole, ${when} · observed`, red: e.result !== "dry" };
  }
}

/**
 * The logs the company holds, and the geologist's reading of how the beds lie across them (M9b).
 * Every log that went through the gravel into the first water sand below it counts: the company's
 * own holes, and the wells settlers and other operators' drillers have told of.
 */
function LogsBlock({ runtime, snap }: { runtime: GameRuntime; snap: Snapshot }) {
  const logs = bedLogs(snap.knowledge.evidence);
  const last = [...snap.knowledge.evidence].reverse().find((e) => e.kind === "beds");
  const task = snap.knowledge.task;
  return (
    <div class="logs" data-testid="logs">
      <h3>The logs</h3>
      <p>The company holds <b>{logs.length}</b> log{logs.length === 1 ? "" : "s"} that reach the first water sand under the gravel ({logs.filter((l) => l.from === "own").length} its own, {logs.filter((l) => l.from === "told").length} told). A geologist can read from them how that sand lies across the country, and where it stands high. He needs at least {MIN_LOGS}.</p>
      {last && last.kind === "beds" && <p class="reading-line" data-testid="beds-reading">“{last.text}” <small>The geologist, {formatDate(last.t)} · a reading of {last.logs} logs, not a fact</small></p>}
      <div class="acts">
        <button type="button" class="button" data-testid="read-logs" disabled={!!task || snap.ops.cash * 100 < FIELD_COSTS.geologistCents} onClick={() => runtime.command("fieldwork.beds", {})}>
          Have a geologist read the logs<small>{days(BEDS_DAYS)} · {cost(FIELD_COSTS.geologistCents)}, fee and fare</small>
        </button>
      </div>
    </div>
  );
}

/** The land: the owner's terms, or the company's lease on it. Public information only. */
function LeaseBlock({ runtime, snap, surveyId }: { runtime: GameRuntime; snap: Snapshot; surveyId: string }) {
  const survey = SURVEYS.find((x) => x.id === surveyId)!;
  const lease = activeLease(snap.ops.leases, surveyId, snap.time);
  const rival = rivalHolder(snap.ops.rush, surveyId, snap.time);
  if (rival) {
    return (
      <div class="lease lease-theirs" data-testid="lease">
        <h3>Another operator's lease</h3>
        <p>{cap1(rival.operator)} holds this survey, since {formatDate(rival.since)}. It runs to <b>{formatDate(rival.until)}</b>, and longer while they drill or produce on it.</p>
        <p class="empty">The company cannot lease or drill here while they hold it.</p>
      </div>
    );
  }
  if (lease) {
    return (
      <div class="lease lease-ours" data-testid="lease">
        <h3>The company's lease</h3>
        <p>
          {lease.acres} acres, one-eighth royalty to {survey.owner}. Runs to <b>{formatDate(lease.expiresAt)}</b>
          {lease.renewals ? `, renewed ${lease.renewals} time${lease.renewals > 1 ? "s" : ""}` : ""}.
        </p>
        <p class="empty">Held while a well is drilled on it; otherwise renewed on a delay rental if the money is there.</p>
        <div class="acts"><button type="button" class="button button-quiet" onClick={() => runtime.command("lease.release", { surveyId })}>Release the lease</button></div>
      </div>
    );
  }
  // The same public facts the owner prices land by: every strike, other operators' too, and any line gathering nearby.
  const t = askingTerms(survey, snap.print, publicNews(snap.ops));
  const refused = (snap.ops.leases.refusedUntil[surveyId] ?? -1) > snap.time;
  const lapsed = snap.ops.leases.leases.some((l) => l.surveyId === surveyId && l.status === "lapsed");
  return (
    <div class="lease" data-testid="lease">
      <h3>The land</h3>
      <p>
        {survey.owner} asks <b>{dollars(t.askingCents / 100)}</b> bonus for a one-year lease of {t.acres} acres, with a one-eighth royalty on any oil sold.
        {t.reasons.length ? ` The price is up: ${t.reasons.join(", ")}.` : ""}
      </p>
      {lapsed && <p class="empty">Your earlier lease here has lapsed.</p>}
      <div class="acts">
        <button type="button" class="button button-primary" data-testid="lease-asking" disabled={snap.ops.cash < t.askingCents / 100} onClick={() => runtime.command("lease.take", { surveyId, offer: "asking" })}>
          Lease it<small>{dollars(t.askingCents / 100)}</small>
        </button>
        <button type="button" class="button" data-testid="lease-lower" disabled={refused || snap.ops.cash < t.lowerCents / 100} onClick={() => runtime.command("lease.take", { surveyId, offer: "lower" })}>
          Offer {dollars(t.lowerCents / 100)}<small>{refused ? "refused this month" : "the owner may refuse"}</small>
        </button>
      </div>
    </div>
  );
}

const dollars = (n: number) => "$" + Math.floor(n).toLocaleString("en-US");

/** A contractor's driller as the county knows him: holes he has drilled here, and how they ended. */
function countyRecord(r: { wells: number; oil: number; dry: number } | undefined): string {
  if (!r || r.wells === 0) return "Nothing on record in the county yet";
  const ends = [r.oil && `${r.oil} with oil`, r.dry && `${r.dry} dry or lost`].filter(Boolean).join(", ");
  return `On record in the county: ${r.wells === 1 ? "1 hole" : `${r.wells} holes`}${ends ? `, ${ends}` : ""}`;
}

/**
 * Step 4: hiring a contractor's rig for the company's hole. The company chooses among the idle rigs
 * and how much to set aside; the terms are the contractor's. With none idle, it takes its turn in
 * the line, behind every venture already waiting.
 */
function HireBlock({ runtime, snap, leased, drilling, onHire }: { runtime: GameRuntime; snap: Snapshot; leased: boolean; drilling: boolean; onHire: (plan: HirePlan) => void }) {
  const hire = snap.ops.hire;
  const [pick, setPick] = useState(1);
  if (!hire) return null;
  const contractors = snap.ops.rush.contractors ?? [];
  const records = snap.ops.rush.drillerRecords ?? {};
  if (hire.waiting) {
    const where = SURVEYS.find((s) => s.id === hire.waiting!.surveyId)?.name ?? "";
    return (
      <div class="hire" data-testid="hire">
        <h3>A contractor's rig</h3>
        <p data-testid="hire-waiting">The company is {hire.waiting.place === 1 ? "first" : `number ${hire.waiting.place}`} in line for the next free rig, for the {where} survey, with {dollars(hire.waiting.depositCents / 100)} to set aside. Ventures ahead of it are hired first.</p>
        <div class="acts">
          <button type="button" class="button" data-testid="hire-cancel" onClick={() => runtime.command("hire.cancel", {})}>Leave the line<small>nothing is spent while waiting</small></button>
        </div>
      </div>
    );
  }
  const deposit = hire.offers[0]?.byDeposit[pick]?.depositCents ?? [40_000, 70_000, 100_000][pick]!;
  const ended = !!snap.ops.outcome.ended;
  const short = snap.ops.cash < COSTS.rigUp + deposit / 100;
  const why = ended ? "the company is finished" : drilling ? "one well at a time" : !leased ? "lease the land first" : short ? `${dollars(COSTS.rigUp + deposit / 100)} with the derrick` : null;
  const terms = (o: { form: "footage" | "day"; limitFt: number | null; limitDays: number | null }) =>
    o.form === "footage" ? `By the foot, to ${o.limitFt!.toLocaleString("en-US")} ft: a lost hole costs the company nothing` : `By the day only, for ${o.limitDays} days: every day is the company's, hole made or not`;
  return (
    <div class="hire" data-testid="hire">
      <h3>Or hire a contractor's rig</h3>
      <p class="meta">The company pays its derrick ({dollars(COSTS.rigUp)}) and sets money aside with the contractor; what the hole does not use comes back. The contractor names the terms, and its crew works the tools.</p>
      <div class="hire-deposit" role="radiogroup" aria-label="Money to set aside">
        {[40_000, 70_000, 100_000].map((d, i) => (
          <button key={d} type="button" role="radio" aria-checked={pick === i} data-testid={`deposit-${d / 100}`} onClick={() => setPick(i)}>{dollars(d / 100)}</button>
        ))}
      </div>
      {hire.offers.length === 0 ? (
        <>
          <p data-testid="hire-none">Every rig in the county is at work{(snap.ops.rush.waiting?.length ?? 0) > 0 ? `, and ${snap.ops.rush.waiting!.length === 1 ? "one venture is" : `${snap.ops.rush.waiting!.length} ventures are`} waiting ahead of the company` : ""}.</p>
          <div class="acts">
            <button type="button" class="button" data-testid="hire-wait" disabled={!!why} onClick={() => onHire({ wait: true, depositCents: deposit })}>Wait for the next rig<small>{why ?? "tap the spot; paid when a rig is hired"}</small></button>
          </div>
        </>
      ) : (
        <ul class="hire-offers" data-testid="hire-offers">
          {hire.offers.map((o) => {
            const c = contractors.find((k) => k.id === o.contractorId);
            if (!c) return null;
            const at = o.byDeposit[pick]!;
            const man = c.driller;
            return (
              <li key={o.contractorId}>
                <p><b>{c.name}</b>{man && <> · {man.name}, {man.years} years at the tools. <i>{man.remark}</i></>}</p>
                <p class="meta">{man ? countyRecord(records[man.id]) : ""} · {terms(at)}</p>
                <button type="button" class="button button-drill" data-testid={`hire-${o.contractorId}`} disabled={!!why} onClick={() => onHire({ contractorId: o.contractorId, depositCents: deposit, name: c.name })}>Hire this rig<small>{why ?? "then tap the spot"}</small></button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
const stakeNote = (ops: Snapshot["ops"]) => `${dollars(COSTS.rigUp)} for the derrick, ${afterDerrick(ops)}; then tap the spot`;

function wellWords(w: Well): string {
  if (w.status === "rigging") return "· the derrick is going up";
  if (w.status === "gusher") return `· came in at ${wholeFeet(w.depthFt)} ft`;
  if (w.status === "dry") return `· dry at ${wholeFeet(w.depthFt)} ft`;
  return `· ${wholeFeet(w.depthFt)} ft${w.status === "stuck" ? ", tools stuck" : ""}`;
}

/**
 * What the company sees of a producing well: what it made when new and what it makes now. A fall
 * is observed; why it falls (the well's own drawing, or other wells on the same oil) is not said:
 * the company cannot see its oil, only its barrels.
 */
function flowWords(p: { lastDayBbl: number; firstDayBbl: number; since: number }): string {
  const now = `producing ${p.lastDayBbl} bbl a day`;
  if (!p.firstDayBbl || p.lastDayBbl >= p.firstDayBbl) return now;
  return `${now}, down from ${p.firstDayBbl} when capped (${formatDate(p.since)})`;
}

const CHOKES: { open: number; label: string }[] = [{ open: 1, label: "Open" }, { open: 0.75, label: "¾" }, { open: 0.5, label: "½" }, { open: 0.25, label: "¼" }, { open: 0, label: "Shut in" }];
const money = (cents: number) => "$" + Math.round(cents / 100).toLocaleString("en-US");
const bbl = (n: number) => `${Math.round(n).toLocaleString("en-US")} bbl`;

/**
 * The company's producing wells (M10a): what each could make open, what it makes, why the rest is
 * held back, what a barrel costs to haul, and last month's account with production, sales and
 * money kept apart. A well's setting stands until changed: nothing here asks to be tended.
 */
function Producing({ runtime, snap }: { runtime: GameRuntime; snap: Snapshot }) {
  const h = snap.ops.haul;
  const contract = h?.contract ?? null;
  return (
    <div class="producing" data-testid="producing">
      {contract ? (
        <p class="haul-contract" data-testid="haul-contract">
          A standing teamster contract hauls up to {contract.bblPerWellDay} bbl a day from each well at {contract.centsPerBbl}¢ a barrel, until {formatDate(contract.until)}. After that, the field's teams haul at the going rate.{" "}
          <button type="button" class="link" onClick={() => runtime.command("haul.endContract", {})}>End it now</button>
        </p>
      ) : h ? (
        <p class="haul-field" data-testid="haul-field">
          The field's teams: about {Math.round(h.last.teams)} at work{h.last.share < 1 ? <>, <b>too few</b>: each well gets {Math.round(h.last.share * 100)}% of what it would send</> : ", enough for what the field sends"}{h.last.factor > 1.05 ? `; the rate stands ${Math.round((h.last.factor - 1) * 100)}% above the usual` : ""}.
        </p>
      ) : null}
      {(h?.lines ?? []).filter((l) => l.takenUpAt === null).map((l) => (
        <p class="haul-field" key={l.id} data-testid="line-status">
          <b>{cap1(l.name)}'s line</b>, {l.miles.toFixed(1)} miles to the railroad: {lineOpen(l, snap.time) ? `open; ${l.lastMonthRunsBbl.toLocaleString("en-US")} bbl run last month` : `being laid, open from ${formatDate(l.openAt)}`}. It carries about {LINE.capacityBbl.toLocaleString("en-US")} bbl a day, shared by every well it reaches.
        </p>
      ))}
      {snap.ops.production.producers.map((p) => {
        const setting = h?.choke[p.wellId] ?? 1;
        const line = contract ? null : lineFor(h?.lines, p.x, p.y);
        const byTeams = !!h?.byTeams?.[p.wellId];
        const open = p.lastPotentialBbl;
        // Held back is what it could make against what it made: a line's sediment deduction is not oil held back.
        const held = open !== undefined ? Math.max(0, open - (p.lastMadeBbl ?? p.lastDayBbl)) : 0;
        const m = p.lastMonth;
        return (
          <div class="well-account" key={p.wellId} data-testid="well-account">
            <p>
              <b>{p.name}</b> · {flowWords(p)}
              {open !== undefined && held > 0 && <> · could make {bbl(open)} a day open: {setting === 0 ? "shut in by you" : setting < 1 ? "pinched in by you" : "held back for want of teams, or a rate not worth paying"}</>}
              {line && !byTeams ? <> · runs to {line.name}'s line{lineOpen(line, snap.time) ? "" : ` from ${formatDate(line.openAt)}`}</> : p.lastRateCents !== undefined && <> · hauling {p.lastRateCents}¢ a barrel to the railhead</>}
            </p>
            {line && (
              <div class="chokes" role="radiogroup" aria-label={`How the ${p.name}'s oil goes to market`}>
                <button type="button" role="radio" aria-checked={!byTeams} class="choke" onClick={() => runtime.command("prod.ship", { wellId: p.wellId, by: "line" })}>By the line</button>
                <button type="button" role="radio" aria-checked={byTeams} class="choke" onClick={() => runtime.command("prod.ship", { wellId: p.wellId, by: "teams" })}>By the teams</button>
              </div>
            )}
            <div class="chokes" role="radiogroup" aria-label={`How far the ${p.name} is open`}>
              {CHOKES.map((c) => (
                <button key={c.open} type="button" role="radio" aria-checked={setting === c.open} class="choke" disabled={!!contract} onClick={() => runtime.command("prod.choke", { wellId: p.wellId, open: c.open })}>{c.label}</button>
              ))}
            </div>
            {m && (
              <dl class="month-account" data-testid="month-account">
                <div><dt>{m.month}: made</dt><dd>{bbl(m.soldBbl + (m.sedimentBbl ?? 0))}{m.potentialBbl > m.soldBbl + (m.sedimentBbl ?? 0) ? ` of ${bbl(m.potentialBbl)} it could` : ""}</dd></div>
                {m.chokedBbl > 0 && <div><dt>Held back by you</dt><dd>{bbl(m.chokedBbl)}</dd></div>}
                {m.shortBbl > 0 && <div><dt>Held back by hauling</dt><dd>{bbl(m.shortBbl)}</dd></div>}
                {m.lineBbl ? <div><dt>Run to the line</dt><dd>{bbl(m.lineBbl)}, {bbl(m.sedimentBbl ?? 0)} kept for sediment</dd></div> : null}
                <div><dt>Sold at Beaumont</dt><dd>{bbl(m.soldBbl)} · {money(m.grossCents)}</dd></div>
                {m.lineBbl ? <div><dt>Line charges</dt><dd>− {money(m.lineCents ?? 0)}</dd></div> : null}
                {(!m.lineBbl || m.haulCents > 0) && <div><dt>{m.lineBbl ? "Hauling by the teams" : "Hauling"}</dt><dd>− {money(m.haulCents)}</dd></div>}
                <div><dt>Royalty</dt><dd>− {money(m.royaltyCents)}</dd></div>
                <div class="net"><dt>Received</dt><dd>{money(m.grossCents - m.haulCents - (m.lineCents ?? 0) - m.royaltyCents)}</dd></div>
              </dl>
            )}
            {!m && <p class="empty">{bbl(p.monthBbl)} hauled this month so far; the oil is sold and paid for at the month's end.</p>}
          </div>
        );
      })}
    </div>
  );
}

/**
 * What getting oil to market would cost from here, before the company leases or drills: the road
 * to the railroad, the rate a barrel at today's going rate, and whether the field's teams are short.
 * Public facts only. The rate is the game's calibration, not a period figure (M10-PLAN §7b.2).
 */
function HaulQuote({ snap, surveyId }: { snap: Snapshot; surveyId: string }) {
  const at = riseOf(snap, surveyId);
  const q = haulQuote(at.x, at.y, snap.ops.haul);
  const cents = Math.round(q.cents);
  const price = snap.ops.oilPriceCents;
  const worth = worthHauling(q.cents, price);
  const line = lineFor(snap.ops.haul?.lines, at.x, at.y);
  const lineCents = line ? Math.round(lineAllInCents(line, price)) : 0;
  return (
    <div class="haul-quote" data-testid="haul-quote">
      <p>
        <b>Getting oil to market:</b> from {at.named === "the survey" ? "here" : at.named}, about {q.miles.toFixed(1)} miles by road to the railroad; the teams haul it for about {cents}¢ a barrel at today's rate{q.short ? ", and they are short" : ""}. Crude fetches {price}¢ at the railhead this year{worth ? `, about ${Math.round(price * 7 / 8 - q.cents)}¢ a barrel after the royalty and hauling.` : ": hauling from here would cost more than the oil brings."}
      </p>
      {line ? (
        <p data-testid="line-quote">
          <b>{cap1(line.name)}'s line</b> {lineOpen(line, snap.time) ? "gathers from here" : `will gather from here from ${formatDate(line.openAt)}`}: about {lineCents}¢ a barrel in all ({Math.round(lineCentsPerBblUi(line))}¢ to the cars, 1¢ a month in its tanks, {Math.round(LINE.sediment * 100)}% for sediment){lineCents < cents ? ", less than the teams" : ", no less than the teams from here"}.
        </p>
      ) : (
        <p class="empty" data-testid="line-quote">No purchaser's line reaches here. A purchaser lays one only where a field's shipments would pay for it.</p>
      )}
    </div>
  );
}

const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The field's news: the latest of what Beaumont has heard, newest first. */
function FieldNews({ snap, limit = 5 }: { snap: Snapshot; limit?: number }) {
  const news = snap.knowledge.evidence.filter((e): e is NewsEvidence => e.kind === "news").slice(-limit).reverse();
  if (!news.length) return null;
  const r = snap.ops.rush;
  const counts = { drilling: 0, oil: 0, gas: 0, dry: 0 };
  for (const w of r.wells) counts[w.status]++;
  return (
    <div class="field-news" data-testid="field-news">
      <h3>The field <small>news in Beaumont: hearsay</small></h3>
      <p class="tally">{r.operators.length} other operator{r.operators.length === 1 ? "" : "s"} · {counts.drilling} drilling · {counts.oil} producing oil · {counts.dry} dry{counts.gas ? ` · ${counts.gas} gas` : ""}{r.lastMonthOthersBbl ? ` · ${r.lastMonthOthersBbl.toLocaleString("en-US")} bbl shipped by others last month` : ""}</p>
      <ul>{news.map((n) => <li key={n.id}>{n.text}<small>{formatDate(n.t)}</small></li>)}</ul>
    </div>
  );
}

const memoryWord = (m: number) => (m > 0.85 ? "remembers well" : m > 0.7 ? "fair memory" : "hazy memory");

export function FieldNotes({ runtime, snap, selection, onSelect, onStake, onHire, onOpenRig, onOpenBooks, onOpenCrew, onOpenBook, nextAct = null }: Props) {
  const k = snap.knowledge;
  const task = k.task;
  const act = (type: string, payload: Record<string, string>) => () => runtime.command(type, payload);

  // The hole the rig is on: the company's own, or (step 5) a venture's under contract.
  const well = rigWell(snap.ops);
  const drilling = !!well && well.status !== "gusher" && well.status !== "dry";
  const forClient = well?.client ? snap.ops.contracting.client : null;
  const wellLine = well ? (
    <div class="well-line">
      <p>
        <b>{well.name}</b> {wellWords(well)}{forClient ? <> · <i>drilled for {forClient.principal.name}</i></> : null}
      </p>
      <button type="button" class="button button-primary" data-testid="to-rig" onClick={onOpenRig}>Go to the rig</button>
    </div>
  ) : null;
  const producers = snap.ops.production.producers;
  const busy = (
    <>
      {task ? <p class="task" data-testid="task">{taskLine(task, snap)}</p> : null}
      {wellLine}
      {producers.length > 0 && <Producing runtime={runtime} snap={snap} />}
    </>
  );

  if (selection?.kind === "survey") {
    const s = SURVEYS.find((x) => x.id === selection.id);
    if (!s) return null;
    const wellsHere = snap.print.wells.filter((w) => insidePoly(s.poly, w.x, w.y));
    const leased = !!activeLease(snap.ops.leases, s.id, snap.time);
    const items = k.evidence.filter((e) => ("surveyId" in e && e.surveyId === s.id) || (e.kind === "wellRecord" && wellsHere.some((w) => w.id === e.wellId)));
    // Find the Fun P0: a survey already walked is offered again plainly, not as the next thing to do.
    const walked = k.evidence.some((e) => e.kind === "walked" && e.surveyId === s.id);
    return (
      <section class="notes-body" aria-labelledby="notes-h">
        <h2 id="notes-h">{s.name} Survey</h2>
        <p class="sub">Abstract {s.abstract} · {s.acres} acres · {s.owner}</p>
        {busy}
        <h3>What we know</h3>
        {items.length === 0 ? (
          <p class="empty">Nothing is known of this survey yet. Blank paper means unknown, not empty.</p>
        ) : (
          <ol class="ev" data-testid="evidence">
            {items.map((e, i) => { const l = evidenceLine(e); return (
              <li key={e.id}><span class="num">{ROMAN[i] ?? i + 1}.</span><span class={l.red ? "red" : ""}>{l.text}<small>{l.src}</small>{e.kind === "account" && <HoleAccount account={e} />}</span></li>
            ); })}
          </ol>
        )}
        <GroundReading snap={snap} surveyId={s.id} />
        <RiseCase snap={snap} surveyId={s.id} onSelect={onSelect} />
        {wellsHere.length > 0 && (
          <p class="wells-here">Water well{wellsHere.length > 1 ? "s" : ""} on this survey: {wellsHere.map((w, i) => (
            <button type="button" class="link" key={w.id} onClick={() => onSelect({ kind: "well", id: w.id })}>{w.owner}'s{i < wellsHere.length - 1 ? ", " : ""}</button>
          ))}</p>
        )}
        <div class="acts">
          <button type="button" class={`button ${walked ? "" : "button-primary"}`} data-testid="walk" disabled={!!task || snap.ops.cash * 100 < WALK_DAYS(s.acres) * FIELD_COSTS.walkDayCents} onClick={act("fieldwork.walk", { surveyId: s.id })}>{walked ? "Walk it again" : "Walk the ground"}<small>{days(WALK_DAYS(s.acres))} · {cost(WALK_DAYS(s.acres) * FIELD_COSTS.walkDayCents)}</small></button>
          <button type="button" class="button" data-testid="gossip" disabled={!!task || snap.ops.cash * 100 < FIELD_COSTS.gossipCents} onClick={act("fieldwork.consult", { surveyId: s.id, who: "gossip" })}>Ask in Beaumont<small>{days(CONSULT_DAYS.gossip)} · {cost(FIELD_COSTS.gossipCents)}</small></button>
          <button type="button" class="button" data-testid="geologist" disabled={!!task || snap.ops.cash * 100 < FIELD_COSTS.geologistCents} onClick={act("fieldwork.consult", { surveyId: s.id, who: "geologist" })}>Send for a geologist<small>{days(CONSULT_DAYS.geologist)} · {cost(FIELD_COSTS.geologistCents)}, fee and fare</small></button>
        </div>
        <LeaseBlock runtime={runtime} snap={snap} surveyId={s.id} />
        <HaulQuote snap={snap} surveyId={s.id} />
        <div class="acts">
          <button type="button" class="button button-drill" data-testid="stake" disabled={drilling || !leased || !snap.ops.bank.rigOwned || !!snap.ops.contract || !!snap.ops.outcome.ended || snap.ops.cash < COSTS.rigUp} onClick={onStake}>
            Stake a well here<small>{snap.ops.outcome.ended ? "the company is finished" : !snap.ops.bank.rigOwned ? "the company has no rig" : snap.ops.contract ? "the rig is out on contract" : drilling ? "one rig at a time" : !leased ? "lease the land first" : stakeNote(snap.ops)}</small>
          </button>
        </div>
        <HireBlock runtime={runtime} snap={snap} leased={leased} drilling={drilling} onHire={onHire} />
      </section>
    );
  }

  if (selection?.kind === "rival") {
    const w = snap.ops.rush.wells.find((x) => x.id === selection.id);
    if (!w) return null;
    const rec = k.evidence.find((e) => e.kind === "wellRecord" && e.wellId === w.id);
    const heard = k.evidence.filter((e): e is NewsEvidence => e.kind === "news" && e.wellId === w.id);
    const survey = SURVEYS.find((x) => x.id === w.surveyId);
    return (
      <section class="notes-body" aria-labelledby="notes-h">
        <h2 id="notes-h">{cap1(w.name)}</h2>
        <p class="sub">{w.status === "drilling" ? "Drilling" : w.status === "oil" ? "Producing oil" : w.status === "gas" ? "Blew in gas" : "A dry hole"} · the {survey?.name ?? ""} survey · another operator's well</p>
        {busy}
        <h3>What Beaumont says</h3>
        <ol class="ev" data-testid="evidence">
          {heard.map((e, i) => <li key={e.id}><span class="num">{ROMAN[i] ?? i + 1}.</span><span>{e.text}<small>News in Beaumont, {formatDate(e.t)} · hearsay</small></span></li>)}
        </ol>
        {rec && rec.kind === "wellRecord" ? (
          <>
            <h3>As their driller tells it</h3>
            <table class="log" data-testid="log">
              <thead><tr><th scope="col">From</th><th scope="col">To</th><th scope="col">His words</th></tr></thead>
              <tbody>{rec.intervals.map((iv, i) => (
                <tr key={i} class={iv.show ? "red" : ""}><td>{iv.topFt}</td><td>{iv.baseFt}</td><td>{iv.call}</td></tr>
              ))}</tbody>
            </table>
            <p class="empty">Another man's log, as he remembers it: hearsay. Below {rec.depthFt} ft nothing is known.</p>
          </>
        ) : w.status === "drilling" ? (
          <p class="empty">Nothing is known of what it has gone through until it is done.</p>
        ) : (
          <div class="acts"><button type="button" class="button button-primary" data-testid="ask-rival" disabled={!!task || snap.ops.cash * 100 < FIELD_COSTS.inquireCents} onClick={act("fieldwork.inquire", { wellId: w.id })}>Ask their driller what it went through<small>{days(INQUIRE_DAYS)} · {cost(FIELD_COSTS.inquireCents)}</small></button></div>
        )}
      </section>
    );
  }

  if (selection?.kind === "well") {
    const w = snap.print.wells.find((x) => x.id === selection.id);
    if (!w) return null;
    const rec = k.evidence.find((e) => e.kind === "wellRecord" && e.wellId === w.id);
    return (
      <section class="notes-body" aria-labelledby="notes-h">
        <h2 id="notes-h">{w.owner}'s water well</h2>
        <p class="sub">A settler's well, dug for stock water</p>
        {busy}
        {rec && rec.kind === "wellRecord" ? (
          <>
            <h3>As {w.owner} tells it</h3>
            <table class="log" data-testid="log">
              <thead><tr><th scope="col">From</th><th scope="col">To</th><th scope="col">His words</th></tr></thead>
              <tbody>{rec.intervals.map((iv, i) => (
                <tr key={i} class={iv.show ? "red" : ""}><td>{iv.topFt}</td><td>{iv.baseFt}</td><td>{iv.call}</td></tr>
              ))}</tbody>
            </table>
            <p class="empty">Feet below the surface, as he remembers them ({memoryWord(rec.memory)}). Below {rec.depthFt} ft nothing is known.</p>
          </>
        ) : (
          <>
            <p class="empty">Nobody has asked {w.owner} what his well went through. Its record is unknown.</p>
            <div class="acts"><button type="button" class="button button-primary" disabled={!!task || snap.ops.cash * 100 < FIELD_COSTS.inquireCents} onClick={act("fieldwork.inquire", { wellId: w.id })}>Ask {w.owner} about his well<small>{days(INQUIRE_DAYS)} · {cost(FIELD_COSTS.inquireCents)}</small></button></div>
          </>
        )}
      </section>
    );
  }

  if (selection?.kind === "section" || selection?.kind === "prospect") {
    const sec = selection.kind === "section" ? k.interp.sections.find((s) => s.id === selection.id) : undefined;
    const pro = selection.kind === "prospect" ? k.interp.prospects.find((p) => p.id === selection.id) : undefined;
    if (!sec && !pro) return null;
    return (
      <section class="notes-body" aria-labelledby="notes-h">
        <h2 id="notes-h">{sec ? `Section ${sec.letter}—${sec.letter}′` : `Prospect ${pro!.numeral}`}</h2>
        <p class="sub">{sec ? "A line of section, pencilled by you" : "Your own conjecture: where you believe the structure lies"}</p>
        {busy}
        <p class="empty">{sec ? "Fig. 2 shows the ground along this line, built only from records the company holds. Correlations between wells are dashed because they are inferred." : "Drawn dotted because it is a guess. It changes nothing in the ground; it is a note to yourself."}</p>
        <div class="acts"><button type="button" class="button" onClick={() => { runtime.command(sec ? "interp.section.remove" : "interp.prospect.remove", { id: (sec ?? pro)!.id }); onSelect(null); }}>Rub it out</button></div>
      </section>
    );
  }

  const signs = k.evidence.filter((e) => e.kind === "surfaceSign").length;
  const records = k.evidence.filter((e) => e.kind === "wellRecord").length;
  return (
    <section class="notes-body" aria-labelledby="notes-h">
      <h2 id="notes-h">Field notes</h2>
      <p class="sub">Spring 1890. Somewhere under this prairie, perhaps, is oil.</p>
      <div class="goal" data-testid="goal">
        <p class="goal-head" data-testid="goal-head">{snap.ops.outcome.ended ? "The company is finished." : snap.ops.outcome.firstOilAt !== null ? "You brought in a producing well." : "Bring in a well before the money runs out."}</p>
        {snap.ops.outcome.firstOilAt !== null && !snap.ops.outcome.ended && <p>The {snap.ops.outcome.firstOilWell} has sold oil since {formatDate(snap.ops.outcome.firstOilAt)}. What the company becomes now is up to you.</p>}
        <p>You have <b>{dollars(snap.ops.cash)}</b>{snap.ops.debt > 0 ? <> and owe the bank <b>{dollars(Math.ceil(snap.ops.debt))}</b></> : null}, {snap.ops.bank.rigOwned ? (snap.ops.contract ? "a rig out on contract" : "one rig") : "no rig"} and a driller. Every day of drilling costs ${snap.ops.dayRate % 1 ? snap.ops.dayRate.toFixed(2) : snap.ops.dayRate}, and raising a derrick costs {dollars(COSTS.rigUp)}.</p>
        <ReckoningLine snap={snap} />
        <p class="goal-next" data-testid="next"><b>Next:</b> {nextStep({ ops: snap.ops, paths: snap.paths, knowledge: snap.knowledge, formatDate: (t) => formatDate(t), surveyName: (id) => SURVEYS.find((x) => x.id === id)?.name ?? "" })}</p>
        {nextAct && (
          <div class="acts">
            <button type="button" class="button button-primary" data-testid="next-act" disabled={nextAct.disabled} onClick={nextAct.run}>{nextAct.label}{nextAct.sub && <small>{nextAct.sub}</small>}</button>
          </div>
        )}
        <div class="acts">
          <button type="button" class="button button-quiet" data-testid="open-books" onClick={onOpenBooks}>The books and the bank</button>
          <button type="button" class="button button-quiet" data-testid="open-crew" onClick={onOpenCrew}>The driller and the crew</button>
          {onOpenBook && <button type="button" class="button button-quiet" data-testid="open-book" onClick={onOpenBook}>The field book</button>}
        </div>
      </div>
      {busy}
      <ContractingBlock runtime={runtime} snap={snap} />
      <FieldNews snap={snap} />
      <LogsBlock runtime={runtime} snap={snap} />
      <p class="empty">Print is the county survey anyone can buy. Red is the company's own hand. Blank paper means unknown, not empty.</p>
      <p class="tally">{signs} sign{signs === 1 ? "" : "s"} seen · {records} well record{records === 1 ? "" : "s"} · {k.interp.sections.length} section{k.interp.sections.length === 1 ? "" : "s"} · {k.interp.prospects.length} prospect{k.interp.prospects.length === 1 ? "" : "s"}</p>
    </section>
  );
}
