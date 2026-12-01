/**
 * Find the Fun step 3: the field book. Everything the company has found out, in the order it came, each with a
 * small sketch in the plate's ink: what the party saw on the ground, what the geologist read, what a settler told,
 * what the company's own holes proved. It is a way of looking at the evidence the company already holds
 * (`sim/knowledge`), never at the ground's truth, and every entry says how it is known: seen, told or an opinion.
 */
import { useEffect, useRef } from "preact/hooks";
import { formatDate, type GameRuntime, type Snapshot } from "../app/runtime";
import { SURVEYS } from "../content/geography/surveys";
import type { Evidence } from "../sim";
import type { Selection } from "../render/plate/map";

export type SketchKind = "mound" | "gasSeep" | "sourSpring" | "paraffinDirt" | "reading" | "talk" | "wellRecord" | "account" | "beds";

export interface Find {
  id: string;
  t: number;
  sketch: SketchKind;
  title: string;
  text: string;
  /** How it is known: seen, told, an opinion. */
  how: string;
  surveyId?: string | undefined;
  /** A find that bears on where oil may be: drawn in carmine, and announced when it comes. */
  telling: boolean;
}

const SIGN = {
  mound: { title: "A low rise", text: (ft?: number) => `Some ${ft ?? "?"} ft above the prairie.` },
  gasSeep: { title: "Gas bubbling", text: () => "Gas comes up through standing water; it burns." },
  sourSpring: { title: "A sour spring", text: () => "The water smells of sulphur, and the cattle will not drink it." },
  paraffinDirt: { title: "Waxy dirt", text: () => "Dark, waxy dirt that burns." },
} as const;

const surveyName = (id?: string) => SURVEYS.find((s) => s.id === id)?.name;

/** One piece of evidence as a field-book entry, or null for what is not a find (a walk with nothing seen, a bailer sample, news). */
export function findOf(e: Evidence): Find | null {
  switch (e.kind) {
    case "surfaceSign":
      return { id: e.id, t: e.t, sketch: e.sign, title: SIGN[e.sign].title, text: SIGN[e.sign].text(e.reliefFt), how: `seen by the party · ${e.strength}`, surveyId: e.surveyId ?? undefined, telling: e.sign !== "mound" };
    case "reading": {
      const title = e.verdict === "range" && e.rockFt ? `Rock at ${e.rockFt[0].toLocaleString("en-US")}–${(e.rockFt[1] ?? e.rockFt[0]).toLocaleString("en-US")} ft, he reckons` : e.verdict === "deep" ? "Deep, if there is rock at all" : e.verdict === "dry" ? "He will not look for oil here" : "Nothing to judge by";
      return { id: e.id, t: e.t, sketch: "reading", title, text: e.text, how: "the geologist's opinion", surveyId: e.surveyId, telling: e.verdict === "range" };
    }
    case "opinion":
      if (e.from === "geologist") return null; // his reading carries it
      return { id: e.id, t: e.t, sketch: "talk", title: "Talk in Beaumont", text: e.text, how: `hearsay · ${e.stance}`, surveyId: e.surveyId, telling: false };
    case "wellRecord":
      return { id: e.id, t: e.t, sketch: "wellRecord", title: `${e.owner}'s well, ${e.depthFt.toLocaleString("en-US")} ft`, text: `${e.intervals.length} beds described${e.intervals.some((i) => i.show) ? ", with a show" : ""}.`, how: "as he tells it", telling: e.intervals.some((i) => i.show) };
    case "account":
      return { id: e.id, t: e.t, sketch: "account", title: `The ${e.name}`, text: `Ended at ${e.deepestFt.toLocaleString("en-US")} ft${e.rock ? `: rock at about ${e.rock.topFt.toLocaleString("en-US")} ft${e.rockDry ? ", dry to the salt" : ""}` : ": no rock met"}.`, how: "our own hole", surveyId: e.surveyId, telling: !!e.rock };
    case "beds":
      return { id: e.id, t: e.t, sketch: "beds", title: "The lie of the beds", text: e.text, how: `the geologist's opinion, from ${e.logs} logs`, telling: e.highs.length > 0 };
    default:
      return null;
  }
}

export const findsOf = (evidence: readonly Evidence[]): Find[] => evidence.map(findOf).filter((f): f is Find => !!f);

/** A small ink sketch for a kind of find: line work in the plate's ink, the telling part in carmine. */
export function Sketch({ kind }: { kind: SketchKind }) {
  const ink = { fill: "none", stroke: "var(--ink)", "stroke-width": 1.3, "stroke-linecap": "round", "stroke-linejoin": "round" } as const;
  const red = { ...ink, stroke: "var(--accent)" } as const;
  const art: Record<SketchKind, preact.JSX.Element> = {
    mound: <g><path {...ink} d="M3 34 C12 34 15 18 22 18 C29 18 32 34 41 34" />{[11, 15, 19, 23, 27, 31].map((x) => <path key={x} {...ink} stroke-width={0.9} d={`M${x} ${x < 22 ? 30 - (x - 11) * 0.9 : 30 - (33 - x) * 0.9} l${x < 22 ? -2 : 2} 3`} />)}</g>,
    gasSeep: <g><ellipse {...ink} cx={22} cy={33} rx={16} ry={5} /><path {...ink} stroke-width={0.8} d="M10 33 h6 M26 34 h7" />{([[16, 25, 2.2], [24, 19, 2.8], [19, 12, 1.8], [27, 9, 1.4]] as const).map(([x, y, r]) => <circle key={`${x}`} {...red} cx={x} cy={y} r={r} />)}</g>,
    sourSpring: <g><path {...ink} d="M6 36 C14 30 18 30 22 26 C26 22 28 22 38 22" /><path {...ink} d="M8 38 C16 33 20 33 24 29 C28 25 31 26 40 26" /><path {...red} d="M30 10 C30 10 26 15 26 17.5 A4 4 0 0 0 34 17.5 C34 15 30 10 30 10 Z" />{[8, 12, 16].map((x) => <path key={x} {...ink} stroke-width={0.9} d={`M${x} 22 l-1 -5 M${x} 22 l2 -4`} />)}</g>,
    paraffinDirt: <g><path {...ink} d="M4 36 H40" />{([[10, 30, 6], [21, 28, 8], [32, 31, 5]] as const).map(([x, y, r]) => <path key={`${x}`} {...red} fill="var(--accent)" fill-opacity={0.18} d={`M${x - r} ${y + 5} Q${x - r} ${y - r + 3} ${x} ${y - r + 2} Q${x + r} ${y - r + 4} ${x + r} ${y + 5} Z`} />)}<path {...ink} stroke-width={0.8} d="M18 25 q2 -1 4 0 M30 28 q1.5 -1 3 0" /></g>,
    reading: <g><path {...ink} d="M7 12 H37 V34 H7 Z" /><path {...ink} d="M7 12 L22 25 L37 12" /><circle {...red} fill="var(--accent)" fill-opacity={0.25} cx={22} cy={27} r={3.4} /></g>,
    talk: <g><path {...ink} d="M6 10 H30 V24 H16 L10 30 V24 H6 Z" /><path {...ink} d="M34 16 H40 V28 H36 V33 L31 28 H22" /><path {...ink} stroke-width={0.8} d="M10 15 H26 M10 19 H22" /></g>,
    wellRecord: <g><path {...ink} d="M10 36 V20 M34 36 V20 M7 20 H37" /><path {...ink} d="M14 36 H30 V30 H14 Z" /><path {...ink} d="M22 20 V30" /><circle {...ink} cx={22} cy={14} r={4} /><path {...red} d="M22 30 V40" stroke-dasharray="2 2" /></g>,
    account: <g><path {...ink} d="M16 34 L20 8 H24 L28 34 M17 28 H27 M18 20 H26 M19 14 H25" /><path {...ink} d="M8 34 H36" /><path {...red} d="M22 34 V42" /><path {...red} d="M18 40 L26 40" /></g>,
    beds: <g>{[14, 21, 28].map((y, i) => <path key={y} {...(i === 1 ? red : ink)} d={`M4 ${y + 4} C14 ${y - 4} 30 ${y - 4} 40 ${y + 4}`} />)}<path {...ink} stroke-width={0.8} d="M12 36 V40 M22 34 V40 M32 36 V40" /></g>,
  };
  return <svg class="sketch" viewBox="0 0 44 44" width={44} height={44} aria-hidden="true">{art[kind]}</svg>;
}

/** The latest telling find, announced on the map's card until the player puts it aside. */
export function FoundSlip({ find, onLook, onBook, onClose }: { find: Find; onLook: (() => void) | null; onBook: () => void; onClose: () => void }) {
  const where = surveyName(find.surveyId);
  return (
    <div class="found" role="status" data-testid="found">
      <Sketch kind={find.sketch} />
      <div class="found-text">
        <p class="found-title">{find.title}{where ? <span class="found-where"> · the {where}</span> : null}</p>
        <p class="found-how">{find.how}, {formatDate(find.t)}
          {onLook && <> · <button type="button" class="link" onClick={onLook}>Look</button></>}
          {" · "}<button type="button" class="link" data-testid="found-book" onClick={onBook}>Field book</button>
        </p>
      </div>
      <button type="button" class="found-x" aria-label="Put it aside" onClick={onClose}>×</button>
    </div>
  );
}

/** The field book: every find so far, newest first, each leading to its survey. */
export function FieldBook({ runtime, snap, open, onClose, onSelect }: { runtime: GameRuntime; snap: Snapshot; open: boolean; onClose: () => void; onSelect: (s: Selection) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { runtime.setSpeed("paused"); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open, runtime]);
  const finds = findsOf(snap.knowledge.evidence).reverse();
  const telling = finds.filter((f) => f.telling).length;
  return (
    <dialog ref={ref} class="sheet book" aria-labelledby="book-title" data-testid="field-book" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {open && (
        <div class="sheet-body">
          <header class="sheet-head">
            <h2 id="book-title">The Field Book</h2>
            <button type="button" class="button button-quiet" onClick={onClose}>Close</button>
          </header>
          <p class="meta">{finds.length === 0 ? "Nothing found yet. Send the party out: what they see, and what others tell, is written here." : `${finds.length} ${finds.length === 1 ? "entry" : "entries"}; ${telling} that bear on where oil may lie, in red. Seen, told or an opinion: each says which.`}</p>
          <ol class="book-list">
            {finds.map((f) => {
              const where = surveyName(f.surveyId);
              return (
                <li key={f.id} class={f.telling ? "is-telling" : ""}>
                  <Sketch kind={f.sketch} />
                  <div>
                    <p class="book-title">{f.title}</p>
                    <p class="book-text">{f.text}</p>
                    <p class="meta">{where ? <><button type="button" class="link" onClick={() => { onSelect({ kind: "survey", id: f.surveyId! }); onClose(); }}>the {where}</button> · </> : null}{f.how}, {formatDate(f.t)}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </dialog>
  );
}
