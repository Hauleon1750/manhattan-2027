import test from "node:test";
import assert from "node:assert/strict";
import { applicationFrame, applicationPlot } from "../src/draw/applications.ts";
import {
  analyzeApplication,
  applicationIds,
} from "../src/math/applications.ts";

test("相切、端点、相交的标记逐一映射到水平线，导数图与上图共用横轴", () => {
  for (const id of applicationIds)
    for (const a of [-6, -2, -0.5, -0.000001, 0, 0.5, 2, 2.000001, 6])
      for (const view of ["base", "shifted"]) {
        const m = analyzeApplication(id, a),
          f = applicationFrame(268, 184, m, view);
        const svg = applicationPlot(f, m);
        assert.ok(!/NaN|Infinity|undefined/.test(svg));
        const nodes = [
          ...svg.matchAll(
            /data-ap-root="(\w+)" transform="translate\(([-\d.e+]+) ([-\d.e+]+)\)"/g,
          ),
        ];
        assert.equal(nodes.length, m.roots.length);
        nodes.forEach(([, kind, x, y], i) => {
          const r = m.roots[i];
          assert.equal(kind, r.kind);
          assert.ok(Math.abs(f.upper.X(r.x) - Number(x)) < 1e-6);
          assert.equal(f.lower.X(r.x), f.upper.X(r.x));
          assert.ok(
            Math.abs(f.upper.Y(view === "base" ? -a : 0) - Number(y)) < 1e-6,
          );
          assert.ok(
            Number(x) > 6 &&
              Number(x) < 262 &&
              Number(y) > 6 &&
              Number(y) < f.upper.height - 6,
          );
        });
      }
});
test("反比例的两个支不跨越断点，空心端点不画成零点", () => {
  const model = analyzeApplication("reciprocal", 0);
  const svg = applicationPlot(applicationFrame(580, 396, model, "base"), model);
  assert.equal((svg.match(/data-ap-arc="base"/g) ?? []).length, 2);
  assert.equal((svg.match(/data-ap-arc="slope"/g) ?? []).length, 2);
  const hole = analyzeApplication("hole", 1);
  const picture = applicationPlot(
    applicationFrame(260, 178, hole, "base"),
    hole,
  );
  assert.ok(picture.includes('data-ap-limit="true"'));
  assert.ok(!picture.includes("data-ap-root"));
});
test("拖动反解不受图区缩放影响，映射保留高度与符号", () => {
  for (const width of [260, 320, 375, 660]) {
    for (const a of [-6, -1.5, 0, 1.5, 6]) {
      const m = analyzeApplication("cubic", a);
      const f = applicationFrame(width, 222, m, "base");
      assert.ok(Math.abs(f.parameterAt(f.upper.Y(-a)) - a) < 1e-10);
    }
  }
});
