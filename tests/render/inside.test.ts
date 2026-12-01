import { describe, expect, it } from "vitest";
import { inside } from "../../src/render/plate/kit";

/** The plain even-odd test the plate used before Find the Fun P0 made it faster (the reference). */
function reference(poly: readonly (readonly [number, number])[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!, [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1_664_525) + 1_013_904_223) >>> 0) / 2 ** 32);
}

describe("inside: the faster point-in-polygon answers exactly as the plain one did", () => {
  it("over random star polygons, points on vertices and on grid lines included", () => {
    const r = lcg(7);
    for (let k = 0; k < 200; k++) {
      const n = 3 + Math.floor(r() * 60);
      const poly = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2, d = 20 + r() * 80;
        return [Math.round(100 + Math.cos(a) * d), Math.round(100 + Math.sin(a) * d)] as const;
      });
      for (let q = 0; q < 200; q++) {
        const x = q % 3 === 0 ? poly[q % n]![0] : Math.round(r() * 200), y = q % 3 === 0 ? poly[q % n]![1] : Math.round(r() * 200);
        expect(inside(poly, x, y)).toBe(reference(poly, x, y));
      }
    }
  });

  it("an empty polygon contains nothing", () => {
    expect(inside([], 1, 1)).toBe(false);
  });
});
