import assert from "node:assert/strict";
import test from "node:test";
import { transformGraph } from "../src/draw/transform.ts";
import {
  defaults,
  transform,
  reflect,
  valueAt,
  formulaTerms,
  baseFormula,
} from "../src/math/transform.ts";

const families = ["square", "absolute"];
const formula = (model) => formulaTerms(model).join("");
const near = (a, b) =>
  assert.ok(Math.abs(a - b) <= 1e-10 * Math.max(1, Math.abs(b)), a + " ≠ " + b);
const coordinates = (path) =>
  path
    .replace(/[MQHL]/g, " ")
    .trim()
    .split(/\s+/)
    .map(Number);

test("图像变换 · 共用同一坐标系，曲线经过变换顶点，重合时保留两种线型", () => {
  for (const family of families) {
    const model = transform(family, defaults);
    const svg = transformGraph(320, model);
    const [, width, height] = svg
      .match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)
      .map(Number);
    const [x, y] = [
      width / 2 + (2 * (width / 2 - 12)) / 5,
      height / 2 + (height / 2 - 10) / 4,
    ];
    const d = svg.match(/class="image-curve" d="([^"]+)"/)[1];
    const coords = coordinates(d);
    assert.equal(coords.length, 6);
    const [l, ly, mid, my, r, ry] = coords;
    near(mid, x);
    if (family === "square") {
      assert.ok(d.includes("Q"));
      near((l + 2 * mid + r) / 4, x);
      near((ly + 2 * my + ry) / 4, y);
    } else {
      assert.equal(d.split("L").length, 3);
      near(my, y);
    }
    assert.match(svg, /class="image-vertex"/);
    const same = transformGraph(320, transform(family, [0, 0, 1, 1]));
    assert.equal(
      same.match(/class="base-curve" d="([^"]+)"/)[1],
      same.match(/class="image-curve" d="([^"]+)"/)[1],
    );
    assert.match(same, /class="base-curve"[^>]+stroke-dasharray=/);
    const shared = transformGraph(320, transform(family, [1, 1, 1, 1]));
    // The hollow diamond at (1,1) must not paint over the solid vertex.
    assert.match(shared, /class="base-point".*class="image-vertex"/);
    assert.ok(
      shared.includes(
        `class="image-vertex"><circle cx="${width / 2 + (width / 2 - 12) / 5}" cy="${height / 2 - (height / 2 - 10) / 4}"`,
      ),
    );
  }
});

test("图像变换 · 大幅平移后改变 b 的符号，仅对应点换边，视野与曲线保持不变", () => {
  for (const family of families) {
    for (const h of [-100, -8, 5, 100]) {
      const views = [-0.25, 0.25].map((b) =>
        transformGraph(313, transform(family, [h, 2, b, -4])),
      );
      for (const part of [
        "image-curve",
        "base-curve",
        "image-vertex",
        "ticks",
      ]) {
        const markup = new RegExp(
          '<(path|g) class="' + part + '".*?(?:/>|</g>)',
        );
        assert.equal(views[0].match(markup)[0], views[1].match(markup)[0]);
      }
      const point = /class="image-point" d="([^"]+)"/;
      assert.notEqual(views[0].match(point)[1], views[1].match(point)[1]);
    }
  }
});

test("图像变换 · 零值、负数与极端系数的路径有限，常数图像不标顶点", () => {
  for (const width of [260, 313, 610])
    for (const family of families)
      for (const b of [-100, -0.000001, 0, 0.000001, 100])
        for (const a of [-100, -0.000001, 0, 0.000001, 100]) {
          const svg = transformGraph(
            width,
            transform(family, [-100, 100, b, a]),
          );
          assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
          assert.equal(svg.includes('class="image-vertex"'), Boolean(a && b));
          assert.equal(svg.includes('class="image-point"'), Boolean(b));
          if (!a || !b) assert.match(svg, /class="image-curve" d="M0 [^"]+H/);
          for (const [, path] of svg.matchAll(
            /class="(?:image|base)-curve" d="([^"]+)"/g,
          )) {
            const coords = coordinates(path);
            assert.ok(
              coords.every(
                (n) => Number.isFinite(n) && Math.abs(n) < width * 3,
              ),
            );
          }
        }
});

test("图像变换 · 先伸缩后平移，括号内减正数右移、加正数左移", () => {
  assert.equal(baseFormula("square"), "f(x) = x²");
  assert.equal(baseFormula("absolute"), "f(x) = |x|");
  const right = transform("square", defaults);
  assert.equal(formula(right), "g(x) = (x − 2)² − 1");
  assert.deepEqual(right.vertex, [2, -1]);
  assert.deepEqual(right.point, [3, 0]);
  assert.equal(valueAt(right, 2), -1);
  const left = transform("absolute", [-3, 4, -2, -0.5]);
  assert.equal(formula(left), "g(x) = −0.5|−2(x + 3)| + 4");
  assert.deepEqual(left.vertex, [-3, 4]);
  assert.deepEqual(left.point, [-3.5, 3.5]);
  assert.equal(valueAt(left, -4), 3);
  assert.equal(formula(transform("square", [0, 0, -1, -1])), "g(x) = −[−x]²");
  assert.equal(formula(transform("absolute", [1, 0, 1, 1])), "g(x) = |x − 1|");
  assert.equal(
    formula(transform("square", [-1.5, 0, 2, -3])),
    "g(x) = −3[2(x + 1.5)]²",
  );
});

test("图像变换 · 伸缩系数为零时是常数，无唯一顶点，不除以零", () => {
  for (const family of families) {
    for (const [b, a] of [
      [0, 1],
      [0, 0],
      [-2, 0],
      [0, -100],
    ]) {
      for (const k of [0, -4, 0.000001]) {
        const model = transform(family, [5, k, b, a]);
        assert.equal(model.vertex, null);
        assert.deepEqual(model.point, b === 0 ? null : [4.5, k]);
        assert.equal(model.coincident, false);
        assert.equal(formula(model), "g(x) = " + String(k).replace("-", "−"));
        for (const x of [-1e8, 0, 2, 1e8]) assert.equal(valueAt(model, x), k);
      }
    }
  }
});

test("图像变换 · 偶函数的水平翻转改变对应点方向，重合也能识别", () => {
  for (const family of families) {
    const a = family === "square" ? 0.25 : 0.5;
    const left = transform(family, [0, 0, -2, a]);
    const right = transform(family, [0, 0, 2, a]);
    assert.ok(left.coincident && right.coincident);
    assert.equal(left.point[0], -0.5);
    assert.equal(right.point[0], 0.5);
    assert.equal(transform(family, [0, 0, 2, a - 0.000001]).coincident, false);
    assert.equal(transform(family, [0, 0.000001, 2, a]).coincident, false);
    for (const x of [-5, -0.5, 0, 2])
      assert.equal(valueAt(left, x), valueAt(right, x));
  }
});

test("图像变换 · 两类函数的点映射与整图对称逐点核对", () => {
  const scales = [-4, -1, -0.5, 0, 0.2, 1, 2, 5];
  const shifts = [-7.25, 0, 3];
  let count = 0;
  for (const family of families)
    for (const h of shifts)
      for (const k of shifts)
        for (const b of scales)
          for (const a of scales) {
            const p = [h, k, b, a];
            const model = transform(family, p);
            const xMirror = transform(family, reflect(p, "x"));
            const yMirror = transform(family, reflect(p, "y"));
            assert.deepEqual(reflect(reflect(p, "x"), "x"), p);
            assert.deepEqual(reflect(reflect(p, "y"), "y"), p);
            for (const u of [-3, -1, -0.25, 0, 1, 1.5, 4]) {
              const x = b ? h + u / b : u;
              const expected = b
                ? a * (family === "square" ? u * u : Math.abs(u)) + k
                : k;
              near(valueAt(model, x), expected);
              near(valueAt(xMirror, x), -expected);
              near(valueAt(yMirror, -x), expected);
              count++;
            }
          }
  assert.equal(count, 8064);
});

test("图像变换 · 六位小数及极端伸缩保持特征点精度，拒绝非法参数", () => {
  for (const family of families) {
    const thin = transform(family, [-0.333333, 1.000001, 3, -1]);
    assert.deepEqual(thin.point, [1 / 3000000, 0.000001]);
    const wide = transform(family, [-100, -100, -0.000001, 100]);
    assert.deepEqual(wide.point, [-1000100, 0]);
    assert.equal(valueAt(wide, -100), -100);
    assert.equal(valueAt(wide, wide.point[0]), 0);
    const zero = transform(family, [-0, -0, -0, -0]);
    assert.equal(formula(zero), "g(x) = 0");
    for (const invalid of [NaN, Infinity, -101, 1.1234567])
      assert.throws(() => transform(family, [0, invalid, 1, 1]), RangeError);
  }
});
