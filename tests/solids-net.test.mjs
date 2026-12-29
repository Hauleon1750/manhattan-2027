import test from "node:test";
import assert from "node:assert/strict";
import { solveSolid, solidsData } from "../src/math/solids.ts";
import { developSolid, surfacePoint } from "../src/math/solids-net.ts";
import { norm3, sub3, dot3, cross3, mul3 } from "../src/math/space.ts";

const close = (a, b, tol = 2e-9) =>
  assert.ok(
    Math.abs(a - b) < tol * Math.max(1, Math.abs(a), Math.abs(b)),
    a + " ≠ " + b,
  );
const point = (a, b) => b.forEach((v, i) => close(a[i], v));
const dist = (a, b) => norm3(sub3(a, b));
const area = (p) =>
  p
    .slice(1, -1)
    .reduce(
      (s, v, i) => s + norm3(cross3(sub3(v, p[0]), sub3(p[i + 2], p[0]))) / 2,
      0,
    );
const params = [0, 0.0001, 0.1, 0.25, 0.5, 0.95, 1];

test("三维展开 · 多面体每一片均刚体转动，折线不分离，结束共面且面积不变", () => {
  for (const id of ["cube", "box", "prism", "pyramid", "tetra"]) {
    const s = solveSolid(id, solidsData[id].defaults);
    const start = developSolid(s, 0);
    const panels = (m) => [
      m.base,
      ...m.sides,
      ...(m.top.length ? [m.top] : []),
    ];
    assert.equal(panels(start).length, s.mesh.faces.length);
    for (const p of panels(start).flat())
      assert.ok(s.mesh.vertices.some((q) => dist(p, q) < 1e-10));
    for (const t of params) {
      const net = developSolid(s, t);
      for (let i = 0; i < net.sides.length; i++) {
        point(net.sides[i][0], net.base[i]);
        point(net.sides[i][1], net.base[(i + 1) % net.base.length]);
      }
      if (net.top.length) {
        point(net.top[0], net.sides[0][3]);
        point(net.top[1], net.sides[0][2]);
      }
      panels(net).forEach((panel, k) =>
        panel.forEach((a, i) =>
          panel.forEach((b, j) => {
            const origin = panels(start)[k];
            close(dist(a, b), dist(origin[i], origin[j]));
          }),
        ),
      );
      close(
        panels(net).reduce((sum, p) => sum + area(p), 0),
        s.area,
      );
      if (t === 1) {
        for (const p of panels(net).flat()) close(p[2], -s.h / 2);
        for (let i = 0; i < net.sides.length; i++) {
          const [a, b, c] = net.sides[i];
          assert.ok(cross3(sub3(b, a), sub3(c, a))[2] < 0, "侧面应在底边外侧");
        }
      }
    }
  }
});

test("三维展开 · 圆柱、圆锥、圆台在展开任意一帧保持母线长、弧长和正交性", () => {
  for (const [id, params0] of [
    ["cylinder", [2, 4]],
    ["cone", [3, 4]],
    ["frustum", [4, 2, 5]],
    ["frustum", [3, 2.999999, 1]],
    ["frustum", [6, 1, 0.01]],
  ]) {
    const s = solveSolid(id, params0);
    for (const t of params) {
      const net = developSolid(s, t);
      point(net.base[0], surfacePoint(s, t, 0, 0));
      if (net.top.length) point(net.top[0], surfacePoint(s, t, 0, 1));
      for (const v of net.base) close(dist(v, [0, 0, -s.h / 2]), s.R);
      if (net.top.length)
        for (const v of net.top)
          close(
            dist(v, net.top[net.top.length / 2]) ** 2 +
              dist(v, net.top[0]) ** 2,
            4 * s.r * s.r,
          );
      for (const theta of [-Math.PI, -2.4, 0, 0.8, Math.PI]) {
        const a = surfacePoint(s, t, theta, 0),
          b = surfacePoint(s, t, theta, 1);
        close(dist(a, b), s.slant);
        if (t === 0)
          point(a, [s.R * Math.sin(theta), -s.R * Math.cos(theta), -s.h / 2]);
        if (t === 1) {
          close(a[2], -s.h / 2);
          close(b[2], -s.h / 2);
        }
        const dv = 0.00001;
        const tangent = mul3(
          sub3(
            surfacePoint(s, t, theta + dv, 0.35),
            surfacePoint(s, t, theta - dv, 0.35),
          ),
          0.5 / dv,
        );
        close(norm3(tangent), s.R * 0.65 + s.r * 0.35, 2e-8);
        close(dot3(tangent, sub3(b, a)), 0, 2e-7);
      }
    }
  }
});

test("三维展开 · 末帧按真实半径与弧长构造矩形或扇形，球拒绝无损展开", () => {
  const cy = solveSolid("cylinder", [3, 2]);
  close(
    dist(surfacePoint(cy, 1, Math.PI, 0), surfacePoint(cy, 1, -Math.PI, 0)),
    6 * Math.PI,
  );
  for (const [id, d] of [
    ["cone", [3, 4]],
    ["frustum", [5, 2, 4]],
  ]) {
    const s = solveSolid(id, d),
      outer = (s.R * s.slant) / (s.R - s.r),
      inner = outer - s.slant;
    const c = [0, -s.R - outer, -s.h / 2];
    for (let k = 0; k <= 16; k++) {
      const theta = (k / 8 - 1) * Math.PI;
      close(dist(c, surfacePoint(s, 1, theta, 0)), outer);
      close(dist(c, surfacePoint(s, 1, theta, 1)), inner);
    }
  }
  assert.throws(() => developSolid(solveSolid("sphere", [2]), 0.5), RangeError);
  for (const t of [-0.1, 1.1, NaN])
    assert.throws(() => developSolid(cy, t), RangeError);
});
