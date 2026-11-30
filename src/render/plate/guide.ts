/**
 * The guide on the plate: where the company's next step lies. A target in view is ringed (or a
 * survey outlined) in the company's carmine hand, dotted as conjecture is on this plate, the dots
 * walking slowly so the eye finds it. A target out of view gets a pointer at the edge of the map,
 * with its name, that the player can tap to go there.
 * Inputs are the guide's targets (built in src/ui/road.ts), built only from public and company knowledge.
 */
import { toPx, type MapView } from "./map";
import { FONT, INK } from "./palette";

/** A place on the map the current stage is about: a ring on it, or a pointer at the edge when it is out of view. */
export interface GuideTarget {
  id: string;
  label: string;
  x: number;
  y: number;
  /** Ring radius, km (a point target). */
  r: number;
  /** A survey's outline, drawn instead of a ring. */
  poly?: readonly (readonly [number, number])[];
}

export interface GuidePointer {
  target: GuideTarget;
  /** Tap box, CSS px in the map's frame. */
  box: { x0: number; y0: number; x1: number; y1: number };
}

export interface GuideInputs {
  targets: readonly GuideTarget[];
  /** Real seconds, for the walking dots; 0 holds them still (reduced motion). */
  anim: number;
  /** The guide card over the map's top (CSS px in the map's frame), or null: nothing is shown or pointed to beneath it. */
  card: { x0: number; x1: number; bottom: number } | null;
  /** Map pixels hidden at the foot, under a phone's clock bar. */
  insetBottom: number;
}

type Card = GuideInputs["card"];
/** How far down the card reaches over a given stretch of the map's width. */
const topAt = (card: Card, x0: number, x1: number) => (card && x1 > card.x0 && x0 < card.x1 ? card.bottom : 0);

const PAD = 14;

/** Where a target is on screen, and whether it is out of view (inside the inset frame). */
function placement(v: MapView, t: GuideTarget, card: Card, insetBottom: number): { x: number; y: number; out: boolean } {
  const P = toPx(v);
  const [x, y] = P([t.x, t.y]);
  const foot = v.h - insetBottom - 4;
  if (t.poly) {
    // A survey counts as in view while a good part of it shows clear of the card.
    const pts = t.poly.map(P);
    const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
    const y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
    const seenW = Math.min(x1, v.w) - Math.max(x0, 0), seenH = Math.min(y1, foot) - Math.max(y0, topAt(card, x0, x1) + 4);
    return { x, y, out: seenW < Math.min(30, (x1 - x0) * 0.5) || seenH < Math.min(30, (y1 - y0) * 0.5) };
  }
  return { x, y, out: x < 0 || x > v.w || y < topAt(card, x - 12, x + 12) + 4 || y > foot };
}

export function drawGuide(ctx: CanvasRenderingContext2D, v: MapView, inp: GuideInputs): GuidePointer[] {
  const P = toPx(v);
  const pointers: GuidePointer[] = [];
  const walk = -(inp.anim * 7) % 14;
  ctx.save();
  for (const t of inp.targets) {
    const at = placement(v, t, inp.card, inp.insetBottom);
    if (!at.out) {
      const trace = () => {
        ctx.beginPath();
        if (t.poly) { t.poly.map(P).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
        else ctx.arc(at.x, at.y, Math.max(18, t.r * v.scale), 0, Math.PI * 2);
      };
      // A paper halo under the dots keeps them clear of the survey lines they cross.
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(243, 234, 213, 0.75)";
      ctx.lineWidth = 5;
      trace(); ctx.stroke();
      ctx.setLineDash([3, 4]);
      ctx.lineDashOffset = walk;
      ctx.lineCap = "round";
      ctx.strokeStyle = INK.carmine;
      ctx.lineWidth = 2.2;
      trace(); ctx.stroke();
      continue;
    }
    pointers.push(pointer(ctx, v, t, at, inp));
  }
  ctx.restore();
  return pointers;
}

/** An arrowhead on the edge of the frame, on the line from the middle of the map to the target, with its name. */
function pointer(ctx: CanvasRenderingContext2D, v: MapView, t: GuideTarget, at: { x: number; y: number }, inp: GuideInputs): GuidePointer {
  // On the frame's edge, on the line from the middle of the map; dropped below the card if it would land under it.
  const edge = (top: number) => {
    const x0 = PAD, x1 = v.w - PAD, y0 = top + PAD, y1 = Math.max(y0 + 40, v.h - inp.insetBottom - PAD);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const dx = at.x - cx, dy = at.y - cy;
    const k = Math.min(dx > 0 ? (x1 - cx) / dx : dx < 0 ? (x0 - cx) / dx : Infinity, dy > 0 ? (y1 - cy) / dy : dy < 0 ? (y0 - cy) / dy : Infinity);
    return { px: cx + dx * k, py: cy + dy * k, x0, x1, y0, cx, cy };
  };
  let e = edge(0);
  if (topAt(inp.card, e.px - 24, e.px + 24) > e.py - 24) e = edge(inp.card!.bottom);
  const { px, py, x0, x1, y0, cx, cy } = e;
  const dx = at.x - cx, dy = at.y - cy;
  const a = Math.atan2(dy, dx);
  // A gentle nudge outward, toward the place.
  const nudge = inp.anim ? 2 * Math.sin(inp.anim * 3) : 0;

  ctx.save();
  ctx.translate(px + Math.cos(a) * nudge, py + Math.sin(a) * nudge);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(6, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3.5, 0); ctx.lineTo(-7, 7); ctx.closePath();
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK.paper; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = INK.carmine; ctx.fill();
  ctx.restore();

  // The name sits inward of the arrow, aligned to the edge it is on; a place just past the edge needs no name.
  const bx0a = px - 16, bx1a = px + 16, by0a = py - 16, by1a = py + 16;
  if (Math.hypot(at.x - px, at.y - py) < 90) return { target: t, box: { x0: bx0a, y0: by0a, x1: bx1a, y1: by1a } };
  ctx.font = `italic 14px ${FONT}`;
  const tw = ctx.measureText(t.label).width;
  const side = Math.abs(px - x0) < 1 ? "left" : Math.abs(px - x1) < 1 ? "right" : py <= y0 + 1 ? "top" : "bottom";
  let lx = side === "left" ? px + 12 : side === "right" ? px - 12 - tw : px - tw / 2;
  const ly = side === "top" ? py + 22 : side === "bottom" ? py - 12 : py + 5;
  lx = Math.max(PAD, Math.min(v.w - PAD - tw, lx));
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK.paper; ctx.lineWidth = 4; ctx.strokeText(t.label, lx, ly);
  ctx.fillStyle = INK.carmine; ctx.fillText(t.label, lx, ly);

  const bx0 = Math.min(bx0a, lx - 6), bx1 = Math.max(bx1a, lx + tw + 6);
  const by0 = Math.min(by0a, ly - 18), by1 = Math.max(by1a, ly + 8);
  return { target: t, box: { x0: bx0, y0: by0, x1: bx1, y1: by1 } };
}

/** The pointer under a tap, if any. */
export function pointerAt(pointers: readonly GuidePointer[], px: number, py: number): GuidePointer | undefined {
  return pointers.find((p) => px >= p.box.x0 && px <= p.box.x1 && py >= p.box.y0 && py <= p.box.y1);
}

/**
 * The view's centre moved as little as it takes to bring the targets into the part of the map the
 * player can see (below the guide card, above a phone's clock bar), with a margin. If they cannot all be shown at this scale, the one nearest
 * the centre is. With no targets the centre stays where it is.
 */
export function frameOn(v: MapView, targets: readonly GuideTarget[], insetTop: number, insetBottom = 0): { cx: number; cy: number } {
  // Framed below the card across the whole width: simple, and on a phone the card spans it anyway.
  if (!targets.length) return { cx: v.cx, cy: v.cy };
  const m = 28 / v.scale, ring = 18 / v.scale;
  const ext = (t: GuideTarget) => {
    if (t.poly) {
      const xs = t.poly.map((p) => p[0]), ys = t.poly.map((p) => p[1]);
      return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    }
    const r = Math.max(ring, t.r);
    return { x0: t.x - r, x1: t.x + r, y0: t.y - r, y1: t.y + r };
  };
  const union = (bs: ReturnType<typeof ext>[]) => ({ x0: Math.min(...bs.map((b) => b.x0)), x1: Math.max(...bs.map((b) => b.x1)), y0: Math.min(...bs.map((b) => b.y0)), y1: Math.max(...bs.map((b) => b.y1)) });
  const winW = v.w / v.scale - 2 * m, winH = (v.h - insetTop - insetBottom) / v.scale - 2 * m;
  let box = union(targets.map(ext));
  if (box.x1 - box.x0 > winW || box.y1 - box.y0 > winH) {
    const near = [...targets].sort((a, b) => Math.hypot(a.x - v.cx, a.y - v.cy) - Math.hypot(b.x - v.cx, b.y - v.cy))[0]!;
    box = ext(near);
  }
  let { cx, cy } = v;
  const lx = cx - v.w / 2 / v.scale + m, hx = cx + v.w / 2 / v.scale - m;
  const ly = cy - v.h / 2 / v.scale + insetTop / v.scale + m, hy = cy + v.h / 2 / v.scale - insetBottom / v.scale - m;
  if (box.x0 < lx) cx -= lx - box.x0; else if (box.x1 > hx) cx += box.x1 - hx;
  if (box.y0 < ly) cy -= ly - box.y0; else if (box.y1 > hy) cy += box.y1 - hy;
  return { cx, cy };
}
