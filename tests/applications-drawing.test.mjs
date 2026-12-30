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

test("极值点与导数零点都是已取到的实心点，只有缺口端才为空心", () => {
  for (const id of ["cubic", "exp", "log"]) {
    const m = analyzeApplication(id, 1);
    const picture = applicationPlot(applicationFrame(288, 226, m, "base"), m);
    const turns = [
      ...picture.matchAll(
        /<circle [^>]*stroke="var\(--accent\)" fill="([^"]+)"/g,
      ),
    ];
    assert.equal(turns.length, m.turns.length * 2);
    for (const mark of turns) assert.equal(mark[1], "var(--accent)");
  }
  const hole = analyzeApplication("hole", 1);
  const picture = applicationPlot(
    applicationFrame(288, 226, hole, "shifted"),
    hole,
  );
  assert.equal(
    (
      picture.match(
        /data-ap-limit="true"><circle [^>]*fill="var\(--paper\)"/g,
      ) || []
    ).length,
    2,
  );
});

test("极近的两个不同交点保持原坐标并加数量标记，不混同相切重根", () => {
  for (const [id, a] of [
    ["cubic", -1.999999],
    ["cubic", 1.999999],
    ["exp", -0.000001],
    ["log", 0.000001],
  ]) {
    for (const view of ["base", "shifted"]) {
      for (const [width, height] of [
        [254, 148],
        [276, 215],
        [580, 396],
        [908, 338],
      ]) {
        const m = analyzeApplication(id, a);
        const f = applicationFrame(width, height, m, view);
        const pic = applicationPlot(f, m);
        assert.equal((pic.match(/>2点<\/text>/g) || []).length, 1);
        assert.equal(
          (pic.match(/data-ap-root="cross"/g) || []).length,
          m.roots.length,
        );
        for (const root of m.roots)
          assert.ok(pic.includes("translate(" + f.upper.X(root.x) + " "));
        assert.ok(!pic.includes('data-ap-root="tangent"'));
      }
    }
  }
  for (const [id, a] of [
    ["cubic", 0],
    ["cubic", 2],
    ["exp", 0],
    ["log", 0],
  ]) {
    const m = analyzeApplication(id, a);
    assert.doesNotMatch(
      applicationPlot(applicationFrame(265, 185, m, "base"), m),
      />2点<\/text>/,
    );
  }
});
