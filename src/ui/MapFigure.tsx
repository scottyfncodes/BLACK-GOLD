import type { ComponentChildren } from "preact";
import { pristineOrders, setPosture } from "./Orders";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { GameRuntime, Snapshot } from "../app/runtime";
import { SURVEYS } from "../content/geography/surveys";
import { JEFFERSON_1890, regionSizeKm } from "../content/geography/jefferson1890";
import { drawManuscript, drawPrint, FIELD_SCALE, hitTest, toKm, type MapView, type Selection } from "../render/plate/map";
import { drawLife } from "../render/plate/life";
import { drawHaul } from "../render/plate/haul";
import { drawGuide, frameOn, pointerAt, type GuidePointer, type GuideTarget } from "../render/plate/guide";
import type { Pt } from "../render/plate/kit";
import { devOverlay } from "./devHook";

export type Tool = "select" | "section" | "prospect" | "stake";
/** Step 4: a stake made for a contractor's rig rather than the company's own: hire an idle rig, or wait in line. */
export type HirePlan = { contractorId: string; depositCents: number; name: string } | { wait: true; depositCents: number } | null;

interface Props {
  runtime: GameRuntime;
  snap: Snapshot;
  selection: Selection;
  onSelect: (s: Selection) => void;
  tool: Tool;
  setTool: (t: Tool) => void;
  onOpenRig: () => void;
  hirePlan?: HirePlan;
  /** The guide card laid over the top of the map (src/ui/Guide.tsx). */
  guide?: ComponentChildren;
  /** Where the next step lies: ringed in view, pointed at from the edge when out of it. */
  targets?: readonly GuideTarget[];
  /** The interpretation tools (a line of section, a prospect), offered once the company knows something to draw. */
  tools?: boolean;
}

const REGION = regionSizeKm(JEFFERSON_1890);
const SURVEYED = (() => {
  const xs = SURVEYS.flatMap((s) => s.poly.map((p) => p[0])), ys = SURVEYS.flatMap((s) => s.poly.map((p) => p[1]));
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
})();
const MAX_SCALE = 140;
const FLY_MS = 520;
const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Cache { canvas: HTMLCanvasElement; view: MapView; dpr: number; print: unknown }

export function MapFigure({ runtime, snap, selection, onSelect, tool, setTool, onOpenRig, hirePlan = null, guide, targets = [], tools = true }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [draft, setDraft] = useState<Pt | null>(null);
  // Find the Fun P0: a stake refused (off the lease, off the surveys) says why on the map and stays ready to tap again.
  const [refusal, setRefusal] = useState<string | null>(null);
  useEffect(() => setRefusal(null), [tool]);
  const view = useRef<MapView | null>(null);
  const cache = useRef<Cache | null>(null);
  const dirty = useRef(true);
  const settle = useRef<number | undefined>(undefined);
  const pointers = useRef<GuidePointer[]>([]);
  const fly = useRef<{ from: [number, number]; to: [number, number]; t0: number; built: number } | null>(null);
  const latest = useRef({ snap, selection, draft, tool, setTool, onOpenRig, hirePlan, targets });
  latest.current = { snap, selection, draft, tool, setTool, onOpenRig, hirePlan, targets };

  const minScale = () => { const v = view.current!; return Math.min(v.w / REGION.width, v.h / REGION.height) * 0.98; };
  const clampView = () => {
    const v = view.current!;
    v.scale = Math.max(minScale(), Math.min(MAX_SCALE, v.scale));
    const hw = v.w / 2 / v.scale, hh = v.h / 2 / v.scale;
    v.cx = hw * 2 >= REGION.width ? REGION.width / 2 : Math.max(hw, Math.min(REGION.width - hw, v.cx));
    v.cy = hh * 2 >= REGION.height ? REGION.height / 2 : Math.max(hh, Math.min(REGION.height - hh, v.cy));
  };

  /** The map's height hidden from the player: under the guide card at its top, under a phone's clock bar at its foot. */
  const insets = () => {
    const el = wrap.current;
    if (!el) return { top: 0, bottom: 0, card: null };
    const over = el.querySelector<HTMLElement>(".guide");
    const card = over ? { x0: over.offsetLeft, x1: over.offsetLeft + over.offsetWidth, bottom: over.offsetTop + over.offsetHeight } : null;
    const top = card?.bottom ?? 0;
    const clock = document.querySelector("footer.clock")?.getBoundingClientRect(), m = el.getBoundingClientRect();
    const bottom = clock && clock.left < m.right && clock.right > m.left ? Math.max(0, Math.min(m.height - top - 40, m.bottom - clock.top)) : 0;
    return { top, bottom, card };
  };
  /**
   * The opening frame: the surveyed prairie at field scale, where names and notes are legible, moved
   * as little as it takes to show where the next step lies.
   */
  const openView = (w: number, h: number) => {
    const sx = SURVEYED.x1 - SURVEYED.x0, sy = SURVEYED.y1 - SURVEYED.y0;
    view.current = { w, h, cx: (SURVEYED.x0 + SURVEYED.x1) / 2, cy: (SURVEYED.y0 + SURVEYED.y1) / 2, scale: Math.max(FIELD_SCALE + 4, Math.min(w / (sx * 1.04), h / (sy * 1.04))) };
    clampView();
    const { top, bottom } = insets();
    Object.assign(view.current, frameOn(view.current, latest.current.targets, top, bottom));
    clampView();
  };

  const rebuildPrint = () => {
    const v = view.current, cv = canvas.current;
    if (!v || !cv) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const c = cache.current?.canvas ?? document.createElement("canvas");
    c.width = Math.round(v.w * dpr);
    c.height = Math.round(v.h * dpr);
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawPrint(ctx, v, latest.current.snap.print);
    cache.current = { canvas: c, view: { ...v }, dpr, print: latest.current.snap.print };
    // For end-to-end tests: where the map is looking, so a test can tap a known place.
    cv.dataset.view = `${v.cx.toFixed(4)},${v.cy.toFixed(4)},${v.scale.toFixed(4)}`;
    dirty.current = true;
  };
  const scheduleSettle = () => {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(rebuildPrint, 160);
  };

  // Size, first view and redraw loop.
  useEffect(() => {
    const el = wrap.current!, cv = canvas.current!;
    let raf = 0;
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (w < 10 || h < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      if (!view.current) openView(w, h);
      else { Object.assign(view.current, { w, h }); clampView(); }
      rebuildPrint();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    const started = performance.now();
    const frame = () => {
      raf = requestAnimationFrame(frame);
      // The plate is alive (smoke, the train, the party, daylight), so it redraws every frame.
      if (!view.current || !cache.current) return;
      dirty.current = false;
      // Gliding to a place a pointer named: ease the view there, reprinting the sheet as it goes.
      const f = fly.current;
      if (f) {
        const now = performance.now(), t = Math.min(1, (now - f.t0) / FLY_MS), e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        view.current.cx = f.from[0] + (f.to[0] - f.from[0]) * e;
        view.current.cy = f.from[1] + (f.to[1] - f.from[1]) * e;
        clampView();
        if (t >= 1) { fly.current = null; rebuildPrint(); }
        else if (now - f.built > 90) { f.built = now; rebuildPrint(); }
      }
      const v = view.current, c = cache.current, dpr = Math.min(window.devicePixelRatio || 1, 2);
      const ctx = cv.getContext("2d")!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      // Composite the cached print layer under the current view (pan and zoom without a redraw).
      const k = v.scale / c.view.scale;
      const dx = (c.view.cx - v.cx) * v.scale + (v.w / 2) - (c.view.w / 2) * k;
      const dy = (c.view.cy - v.cy) * v.scale + (v.h / 2) - (c.view.h / 2) * k;
      ctx.fillStyle = "#ebdfc4";
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(c.canvas, dx * dpr, dy * dpr, c.view.w * k * dpr, c.view.h * k * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const { snap: s, selection: sel, draft: d } = latest.current;
      const leased = s.ops.leases.leases.filter((l) => l.status === "active" && l.expiresAt > s.time).map((l) => l.surveyId);
      const rivalLeased = s.ops.rush.leases.filter((l) => l.until > s.time).map((l) => l.surveyId);
      drawManuscript(ctx, v, { knowledge: s.knowledge, print: s.print, selection: sel, draft: d, leased, rivalLeased });
      drawHaul(ctx, v, { anim: (performance.now() - started) / 1000, time: s.time, producers: s.ops.production.producers, rivals: s.ops.rush.wells, haul: s.ops.haul });
      drawLife(ctx, v, { anim: (performance.now() - started) / 1000, gameTime: s.time, knowledge: s.knowledge, wells: s.ops.well ? [...s.ops.past, s.ops.well] : s.ops.past, producing: s.ops.production.producers.map((p) => p.wellId), rivals: s.ops.rush.wells });
      // The guide: drawn while the player is choosing, kept out of the way while a tool is in hand.
      const { bottom, card } = insets();
      pointers.current = latest.current.tool === "select" ? drawGuide(ctx, v, { targets: latest.current.targets, anim: still() ? 0 : (performance.now() - started) / 1000, card, insetBottom: bottom }) : [];
      // For end-to-end tests, as data-view: where the pointers are, so a test can tap one, or tap past them.
      const sig = pointers.current.map((p) => `${p.target.id}:${Math.round(p.box.x0)},${Math.round(p.box.y0)},${Math.round(p.box.x1)},${Math.round(p.box.y1)}`).join(" ");
      if (cv.dataset.pointers !== sig) cv.dataset.pointers = sig;
      devOverlay()?.map(ctx, v, runtime.currentWorld.seed);
    };
    raf = requestAnimationFrame(frame);
    return () => { ro.disconnect(); cancelAnimationFrame(raf); window.clearTimeout(settle.current); };
  }, [runtime]);

  // A new world (new campaign, load) means a new printed map, opened afresh. Laid out before paint, so
  // the view never moves after the player (or a test) has seen where things are.
  useLayoutEffect(() => {
    if (cache.current && cache.current.print !== snap.print) {
      const v = view.current!;
      fly.current = null;
      openView(v.w, v.h);
      rebuildPrint();
    }
    dirty.current = true;
  }, [snap.print, snap.rev, selection, draft]);

  // Gestures: drag to pan, pinch or wheel to zoom, tap to act.
  useEffect(() => {
    const cv = canvas.current!;
    const pts = new Map<number, { x: number; y: number }>();
    let start: { x: number; y: number; t: number; moved: boolean } | null = null;
    let pinch: { d: number; scale: number } | null = null;
    const local = (e: PointerEvent | WheelEvent) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const zoomAt = (px: number, py: number, factor: number) => {
      const v = view.current!;
      const [kx, ky] = toKm(v)(px, py);
      v.scale *= factor;
      clampView();
      const [nx, ny] = toKm(v)(px, py);
      v.cx += kx - nx;
      v.cy += ky - ny;
      clampView();
      dirty.current = true;
      scheduleSettle();
    };
    const down = (e: PointerEvent) => {
      fly.current = null;
      cv.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, local(e));
      if (pts.size === 1) start = { ...local(e), t: performance.now(), moved: false };
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { d: Math.hypot(a!.x - b!.x, a!.y - b!.y), scale: view.current!.scale };
        if (start) start.moved = true;
      }
    };
    const move = (e: PointerEvent) => {
      const prev = pts.get(e.pointerId);
      if (!prev || !view.current) return;
      const p = local(e);
      pts.set(e.pointerId, p);
      const v = view.current;
      if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        zoomAt((a!.x + b!.x) / 2, (a!.y + b!.y) / 2, (pinch.scale * (d / pinch.d)) / v.scale);
        return;
      }
      if (start && Math.hypot(p.x - start.x, p.y - start.y) > 6) start.moved = true;
      if (start?.moved) {
        v.cx -= (p.x - prev.x) / v.scale;
        v.cy -= (p.y - prev.y) / v.scale;
        clampView();
        dirty.current = true;
        scheduleSettle();
      }
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size === 0 && start && !start.moved && performance.now() - start.t < 600) tap(start.x, start.y);
      if (pts.size === 0) start = null;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = local(e);
      zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015));
    };
    const tap = (px: number, py: number) => {
      const v = view.current!;
      const { snap: s, tool: t, draft: d } = latest.current;
      const km = toKm(v)(px, py);
      if (t === "section") {
        if (!d) { setDraft(km); return; }
        const reason = runtime.command("interp.section.add", { a: d, b: km });
        setDraft(null);
        latest.current.setTool("select");
        if (!reason) { const secs = runtime.snapshot().knowledge.interp.sections; onSelect({ kind: "section", id: secs[secs.length - 1]!.id }); }
        return;
      }
      if (t === "stake") {
        const plan = latest.current.hirePlan;
        // Find the Fun step 2: a company's first hole is supervised, not operated, unless it has chosen otherwise.
        const firstHole = !plan && pristineOrders(s);
        const reason = !plan ? runtime.command("rig.spud", { x: km[0], y: km[1] })
          : "wait" in plan ? runtime.command("hire.wait", { x: km[0], y: km[1], depositCents: plan.depositCents })
          : runtime.command("hire.engage", { x: km[0], y: km[1], contractorId: plan.contractorId, depositCents: plan.depositCents });
        if (reason) { setRefusal(reason); return; }
        if (firstHole) setPosture(runtime, "balanced");
        // Supervised by default: the driller takes the tools when the derrick is up; "Take the controls" is one tap.
        if (!plan) runtime.command("rig.auto", { on: true });
        latest.current.setTool("select");
        // Waiting in line stakes the spot; the rig is opened when one is hired.
        if (!reason && !(plan && "wait" in plan)) latest.current.onOpenRig();
        return;
      }
      if (t === "prospect") {
        const reason = runtime.command("interp.prospect.add", { at: km, r: 0.8 });
        latest.current.setTool("select");
        if (!reason) { const ps = runtime.snapshot().knowledge.interp.prospects; onSelect({ kind: "prospect", id: ps[ps.length - 1]!.id }); }
        return;
      }
      const p = pointerAt(pointers.current, px, py);
      if (p) {
        fly.current = { from: [v.cx, v.cy], to: [p.target.x, p.target.y], t0: performance.now(), built: performance.now() };
        if (still()) fly.current.t0 -= FLY_MS;
        return;
      }
      onSelect(hitTest(v, { knowledge: s.knowledge, print: s.print, selection: null, draft: null, rivals: s.ops.rush.wells }, px, py));
    };
    cv.addEventListener("pointerdown", down);
    cv.addEventListener("pointermove", move);
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", wheel, { passive: false });
    return () => {
      cv.removeEventListener("pointerdown", down);
      cv.removeEventListener("pointermove", move);
      cv.removeEventListener("pointerup", up);
      cv.removeEventListener("pointercancel", up);
      cv.removeEventListener("wheel", wheel);
    };
  }, [runtime, onSelect]);

  const zoomButton = (f: number) => () => {
    const v = view.current;
    if (!v) return;
    // Zoom about the selected survey when it is in view, so it stays under the finger; else about the middle.
    let c = [v.w / 2, v.h / 2];
    const sel = latest.current.selection;
    const sv = sel?.kind === "survey" ? SURVEYS.find((x) => x.id === sel.id) : undefined;
    if (sv) {
      const mx = sv.poly.reduce((a, p) => a + p[0], 0) / sv.poly.length, my = sv.poly.reduce((a, p) => a + p[1], 0) / sv.poly.length;
      const px = (mx - v.cx) * v.scale + v.w / 2, py = (my - v.cy) * v.scale + v.h / 2;
      if (px > 0 && px < v.w && py > 0 && py < v.h) c = [px, py];
    }
    const [kx, ky] = toKm(v)(c[0]!, c[1]!);
    v.scale *= f;
    clampView();
    // Keep the km under the zoom point where it was on the screen.
    v.cx = kx - (c[0]! - v.w / 2) / v.scale; v.cy = ky - (c[1]! - v.h / 2) / v.scale;
    clampView();
    dirty.current = true;
    scheduleSettle();
  };
  const hint = tool === "section" ? (draft ? "Tap where the line should end." : "Tap where the line of section should begin.") : tool === "prospect" ? "Tap the centre of your prospect." : tool === "stake" ? (hirePlan && "wait" in hirePlan ? "Tap where the derrick should stand when a rig is free." : hirePlan ? `Tap where ${hirePlan.name}'s derrick should stand.` : "Tap where the derrick should stand.") : null;

  return (
    <figure class="fig fig-map">
      <div class={`map-tools${tools ? "" : " map-tools-zoom"}`} role="toolbar" aria-label="Map tools">
        {tools && <>
          <button type="button" class="tool" aria-pressed={tool === "section"} onClick={() => { setDraft(null); setTool(tool === "section" ? "select" : "section"); }}>Draw section</button>
          <button type="button" class="tool" aria-pressed={tool === "prospect"} onClick={() => { setDraft(null); setTool(tool === "prospect" ? "select" : "prospect"); }}>Mark prospect</button>
        </>}
        <span class="tool-gap" />
        <button type="button" class="tool tool-sq" aria-label="Zoom out" onClick={zoomButton(1 / 1.5)}>−</button>
        <button type="button" class="tool tool-sq" aria-label="Zoom in" onClick={zoomButton(1.5)}>+</button>
      </div>
      <div class="map-wrap" ref={wrap}>
        <canvas
          ref={canvas}
          class="map"
          role="img"
          data-testid="map"
          aria-label={`Map of ${JEFFERSON_1890.name}, 1890: the published survey with the company's notes in red. ${snap.knowledge.evidence.length} notes recorded.`}
        />
        {hint && (
          <div class="map-hint-row">
            <p class={`map-hint${refusal ? " map-hint-refused" : ""}`} role="status" data-testid="map-hint">{refusal ? <>{refusal} <i>Tap again, or cancel.</i></> : hint}</p>
            {tool === "stake" && <button type="button" class="map-hint-cancel" onClick={() => setTool("select")}>Cancel</button>}
          </div>
        )}
        {!hint && guide}
      </div>
      <figcaption><b>FIG. 1.</b> The prairie south of Beaumont. Print is the county survey; red is the company's own hand.</figcaption>
    </figure>
  );
}
