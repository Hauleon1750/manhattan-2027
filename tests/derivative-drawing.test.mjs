import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeDerivative as solve,
  presets,
  functionValue,
} from "../src/math/derivative.ts";
import { derivativePlane, derivativeGraph } from "../src/draw/derivative.ts";

const near = (a, b, eps = 1e-7) =>
  assert.ok(Math.abs(a - b) < eps, a + " 与 " + b + " 不符");
const attr = (s, k) => Number(s.match(new RegExp(" " + k + '="([^"]+)"'))?.[1]);
const parts = (s, cls) =>
  [...s.matchAll(new RegExp('<g class="' + cls + '"><line [^>]+>', "g"))].map(
    (m) => m[0],
  );
const paths = (s) =>
  [...s.matchAll(/<path class="dt-curve" d="([^"]+)"/g)].map((m) => m[1]);
const numbers = (d) => d.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
function lineAt(s, key, frame) {
  const elements = parts(s, key);
  assert.equal(elements.length, 1);
  const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((k) =>
    attr(elements[0], k),
  );
  for (const x of [x1, x2]) assert.ok(x >= -1e-7 && x <= frame.width + 1e-7);
  for (const y of [y1, y2]) assert.ok(y >= -1e-7 && y <= frame.height + 1e-7);
  return {
    slope: ((-(y2 - y1) / (x2 - x1)) * frame.sx) / frame.sy,
    y: (x) => y1 + ((x - x1) * (y2 - y1)) / (x2 - x1),
  };
}

test("导数绘图 · 从 SVG 独立反算直线斜率和交点，割线经过 P、Q，切线经过 P", () => {
  for (const id of Object.keys(presets)) {
    const m = solve(id, 0.75, -0.35);
    for (const [width, height] of [
      [258, 184],
      [313, 198],
      [356, 148],
      [628, 352],
    ]) {
      const f = derivativePlane(width, height, m),
        s = derivativeGraph(f, m);
      const sec = lineAt(s, "dt-secant", f),
        tan = lineAt(s, "dt-tangent", f);
      near(sec.slope, m.secant.value);
      near(tan.slope, m.derivative.value);
      near(sec.y(f.X(m.x)), f.Y(m.pY.value));
      near(sec.y(f.X(m.q)), f.Y(m.qY.value));
      near(tan.y(f.X(m.x)), f.Y(m.pY.value));
      near(f.unproject(f.X(m.q)), m.q);
    }
  }
});
test("导数绘图 · 断点两侧是独立曲线，对数不画到非正半轴，跨支割线仍保留", () => {
  for (const id of ["reciprocal", "log"]) {
    const m = solve(id, -1, 2);
    const f = derivativePlane(320, 216, m),
      s = derivativeGraph(f, m);
    const curves = paths(s);
    assert.equal(curves.length, id === "log" ? 1 : 2);
    for (const [i, curve] of curves.entries()) {
      const a = numbers(curve);
      for (let j = 0; j < a.length; j += 2) {
        const x = f.unproject(a[j]);
        assert.ok(i === 0 && id === "reciprocal" ? x < 0 : x > 0);
        near(f.Y(functionValue(id, x)), a[j + 1]);
      }
    }
    assert.equal(parts(s, "dt-secant").length, id === "log" ? 0 : 1);
  }
});
test("导数绘图 · h 为零、尖点和无定义点分别移除失效图元", () => {
  for (const [id, x, h, tan, sec, missing] of [
    ["square", 1, 0, 1, 0, 0],
    ["cube", 0, 0, 1, 0, 0],
    ["absolute", 0, -1, 0, 1, 0],
    ["absolute", 0, 0, 0, 0, 0],
    ["reciprocal", 1, -1, 1, 0, 1],
    ["reciprocal", 0, 1, 0, 0, 1],
    ["log", -2, -1, 0, 0, 2],
  ]) {
    const m = solve(id, x, h),
      s = derivativeGraph(derivativePlane(268, 172, m), m);
    assert.equal(parts(s, "dt-tangent").length, tan);
    assert.equal(parts(s, "dt-secant").length, sec);
    assert.equal((s.match(/data-defined="false"/g) || []).length, missing);
    assert.equal((s.match(/data-probe=/g) || []).length, 2);
  }
});
test("导数绘图 · 极小正数与最大输入的端点不出框，陡峭直线在可视区域裁切", () => {
  for (const id of Object.keys(presets)) {
    for (const [x, h] of [
      [-4, -8],
      [4, 8],
      [0.000001, 1],
      [-0.000001, 0.000002],
      [0, -8],
      [1, -0.999999],
      [4, -3.999999],
    ]) {
      const m = solve(id, x, h),
        f = derivativePlane(260, 138, m),
        s = derivativeGraph(f, m);
      assert.doesNotMatch(s, /NaN|Infinity|undefined/);
      for (const [label] of s.matchAll(/<text [^>]+>/g)) {
        const y = attr(label, "y");
        assert.ok(
          y >= 12 && y <= f.height - 4,
          id + " 刻度或标记越界 " + label,
        );
      }
      for (const [u, r] of [
        [x, m.pY],
        [m.q, m.qY],
      ]) {
        assert.ok(f.X(u) > 9 && f.X(u) < f.width - 9);
        if (r) assert.ok(f.Y(r.value) > 9 && f.Y(r.value) < f.height - 9);
      }
      if (m.derivative) lineAt(s, "dt-tangent", f);
      if (m.secant) lineAt(s, "dt-secant", f);
    }
  }
});
test("导数绘图 · 三次贝塞尔与二次贝塞尔在内部采样点贴合原曲线", () => {
  for (const id of ["square", "cube"]) {
    const m = solve(id, 1, 0.5),
      f = derivativePlane(540, 330, m);
    const [d] = paths(derivativeGraph(f, m));
    const a = numbers(d);
    for (const t of [0.15, 0.5, 0.77]) {
      const u = 1 - t;
      const at = (i) =>
        id === "square"
          ? u * u * a[i] + 2 * t * u * a[i + 2] + t * t * a[i + 4]
          : u ** 3 * a[i] +
            3 * u * u * t * a[i + 2] +
            3 * u * t * t * a[i + 4] +
            t ** 3 * a[i + 6];
      near(at(1), f.Y(f.unproject(at(0)) ** (id === "square" ? 2 : 3)));
    }
  }
});
test("导数绘图 · 正弦、指数、对数与反比例的像素插值误差受控", () => {
  for (const id of ["sin", "log", "exp", "reciprocal"]) {
    const m = solve(id, 1, 1),
      f = derivativePlane(614, 358, m);
    for (const d of paths(derivativeGraph(f, m))) {
      const a = numbers(d);
      for (let j = 2; j < a.length; j += 2) {
        for (const t of [0.25, 0.5, 0.75]) {
          const x = f.unproject(a[j - 2] * (1 - t) + a[j] * t);
          near(
            a[j - 1] * (1 - t) + a[j + 1] * t,
            f.Y(functionValue(id, x)),
            0.3,
          );
        }
      }
    }
  }
});
