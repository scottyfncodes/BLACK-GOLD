import { describe, expect, it } from "vitest";
import { drawGuide, frameOn, pointerAt, type GuideTarget } from "../../src/render/plate/guide";
import type { MapView } from "../../src/render/plate/map";
import { recorder } from "./recorder";

/** A phone-sized map at field scale: 9.4 km by 10 km, centred at (10, 10). */
const view = (): MapView => ({ w: 360, h: 380, cx: 10, cy: 10, scale: 38 });
const hill = (id: string, x: number, y: number, r = 1): GuideTarget => ({ id, label: id, x, y, r });
const card = { x0: 8, x1: 352, bottom: 110 };

describe("the guide on the plate", () => {
  it("rings a target in view, and points from the edge at one out of view", () => {
    const { ctx, log } = recorder();
    const ps = drawGuide(ctx, view(), { targets: [hill("near", 10, 11), hill("far", 30, 10)], anim: 0, card, insetBottom: 0 });
    expect(log.some((l) => l.startsWith("arc("))).toBe(true);
    expect(ps.map((p) => p.target.id)).toEqual(["far"]);
    // On the right edge, with its name, and tappable there.
    const b = ps[0]!.box;
    expect(b.x1).toBeGreaterThan(330);
    expect(log.some((l) => l.startsWith('fillText("far",'))).toBe(true);
    expect(pointerAt(ps, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2)?.target.id).toBe("far");
    expect(pointerAt(ps, 180, 300)).toBeUndefined();
  });

  it("does not ring what the card hides: it points to it instead, below the card", () => {
    const { ctx } = recorder();
    // 1.7 km north of centre is 125 px down, clear of a card reaching 110 px; 4 km north is under it.
    expect(drawGuide(ctx, view(), { targets: [hill("clear", 10, 8.3)], anim: 0, card, insetBottom: 0 })).toEqual([]);
    const ps = drawGuide(ctx, view(), { targets: [hill("hidden", 10, 6)], anim: 0, card, insetBottom: 0 });
    expect(ps).toHaveLength(1);
    // The arrow (the middle of its tap box: so close, it carries no name) stands below the card.
    expect((ps[0]!.box.y0 + ps[0]!.box.y1) / 2).toBeGreaterThan(card.bottom);
  });

  it("hides only what is under the card: beside a narrow card a target shows", () => {
    const { ctx } = recorder();
    const narrow = { x0: 8, x1: 120, bottom: 110 };
    // Up in the top right, clear of a card on the left.
    expect(drawGuide(ctx, view(), { targets: [hill("right", 14, 6)], anim: 0, card: narrow, insetBottom: 0 })).toEqual([]);
  });

  it("points at what a phone's clock bar covers at the foot of the map", () => {
    const { ctx } = recorder();
    const ps = drawGuide(ctx, view(), { targets: [hill("low", 10, 14.5)], anim: 0, card, insetBottom: 60 });
    expect(ps).toHaveLength(1);
    expect(ps[0]!.box.y1).toBeLessThanOrEqual(380 - 60 + 16);
  });

  it("outlines a survey rather than ringing it", () => {
    const { ctx, log } = recorder();
    const lease: GuideTarget = { id: "survey:x", label: "X", x: 10, y: 11, r: 0, poly: [[9, 10.5], [11, 10.5], [11, 11.5], [9, 11.5]] };
    expect(drawGuide(ctx, view(), { targets: [lease], anim: 0, card, insetBottom: 0 })).toEqual([]);
    expect(log.some((l) => l.startsWith("arc("))).toBe(false);
    expect(log.filter((l) => l.startsWith("lineTo(")).length).toBeGreaterThanOrEqual(3);
  });

  it("draws the same still frame for reduced motion every time", () => {
    const a = recorder(), b = recorder();
    const t = [hill("near", 10, 11), hill("far", 30, 10)];
    drawGuide(a.ctx, view(), { targets: t, anim: 0, card, insetBottom: 0 });
    drawGuide(b.ctx, view(), { targets: t, anim: 0, card, insetBottom: 0 });
    expect(a.log).toEqual(b.log);
  });
});

describe("the opening frame", () => {
  it("moves the view as little as it takes to show the targets below the card", () => {
    const v = view();
    const { cx, cy } = frameOn(v, [hill("east", 15.5, 10)], 110);
    expect(cy).toBe(10);
    expect(cx).toBeGreaterThan(10);
    // The hill and its ring now sit inside the frame, with a margin.
    const px = (15.5 + 1 - cx) * v.scale + v.w / 2;
    expect(px).toBeLessThanOrEqual(v.w - 27);
  });

  it("brings a target out from under the card", () => {
    const v = view();
    const { cy } = frameOn(v, [hill("north", 10, 6.5)], 110);
    const py = (6.5 - 1 - cy) * v.scale + v.h / 2;
    expect(py).toBeGreaterThanOrEqual(110 + 27);
  });

  it("frames the nearest when they cannot all be shown, and stays put with none", () => {
    const v = view();
    const { cx } = frameOn(v, [hill("west", 4, 10), hill("east", 30, 10)], 110);
    expect(cx).toBeLessThan(10);
    expect(frameOn(v, [], 110)).toEqual({ cx: 10, cy: 10 });
    expect(frameOn(v, [hill("centre", 10, 11)], 110)).toEqual({ cx: 10, cy: 10 });
  });
});
