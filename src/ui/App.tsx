import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { formatClock, formatDate, type GameRuntime, type Snapshot, type Speed } from "../app/runtime";
import type { Selection } from "../render/plate/map";
import { wholeFeet } from "../sim";
import { Books } from "./Books";
import { CampaignOver, FirstOil } from "./Outcome";
import { AdviceSheet, CrewSheet } from "./Crew";
import { CampaignMenu } from "./CampaignMenu";
import { FieldNotes } from "./FieldNotes";
import { MapFigure, type HirePlan, type Tool } from "./MapFigure";
import { rigWell } from "./rigWell";
import { OfferSheet } from "./Contracting";
import { RigView } from "./RigView";
import { SectionFigure } from "./SectionFigure";
import { nextStep } from "./advice";
import { SURVEYS } from "../content/geography/surveys";

function useSnapshot(runtime: GameRuntime): Snapshot {
  const [snap, setSnap] = useState(runtime.snapshot());
  useEffect(() => {
    const unsubscribe = runtime.subscribe(() => setSnap(runtime.snapshot()));
    // Effects run after paint: catch up on anything that changed before we subscribed.
    setSnap(runtime.snapshot());
    return unsubscribe;
  }, [runtime]);
  return snap;
}

const SPEEDS: { speed: Speed; label: string; title: string; key: string }[] = [
  { speed: "paused", label: "Pause", title: "Pause (Space)", key: " " },
  { speed: "1x", label: "1×", title: "Normal speed: an hour a second (1)", key: "1" },
  { speed: "4x", label: "4×", title: "Fast: four hours a second (2)", key: "2" },
  { speed: "16x", label: "16×", title: "Faster: sixteen hours a second (3)", key: "3" },
  { speed: "skip", label: "Carry on", title: "Run until something needs you; with nothing going, to the start of next month (4)", key: "4" },
];

/**
 * What the rig is doing and what time costs, always in view while a well is going: who is on
 * the line, the depth, and how many days of rig time the cash will pay for.
 */
function RigLine({ runtime, snap, onOpenRig }: { runtime: GameRuntime; snap: Snapshot; onOpenRig: () => void }) {
  const w = rigWell(snap.ops);
  const c = snap.ops.contract;
  if (c) return <p class="rigline" data-testid="rigline">The rig is out on contract until {formatDate(c.until)}.</p>;
  if (!w || w.status === "gusher" || w.status === "dry") return null;
  const idle = (w.status === "drilling" && !w.auto && !w.busy && w.idleTicks >= 12) || (w.status === "stuck" && w.idleTicks >= 12);
  const who = w.status === "rigging" ? (w.auto ? "derrick going up, driller ready" : "derrick going up")
    : w.status === "stuck" ? "tools stuck"
    : w.auto ? "driller at work"
    : idle ? "nobody on the line" : "you have the line";
  const days = Math.max(0, Math.floor(snap.ops.cash / snap.ops.dayRate));
  const handOver = (w.status === "drilling" || w.status === "rigging") && !w.auto;
  return (
    <p class={`rigline ${idle ? "rigline-idle" : ""}`} data-testid="rigline">
      <span class="rigline-text"><b class="rigline-name">{w.name} · </b>{wholeFeet(w.depthFt)} ft · {who} · <span data-testid="days-left">{days} {days === 1 ? "day" : "days"} of money</span></span>
      {handOver ? (
        <button type="button" class="rigline-act" data-testid="rigline-driller" onClick={() => runtime.command("rig.auto", { on: true })}>Let the driller</button>
      ) : w.status === "stuck" ? (
        <button type="button" class="rigline-act" onClick={onOpenRig}>Go to the rig</button>
      ) : null}
    </p>
  );
}

/** The weekday gives way first when the clock bar is narrow. */
function dateParts(t: number) {
  const long = formatDate(t, "long");
  const i = long.indexOf(", ");
  return i < 0 ? long : <><span class="weekday">{long.slice(0, i + 2)}</span>{long.slice(i + 2)}</>;
}
const rate = (d: number) => (d % 1 ? d.toFixed(2) : String(d));
const usd = (n: number) => "$" + Math.floor(n).toLocaleString("en-US");
const cashWords = (snap: Snapshot) => `${usd(snap.ops.cash)} in hand${snap.ops.debt > 0 ? `, ${usd(Math.ceil(snap.ops.debt))} owed to the bank` : ""}`;

const firstSentence = (t: string) => { const i = t.search(/[.:]\s/); return i > 0 && i < t.length - 2 ? t.slice(0, i + 1) : t; };

/** What a selection is called, for the line on the map. */
function selectionName(snap: Snapshot, s: Selection): string | null {
  if (!s) return null;
  if (s.kind === "survey") { const v = SURVEYS.find((x) => x.id === s.id); return v ? `${v.name} Survey` : null; }
  if (s.kind === "rival") return snap.ops.rush.wells.find((w) => w.id === s.id)?.name ?? null;
  if (s.kind === "well") { const w = snap.print.wells.find((x) => x.id === s.id); return w ? `${w.owner}'s water well` : null; }
  return s.kind === "section" ? "The line of section" : "The prospect";
}

/**
 * The fixed clock's height, kept in `--clock-h` so the page can always scroll its last line clear of
 * it: the clock grows when the status wraps or the rig line shows, and a fixed allowance let it
 * cover the bottom of the notes on a phone.
 */
function useClockHeight() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--clock-h", `${Math.ceil(el.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => { ro.disconnect(); root.style.removeProperty("--clock-h"); };
  }, []);
  return ref;
}

export function App({ runtime }: { runtime: GameRuntime }) {
  const snap = useSnapshot(runtime);
  const clockRef = useClockHeight();
  const [menuOpen, setMenuOpen] = useState(false);
  const [booksOpen, setBooksOpen] = useState(false);
  const [crewOpen, setCrewOpen] = useState(false);
  const openBooks = useCallback(() => setBooksOpen(true), []);
  const [selection, setSelection] = useState<Selection>(null);
  const onSelect = useCallback((s: Selection) => setSelection(s), []);
  const [tool, setToolState] = useState<Tool>("select");
  const [hirePlan, setHirePlan] = useState<HirePlan>(null);
  // Any other tool, or the stake made, ends a plan to hire.
  const setTool = useCallback((t: Tool) => { setToolState(t); if (t !== "stake") setHirePlan(null); }, []);
  const [rigOpen, setRigOpen] = useState(false);
  const openRig = useCallback(() => setRigOpen(true), []);
  // Leaving the rig never leaves it standing: whoever was on the line, the driller takes over.
  const closeRig = useCallback(() => {
    const w = rigWell(runtime.snapshot().ops);
    if (w && !w.hired && (w.status === "drilling" || w.status === "rigging") && !w.auto) {
      if (!runtime.command("rig.auto", { on: true })) runtime.notify(`The driller has the tools while you are away. Rig time runs at $${rate(runtime.snapshot().ops.dayRate)} a day.`);
    }
    setRigOpen(false);
  }, [runtime]);

  // Forget a selection that no longer exists (rubbed out, or a different world loaded).
  useEffect(() => {
    if (selection?.kind === "section" && !snap.knowledge.interp.sections.some((s) => s.id === selection.id)) setSelection(null);
    if (selection?.kind === "prospect" && !snap.knowledge.interp.prospects.some((p) => p.id === selection.id)) setSelection(null);
  }, [snap.rev, selection]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (menuOpen || booksOpen || crewOpen || rigOpen || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement) {
        if (e.key === " ") return;
      }
      if (e.key === " ") {
        e.preventDefault();
        runtime.togglePause();
        return;
      }
      if (e.key === "Escape") setSelection(null);
      const match = SPEEDS.find((s) => s.key === e.key);
      if (match) runtime.setSpeed(match.speed);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [runtime, menuOpen, booksOpen, crewOpen, rigOpen]);

  const sections = snap.knowledge.interp.sections;
  const line = selection?.kind === "section" ? sections.find((s) => s.id === selection.id) : sections[sections.length - 1];

  const showRig = rigOpen && !!rigWell(snap.ops);

  // On a phone the notes are below the map: the map carries the next step, or names the selection
  // and leads down to it. (Hidden by CSS where the notes stand beside the map.)
  const toNotes = useCallback(() => document.querySelector(".notes")?.scrollIntoView({ behavior: "smooth", block: "start" }), []);
  const named = selectionName(snap, selection);
  const cue = named
    ? { text: named, action: { label: "Its notes ↓", onClick: toNotes } }
    : snap.ops.outcome.endedAt !== null ? null
    : { text: `Next: ${firstSentence(nextStep({ ops: snap.ops, paths: snap.paths, knowledge: snap.knowledge, formatDate: (t) => formatDate(t), surveyName: (id) => SURVEYS.find((x) => x.id === id)?.name ?? "" }))}`, action: { label: "More ↓", onClick: toNotes } };
  // Staking is done on the map: bring it back into view if the notes had been scrolled to.
  const stake = useCallback((plan: HirePlan = null) => {
    setToolState("stake");
    setHirePlan(plan);
    const map = document.querySelector(".fig-map");
    if (map && map.getBoundingClientRect().top < 0) map.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);
  return (
    <>
    {/* While the rig is open, the plate behind it is inert: not focusable, not announced. */}
    <div class="plate" inert={showRig} aria-hidden={showRig ? "true" : undefined}>
      <header class="plate-head">
        <p class="plate-no">PLATE I</p>
        <h1>Jefferson County, Texas</h1>
        <p class="plate-sub">The prairie south of Beaumont, {formatDate(snap.time, "long").replace(/^\w+, /, "")}</p>
      </header>

      <div class="figs">
        <MapFigure runtime={runtime} snap={snap} selection={selection} onSelect={onSelect} tool={tool} setTool={setTool} onOpenRig={openRig} hirePlan={hirePlan} cue={cue} />
        <SectionFigure runtime={runtime} snap={snap} line={line} />
      </div>

      <aside class="notes" aria-label="Field notes">
        <FieldNotes runtime={runtime} snap={snap} selection={selection} onSelect={onSelect} onStake={() => stake()} onHire={stake} onOpenRig={openRig} onOpenBooks={openBooks} onOpenCrew={() => setCrewOpen(true)} />
      </aside>

      <footer class="clock" ref={clockRef}>
        <div class="clock-row">
          <div class="when">
            <span data-testid="date">{dateParts(snap.time)}</span>
            <span class="clock-time" data-testid="clock">{formatClock(snap.time)}</span>
          </div>
          <button type="button" class="clock-menu clock-books" data-testid="books" aria-label={`The company's books: ${cashWords(snap)}`} onClick={openBooks}>
            <span class="purse" data-testid="cash">{usd(snap.ops.cash)}</span>
            {snap.ops.debt > 0 && <span class="owe" data-testid="debt">owes {usd(Math.ceil(snap.ops.debt))}</span>}
          </button>
          <button type="button" class="clock-menu" onClick={() => setMenuOpen(true)}>Campaign</button>
        </div>
        <RigLine runtime={runtime} snap={snap} onOpenRig={openRig} />
        <div class="speeds" role="radiogroup" aria-label="Game speed">
          {SPEEDS.map((s) => (
            <button key={s.speed} type="button" role="radio" aria-checked={snap.speed === s.speed} title={s.title} class="speed" data-speed={s.speed} onClick={() => runtime.setSpeed(s.speed)}>
              {s.label}
            </button>
          ))}
        </div>
        <p class="status" role="status" data-testid="status">{snap.status}</p>
      </footer>

      <CampaignMenu runtime={runtime} snap={snap} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <Books runtime={runtime} snap={snap} open={booksOpen} onClose={() => setBooksOpen(false)} />
      <CrewSheet runtime={runtime} snap={snap} open={crewOpen} onClose={() => setCrewOpen(false)} />
    </div>
    {showRig && <RigView runtime={runtime} snap={snap} onClose={closeRig} />}
    <AdviceSheet runtime={runtime} snap={snap} hidden={showRig || booksOpen || crewOpen || menuOpen} onOpenRig={openRig} />
    <OfferSheet runtime={runtime} snap={snap} hidden={booksOpen || crewOpen || menuOpen} onOpenRig={openRig} />
    <FirstOil runtime={runtime} snap={snap} />
    <CampaignOver runtime={runtime} snap={snap} />
    </>
  );
}
