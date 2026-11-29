/**
 * M10a on the map: the oil's way to market, drawn the way the plate draws everything the company
 * does, in its red hand. Each producing well's wagon road runs to the nearest point of the
 * railroad, with what a barrel costs to haul from it today; wagons go along it as the teams do;
 * barrels wait at a well when the teams cannot carry what it would make; a well pinched in or
 * shut in carries a valve mark. Other operators' roads are in ink: the same teams serve them.
 * Inputs are public: the company's own wells and the field's teams. Motion uses the animation clock.
 */
import { lineFor, lineOpen, railPoint, type HaulState, type Producer, type RivalWell } from "../../sim";
import { lengthOf, pointAt, type Pt } from "./kit";
import { FIELD_SCALE, toPx, type MapView } from "./map";
import { FONT, INK } from "./palette";

export interface HaulInputs {
  anim: number;
  /** Game time: whether a line is open or still being laid. */
  time: number;
  producers: readonly Producer[];
  rivals: readonly RivalWell[];
  haul: HaulState | null;
}

export function drawHaul(ctx: CanvasRenderingContext2D, v: MapView, inp: HaulInputs): void {
  if (!inp.producers.length && !inp.rivals.some((r) => r.status === "oil")) return;
  const P = toPx(v), field = v.scale >= FIELD_SCALE;
  const road = (x: number, y: number): Pt[] => { const r = railPoint(x, y); return [P([x, y]), P([r.x, r.y])]; };
  ctx.save();
  ctx.lineCap = "round";
  // M10b: purchasers' lines, in ink (not the company's), drawn to be found at county scale as at field
  // scale: a filled double line with joint ticks (unlike any road or the railroad), dashed while being
  // laid; its reach a tinted ring; "pipe line" along it at county scale, the purchaser's name at field scale.
  const lines = (inp.haul?.lines ?? []).filter((l) => l.takenUpAt === null);
  const label = (text: string, x: number, y: number, angle = 0) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.font = `italic 12px ${FONT}`; ctx.textAlign = "center"; ctx.lineJoin = "round";
    ctx.strokeStyle = INK.paper; ctx.lineWidth = 4; ctx.strokeText(text, 0, 0);
    ctx.fillStyle = INK.ink; ctx.fillText(text, 0, 0);
    ctx.restore();
  };
  for (const l of lines) {
    const [a, b] = [P([l.x, l.y]), P([l.railX, l.railY])];
    const open = lineOpen(l, inp.time);
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, w = 2.6;
    // The reach: a faint tint and a dotted edge.
    const r = 1.5 * v.scale;
    ctx.fillStyle = "rgba(42, 33, 24, 0.06)";
    ctx.beginPath(); ctx.arc(a[0], a[1], r, 0, Math.PI * 2); ctx.fill();
    ctx.setLineDash([1.5, 4]); ctx.strokeStyle = INK.inkSoft; ctx.lineWidth = 1; ctx.stroke();
    // The pipe: paper between two ink rules, joints ticked across it.
    ctx.setLineDash(open ? [] : [7, 5]);
    ctx.lineWidth = 2 * w + 2; ctx.strokeStyle = INK.ink;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.lineWidth = 2 * w - 1; ctx.strokeStyle = INK.paper;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.setLineDash([]);
    if (open) {
      ctx.strokeStyle = INK.ink; ctx.lineWidth = 1;
      for (let t = 6; t < L - 4; t += 9) { const cx = a[0] + ux * t, cy = a[1] + uy * t; ctx.beginPath(); ctx.moveTo(cx - uy * w, cy + ux * w); ctx.lineTo(cx + uy * w, cy - ux * w); ctx.stroke(); }
    }
    // The field end: the purchaser's tank, a ringed dot.
    ctx.fillStyle = INK.ink; ctx.beginPath(); ctx.arc(a[0], a[1], 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK.paper; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(a[0], a[1], 2, 0, Math.PI * 2); ctx.stroke();
    // Its label: along the line, upright.
    let ang = Math.atan2(dy, dx); if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
    const m = { x: (a[0] + b[0]) / 2 - uy * 11, y: (a[1] + b[1]) / 2 + ux * 11 };
    const name = field ? `${l.name.replace(/^the /, "")}${open ? "" : " (laying)"}` : open ? "pipe line" : "pipe line (laying)";
    if (L > 40) label(name, m.x, m.y, ang); else label(name, a[0], a[1] - 10);
  }
  // Other operators' roads: ink, fine and dotted.
  ctx.strokeStyle = INK.inkSoft;
  ctx.lineWidth = 0.8;
  ctx.setLineDash([1.5, 3]);
  for (const r of inp.rivals) {
    if (r.status !== "oil") continue;
    const rl = lineFor(lines, r.x, r.y);
    if (rl && lineOpen(rl, inp.time)) continue;
    const [a, b] = road(r.x, r.y);
    ctx.beginPath(); ctx.moveTo(a![0], a![1]); ctx.lineTo(b![0], b![1]); ctx.stroke();
  }
  // The company's roads: carmine, heavier where its wells send more.
  ctx.strokeStyle = INK.carmine;
  for (const p of inp.producers) {
    // A well that runs its oil to a line: a short lateral to the line's field end, carmine; no wagons.
    const line = inp.haul && !inp.haul.byTeams?.[p.wellId] ? lineFor(lines, p.x, p.y) : null;
    if (line && lineOpen(line, inp.time)) {
      const [a, b] = [P([p.x, p.y]), P([line.x, line.y])];
      ctx.strokeStyle = INK.carmine; ctx.lineWidth = 1.4; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      continue;
    }
    const pts = road(p.x, p.y);
    ctx.lineWidth = p.lastDayBbl > 0 ? 1.6 : 0.9;
    ctx.setLineDash(p.lastDayBbl > 0 ? [5, 3] : [2, 4]);
    ctx.beginPath(); ctx.moveTo(pts[0]![0], pts[0]![1]); ctx.lineTo(pts[1]![0], pts[1]![1]); ctx.stroke();
    ctx.setLineDash([]);
    const L = lengthOf(pts);
    // Wagons on the road: as many as the well's barrels take, going there and back.
    const wagons = p.lastDayBbl > 0 ? Math.max(1, Math.min(6, Math.round(p.lastDayBbl / 60))) : 0;
    ctx.fillStyle = INK.carmine;
    for (let i = 0; i < wagons && L > 8; i++) {
      const s = ((inp.anim * 0.04 + i / wagons) % 1) * L;
      const q = pointAt(pts, s);
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a); ctx.fillRect(-2.5, -1.5, 5, 3); ctx.restore();
    }
    // Barrels waiting at the well: oil it would make that the teams cannot carry.
    const choke = inp.haul?.choke[p.wellId] ?? 1;
    const short = (p.lastPotentialBbl ?? 0) * choke - (p.lastMadeBbl ?? p.lastDayBbl);
    const [wx, wy] = pts[0]!;
    if (short > 1) {
      const n = Math.max(1, Math.min(4, Math.round(short / 100)));
      ctx.strokeStyle = INK.carmine; ctx.lineWidth = 1;
      for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.arc(wx + 9 + i * 5, wy + 7, 2, 0, Math.PI * 2); ctx.stroke(); }
    }
    // A valve mark: pinched in, or shut in.
    if (choke < 1) {
      ctx.strokeStyle = INK.carmine; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(wx - 6, wy - 9); ctx.lineTo(wx + 6, wy - 9); ctx.moveTo(wx, wy - 9); ctx.lineTo(wx, wy - 4); ctx.stroke();
    }
    if (field && p.lastRateCents !== undefined && L > 60) {
      const m = pointAt(pts, L * 0.5);
      ctx.font = `italic 11.5px ${FONT}`;
      ctx.fillStyle = INK.carmine;
      ctx.textAlign = "left";
      ctx.fillText(choke === 0 ? "shut in" : `${p.lastRateCents}¢ a bbl${short > 1 ? ", teams short" : ""}`, m.x + 6, m.y - 4);
    }
  }
  ctx.restore();
}
