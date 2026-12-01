/**
 * Find the Fun step 2: how the driller runs the hole, as three postures over the company's existing standing
 * orders (`crew.orders`: ask first, or act on his judgement within a monthly budget). No new rules: the
 * postures only choose the authority and the budget, and the driller's own temperament still decides how
 * he works (his fishing limits, his patience with open sand). He never spends below what the company needs to
 * start again, and he never plugs a hole without asking, whatever the posture.
 */
import type { GameRuntime, Snapshot } from "../app/runtime";

export type Posture = "careful" | "balanced" | "bold";

/** The monthly budget each trusting posture gives him, in cents. Balanced covers a hole's routine pipe and a fishing job. */
export const POSTURE_BUDGET = { balanced: 60_000, bold: 100_000 } as const;

export const POSTURES: readonly { id: Posture; name: string; asks: string }[] = [
  { id: "careful", name: "Careful", asks: "He asks before he spends anything: every string of pipe, every fishing job." },
  { id: "balanced", name: "Balanced", asks: `He handles pipe and fishing, up to $${POSTURE_BUDGET.balanced / 100} a month, and brings you the big decisions.` },
  { id: "bold", name: "Bold", asks: `He spends what the hole needs, up to $${(POSTURE_BUDGET.bold / 100).toLocaleString("en-US")} a month, and asks only whether to go on.` },
];

type Orders = Snapshot["ops"]["crew"]["orders"];

/** The posture the company's orders amount to (a budget set by hand reads as the nearer posture). */
export function postureOf(o: Pick<Orders, "authority" | "budgetCents">): Posture {
  if (o.authority === "ask") return "careful";
  return o.budgetCents > POSTURE_BUDGET.balanced ? "bold" : "balanced";
}

export function setPosture(runtime: GameRuntime, p: Posture): string | null {
  return p === "careful" ? runtime.command("crew.orders", { authority: "ask" }) : runtime.command("crew.orders", { authority: "judgement", budgetCents: POSTURE_BUDGET[p] });
}

/**
 * A company that has never drilled and never changed its orders starts its first hole Balanced: supervised,
 * not operated. Issued as an ordinary command at the stake, so the world stays a pure function of commands.
 */
export function pristineOrders(snap: Snapshot): boolean {
  const o = snap.ops.crew.orders;
  return snap.ops.past.length === 0 && !snap.ops.well && o.authority === "ask" && o.budgetCents === 15_000 && o.spentCents === 0;
}

export function OrdersChoice({ runtime, snap, compact = false }: { runtime: GameRuntime; snap: Snapshot; compact?: boolean }) {
  const o = snap.ops.crew.orders;
  const now = postureOf(o);
  const man = snap.ops.crew.driller.name.split(" ")[0];
  const at = POSTURES.find((p) => p.id === now)!;
  return (
    <div class={`orders${compact ? " orders-compact" : ""}`} data-testid="orders-choice">
      <div class="orders-row" role="radiogroup" aria-label={`How ${man} runs the hole`}>
        {POSTURES.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={now === p.id} class={`orders-btn${now === p.id ? " is-on" : ""}`} data-testid={`posture-${p.id}`} onClick={() => setPosture(runtime, p.id)}>
            {p.name}
          </button>
        ))}
      </div>
      <p class="meta orders-says">{at.asks.replace(/^He /, `${man} `)}{now !== "careful" && o.spentCents > 0 ? ` $${Math.round(o.spentCents / 100)} spent this month.` : ""}</p>
    </div>
  );
}
