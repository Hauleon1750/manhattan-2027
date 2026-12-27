import assert from "node:assert/strict";
import test from "node:test";
import {
  solveTriangle,
  fromVertices,
  foot,
  circumcenter,
} from "../src/math/triangle.ts";

const rad = Math.PI / 180;
function close(actual, expected, rel = 2e-11) {
  assert.ok(
    Number.isFinite(actual) &&
      Math.abs(actual - expected) <= rel * Math.max(1, Math.abs(expected)),
    actual + " ≠ " + expected,
  );
}
function check(m) {
  const { sides, angles, points, area, radius, heights, perimeter } = m;
  close(
    angles.reduce((x, y) => x + y),
    180,
  );
  close(
    sides.reduce((x, y) => x + y),
    perimeter,
  );
  assert.ok(area > 0 && radius > 0 && perimeter > 0);
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3,
      k = (i + 2) % 3;
    const [a, b, c] = [sides[i], sides[j], sides[k]];
    assert.ok(a > 0 && angles[i] > 0 && angles[i] < 180);
    close(a, Math.hypot(points[j].x - points[k].x, points[j].y - points[k].y));
    close(area, (a * heights[i]) / 2);
    close(area, (b * c * Math.sin(angles[i] * rad)) / 2);
    close(a, 2 * radius * Math.sin(angles[i] * rad));
    close(a * a, b * b + c * c - 2 * b * c * Math.cos(angles[i] * rad));
    const f = foot(m, i);
    close(Math.hypot(f.x - points[i].x, f.y - points[i].y), heights[i]);
    close(
      (points[j].x - points[k].x) * (f.x - points[i].x) +
        (points[j].y - points[k].y) * (f.y - points[i].y),
      0,
      1e-8,
    );
    const o = circumcenter(m);
    close(Math.hypot(o.x - points[i].x, o.y - points[i].y), radius);
  }
}
function one(mode, data) {
  const r = solveTriangle(mode, data);
  assert.equal(r.issue, null);
  assert.equal(r.solutions.length, 1);
  return r.solutions[0];
}

test("解三角形 · SSS 的 3、4、5 三角形，三条高、周长、外接圆及勾股等式", () => {
  const m = one("SSS", [3, 4, 5]);
  check(m);
  assert.deepEqual(m.sides, [3, 4, 5]);
  assert.equal(m.angles[2], 90);
  assert.equal(m.area, 6);
  assert.equal(m.perimeter, 12);
  assert.equal(m.radius, 2.5);
  assert.deepEqual(m.heights, [4, 3, 2.4]);
  assert.deepEqual(circumcenter(m), { x: 2.5, y: 0 });
});

test("解三角形 · SSS 按十进制严格比较三边，不把退化形当成极瘦三角形", () => {
  for (const t of [
    [0.1, 0.2, 0.3],
    [0.3, 0.1, 0.2],
    [10, 3, 6],
    [99.999999, 0.000001, 100],
  ]) {
    const r = solveTriangle("SSS", t);
    assert.equal(r.issue, "sides");
    assert.deepEqual(r.solutions, []);
  }
  for (const t of [
    [0.100001, 0.2, 0.3],
    [0.000001, 100, 100],
    [50.000001, 50, 100],
    [0.000001, 0.000001, 0.000001],
  ]) {
    const m = one("SSS", t);
    assert.ok(m.area > 0 && m.angles.every((n) => n > 0));
    close(
      m.angles.reduce((x, y) => x + y),
      180,
    );
  }
});

test("解三角形 · SAS 用夹角求对边，极小夹角避免相近平方数相减", () => {
  const m = one("SAS", [3, 4, 90]);
  assert.deepEqual(m.sides, [5, 3, 4]);
  assert.equal(m.angles[0], 90);
  check(m);
  for (const A of [0.000001, 60, 179.999999]) {
    const t = one("SAS", [100, 100, A]);
    close(t.sides[0], 200 * Math.sin((A * rad) / 2), 1e-13);
    close(t.angles[1], (180 - A) / 2);
    close(t.angles[2], (180 - A) / 2);
    assert.ok(t.area > 0);
  }
});

test("解三角形 · ASA 与 AAS 识别夹边和对边，角和临界值只取严格小于 180°", () => {
  const asa = one("ASA", [30, 10, 60]),
    aas = one("AAS", [30, 60, 5]);
  for (const t of [asa, aas]) {
    check(t);
    assert.deepEqual(t.angles, [30, 60, 90]);
    close(t.sides[0], 5);
    close(t.sides[1], 5 * Math.sqrt(3));
    close(t.sides[2], 10);
  }
  for (const b of [90.000001, 90.000002]) {
    assert.equal(solveTriangle("ASA", [89.999999, 10, b]).issue, "angles");
    assert.equal(solveTriangle("AAS", [89.999999, b, 10]).issue, "angles");
  }
  const t = one("ASA", [89.999999, 100, 90]);
  assert.equal(t.angles[2], 0.000001);
  assert.ok(t.sides[0] > 1e9 && Number.isFinite(t.area));
});

test("解三角形 · SSA 锐角时在 h 与 b 两侧区分无解、相切、两解和唯一解", () => {
  for (const [a, count] of [
    [4.999999, 0],
    [5, 1],
    [5.000001, 2],
    [7, 2],
    [9.999999, 2],
    [10, 1],
    [10.000001, 1],
  ]) {
    const r = solveTriangle("SSA", [a, 10, 30]);
    assert.equal(r.solutions.length, count);
    assert.equal(r.issue, count ? null : "short");
    for (const m of r.solutions) check(m);
    if (a === 5) assert.equal(r.solutions[0].angles[1], 90);
    if (count === 2) {
      const [u, v] = r.solutions;
      close(u.angles[1] + v.angles[1], 180);
      assert.ok(u.angles[1] < 90 && v.angles[1] > 90);
      assert.ok(u.sides[2] > v.sides[2] && v.sides[2] > 0);
      close(u.sides[2] * v.sides[2], 100 - a * a);
      assert.deepEqual(u.points[2], v.points[2]);
    }
  }
});

test("解三角形 · SSA 钝角或直角排除落在射线反向和原点的交点", () => {
  for (const A of [90, 90.000001, 120, 179.999999]) {
    for (const a of [4, 9, 10])
      assert.equal(solveTriangle("SSA", [a, 10, A]).issue, "opposite");
    const t = one("SSA", [10.000001, 10, A]);
    assert.ok(t.sides[2] > 0 && t.angles[2] > 0 && t.area > 0);
    close(
      t.angles.reduce((x, y) => x + y),
      180,
    );
  }
  const m = one("SSA", [5, 3, 90]);
  check(m);
  close(m.sides[2], 4);
});

test("解三角形 · SSA 极小等边差、近直角与微小尺度不丢掉正根", () => {
  const m = one("SSA", [10, 10, 89.999999]);
  assert.equal(m.angles[2], 0.000002);
  close(m.sides[2], 20 * Math.sin(0.000001 * rad), 1e-14);
  const tangent = one("SSA", [0.000001, 0.000002, 30]);
  assert.equal(tangent.angles[1], 90);
  const { solutions } = solveTriangle("SSA", [99.999999, 100, 0.000001]);
  assert.equal(solutions.length, 2);
  close(solutions[1].sides[2], 0.000001, 1e-14);
  assert.ok(solutions[1].angles[2] > 0);
});

test("解三角形 · SSA 两侧差值接近浮点精度时也不把两解或无解当成相切", () => {
  // At 45° and 60° compare squared lengths in exact millionths.
  assert.equal(2n * 38613965n ** 2n - 54608393n ** 2n, 1n);
  assert.equal(4n * 44031786n ** 2n - 3n * 50843527n ** 2n, -3n);
  const two = solveTriangle("SSA", [38.613965, 54.608393, 45]);
  assert.equal(two.solutions.length, 2);
  const [first, second] = two.solutions;
  close(first.sides[2] - second.sides[2], Math.SQRT2 / 1e6, 2e-14);
  assert.ok(first.angles[1] < 90 && second.angles[1] > 90);
  assert.equal(solveTriangle("SSA", [44.031786, 50.843527, 60]).issue, "short");
  assert.equal(one("SSA", [38.613965, 77.22793, 30]).angles[1], 90);
});

test("解三角形 · SSA 角度极小时，长边与短边相差五千万倍仍满足内角和", () => {
  const { solutions } = solveTriangle("SSA", [0.000002, 100, 0.000001]);
  assert.equal(solutions.length, 2);
  for (const {
    angles: [a, b, c],
  } of solutions)
    close(a + b + c, 180, 1e-14);
});

test("解三角形 · 逐组用射线与圆的正交点数独立核对 SSA", () => {
  let cases = 0;
  for (const A of [1, 15, 30, 45, 60, 75, 89, 90, 91, 105, 120, 150, 179])
    for (let a = 1; a <= 16; a++)
      for (let b = 1; b <= 16; b++) {
        const u = b * Math.cos(A * rad),
          v = b * Math.sin(A * rad);
        const d = a * a - v * v;
        const roots =
          d < -1e-11
            ? []
            : Math.abs(d) < 1e-11
              ? [u]
              : [u + Math.sqrt(d), u - Math.sqrt(d)];
        const positive = roots.filter((x) => x > 1e-11);
        const { solutions } = solveTriangle("SSA", [a, b, A]);
        assert.equal(solutions.length, positive.length, [a, b, A].join(","));
        solutions.forEach((t, i) => {
          close(t.sides[2], positive[i]);
          check(t);
        });
        cases++;
      }
  assert.equal(cases, 3328);
});

test("解三角形 · 顶点平移、镜像与顺序变化保持几何量，垂足可在延长线上", () => {
  const p = [
    { x: 1, y: 2 },
    { x: 5, y: 2 },
    { x: -1, y: 5 },
  ];
  for (const sign of [1, -1]) {
    const m = fromVertices(p.map(({ x, y }) => ({ x: x + 8, y: y * sign })));
    check(m);
    assert.equal(m.area, 6);
    assert.ok(m.angles[0] > 90);
    assert.deepEqual(foot(m, 2), { x: 7, y: 2 * sign });
    check(fromVertices([m.points[1], m.points[0], m.points[2]]));
  }
  assert.equal(fromVertices([p[0], p[0], p[2]]), null);
  assert.equal(
    fromVertices([
      { x: 0.1, y: 0.2 },
      { x: 0.2, y: 0.4 },
      { x: 0.3, y: 0.6 },
    ]),
    null,
  );
  assert.ok(
    fromVertices([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1e-10 },
    ]),
  );
});

test("解三角形 · 编辑一边时沿用另两边未舍入的测量值，手动输入仍受原边界约束", () => {
  const keep = new Set([0, 1]);
  for (const sides of [
    [5366920120.010567, 5366920103.192906, 100],
    [1.20683e-7, 1e-6, 1e-6],
    [184.40673191, 97.67991903, 100],
  ]) {
    assert.equal(solveTriangle("SSS", sides).issue, "side");
    const result = solveTriangle("SSS", sides, keep);
    assert.equal(result.solutions.length, 1);
    const m = result.solutions[0];
    assert.deepEqual(m.sides, sides);
    close(
      m.angles.reduce((a, b) => a + b),
      180,
    );
    assert.ok(m.area > 0);
    close(m.area, (m.sides[2] * m.heights[2]) / 2);
    assert.equal(
      solveTriangle("SSS", [sides[0], sides[1], 100.000001], keep).issue,
      "side",
    );
  }
  assert.equal(solveTriangle("SSS", [0.1, 0.2, 0.3], keep).issue, "sides");
  assert.equal(solveTriangle("SSS", [0, 3, 4], keep).issue, "side");
  assert.equal(solveTriangle("SSA", [101, 10, 30], keep).issue, "side");
});

test("解三角形 · 各种已知条件拒绝零、负数、无效角、越界及非有限输入", () => {
  for (const [mode, keys] of Object.entries({
    SSS: "abc",
    SAS: "bcA",
    ASA: "AcB",
    AAS: "ABa",
    SSA: "abA",
  })) {
    for (let i = 0; i < 3; i++) {
      const angle = keys[i] === keys[i].toUpperCase();
      for (const n of [
        0,
        -1,
        NaN,
        Infinity,
        0.0000001,
        angle ? 180 : 100.000001,
      ]) {
        const data = [2, 3, 4];
        data[i] = n;
        const r = solveTriangle(mode, data);
        assert.equal(r.issue, angle ? "angle" : "side");
        assert.deepEqual(r.solutions, []);
      }
    }
  }
});

test("解三角形 · 定理代入随所选边和角变化，区分锐角、直角和钝角", async () => {
  const { identities, condition, solutionSteps, numberLabel, degree } =
    await import("../src/models/triangle-lesson.ts");
  for (const [angle, sign] of [
    [60, "<"],
    [90, "="],
    [120, ">"],
  ]) {
    const m = one("SAS", [6, 8, angle]);
    const info = identities(m, 0);
    assert.equal(info.comparison, "a² " + sign + " b² + c²");
    assert.match(info.area, /bc sin A/);
    assert.match(info.sine, /a \/ sin A/);
    if (angle === 90) {
      assert.match(info.reason, /勾股定理/);
      assert.match(info.height, /h ≈ 4.8，S ≈ 24/);
      assert.equal(info.substitution, "a ≈ 10，sin A ≈ 1");
      assert.equal(info.base, "以 a 为底，h = b sin C = c sin B");
      assert.equal(info.radius, "外接圆半径 R ≈ 5");
    }
    for (let i = 0; i < 3; i++)
      assert.ok(identities(m, i).area.includes("sin " + "ABC"[i]));
  }
  for (const [a, relation] of [
    [4, "a < h"],
    [5, "a = h"],
    [7, "h < a < b"],
    [10, "a ≥ b"],
  ]) {
    const v = [a, 10, 30],
      r = solveTriangle("SSA", v);
    assert.ok(condition("SSA", v, r).includes(relation));
    for (const m of r.solutions)
      assert.ok(solutionSteps("SSA", m)[2].includes(numberLabel(m.sides[2])));
  }
  assert.notEqual(numberLabel(1e-13, true), "0");
  assert.equal(degree(0.00034123, true), "3.41×10⁻⁴°");
  assert.equal(degree(0.0008176026585), "8.17603×10⁻⁴°");
  assert.notEqual(degree(179.999999, true), "180°");
});
