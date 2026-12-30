import test from "node:test";
import assert from "node:assert/strict";
import { spatialScene } from "../src/draw/spatial.ts";
import { initialSpatial, spatialExamples } from "../src/lessons/spatial.ts";
import { solveSpatial } from "../src/math/spatial.ts";

const diff = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const length = (v) => Math.hypot(...v);
const direction = (v) => v.map((x) => x / length(v));
const cross = ([a, b, c], [x, y, z]) => [
  b * z - c * y,
  c * x - a * z,
  a * y - b * x,
];

function checkArc(scene, center, normal, sign, start, end) {
  assert.ok(scene.arc.length > 2);
  const arc = scene.arc.map((point) => diff(point, center));
  const radius = length(arc[0]);
  assert.ok(radius > 0);
  for (const point of arc) {
    assert.ok(Math.abs(length(point) / radius - 1) < 1e-12);
    assert.ok(
      Math.abs(dot(point, normal)) < 1e-12 * length(normal) * radius,
      "角弧偏离应在的平面 " + point,
    );
  }
  assert.ok(length(diff(direction(arc[0]), direction(start))) < 1e-12);
  assert.ok(length(diff(direction(arc.at(-1)), direction(end))) < 1e-12);
  if (sign) {
    const mid = arc[Math.floor(arc.length / 2)];
    assert.equal(Math.sign(dot(cross(arc[0], mid), normal)), sign);
  }
}

// On the integer input grid det((N,N−1), (1−N,2−N)) = +1 exactly.
// Swapping the two arms reverses the sweep even if the angle rounds to 180°.
function arms(n, sign) {
  const a = [n / 1e6, (n - 1) / 1e6, 0];
  const b = [(1 - n) / 1e6, (2 - n) / 1e6, 0];
  return sign > 0 ? [a, b] : [b, a];
}

test("空间向量 · 近反向角弧留在原平面内，交换向量会反向作弧", () => {
  for (const n of [99999998, 99999999, 100000000]) {
    for (const sign of [1, -1]) {
      const [B, C] = arms(n, sign);
      const s = solveSpatial({ ...initialSpatial, B, C }, 1);
      assert.equal(s.vectors.angle.kind, "obtuse");
      checkArc(spatialScene(s, "vectors"), s.points.A, [0, 0, 1], sign, B, C);
    }
  }
});

test("二面角 · 接近平角时仍在过棱中点的垂直截面内，棱换向不改变扫过的一侧", () => {
  const normal = [1, 1, 1];
  // Projection onto x+y+z=0, computed without using the scene's arms.
  const arm = (p) => p.map((x) => x - (p[0] + p[1] + p[2]) / 3);
  for (const sign of [1, -1]) {
    const [C, P] = arms(100000000, sign);
    for (const k of [10, -10]) {
      const B = [k, k, k],
        M = B.map((x) => x / 2);
      const s = solveSpatial({ ...initialSpatial, B, C, P }, 1);
      assert.equal(s.dihedral.angle.kind, "obtuse");
      checkArc(spatialScene(s, "dihedral"), M, normal, sign, arm(C), arm(P));
    }
  }
});

test("二面角 · 近同向、完全同向、反向以及点落在棱上分别处理", () => {
  const C = [1, 2, 0];
  const make = (P) => solveSpatial({ ...initialSpatial, C, P }, 1);
  for (const sign of [1, -1]) {
    const s = make([3, 2, sign * 0.000001]);
    assert.equal(s.dihedral.angle.kind, "acute");
    checkArc(
      spatialScene(s, "dihedral"),
      [2, 0, 0],
      [1, 0, 0],
      sign,
      [0, 2, 0],
      [0, 2, sign * 0.000001],
    );
  }
  const flat = make([3, -2, 0]);
  assert.equal(flat.dihedral.angle.kind, "opposite");
  checkArc(
    spatialScene(flat, "dihedral"),
    [2, 0, 0],
    [1, 0, 0],
    0,
    [0, 1, 0],
    [0, -1, 0],
  );
  const same = make([3, 2, 0]),
    invalid = make([3, 0, 0]);
  assert.equal(same.dihedral.angle.kind, "same");
  assert.equal(invalid.dihedral.angle, null);
  for (const s of [same, invalid])
    assert.deepEqual(spatialScene(s, "dihedral").arc, []);
});

test("垂足 · 例 6 和数量积投影的直角记号连接到已画出的两段", () => {
  const example = spatialExamples[5].points;
  for (const x of [6, -2, 4, 3.999999, 4.000001, -0.000001, 2]) {
    const point = [x, 3, 4],
      H = [x, 0, 0];
    for (const mode of ["distance", "vectors"]) {
      const points = { ...example, [mode === "distance" ? "P" : "C"]: point };
      const scene = spatialScene(solveSpatial(points, 1), mode, "dot");
      const [a, b] = scene.lines.filter((l) => l.key === "corner");
      const onAB = a.from,
        onPH = b.to;
      assert.equal(onAB[1], 0);
      assert.equal(onAB[2], 0);
      assert.ok(
        onAB[0] >= Math.min(x, 0) && onAB[0] <= Math.max(x, 4),
        "直角记号未接到 AB 或其已画延长段 " + onAB,
      );
      assert.equal(onPH[0], x);
      assert.ok(onPH[1] > 0 && onPH[1] <= 3);
      assert.ok(Math.abs(onPH[1] * 4 - onPH[2] * 3) < 1e-12);
      assert.ok(length(diff(onAB, H)) > 0);
      assert.ok(
        Math.abs(length(diff(onAB, H)) - length(diff(onPH, H))) < 1e-12,
      );
      assert.deepEqual(a.to, b.from);
    }
  }
});

test("垂足 · 点已在线上时不因浮点回代误差画出伪直角", () => {
  const B = [99.999999, 0, 0];
  const s = solveSpatial({ ...initialSpatial, B, C: B, P: B }, 1);
  for (const mode of ["distance", "vectors"]) {
    const scene = spatialScene(s, mode, "dot");
    assert.ok(!scene.lines.some((l) => l.key === "corner"));
  }
});
