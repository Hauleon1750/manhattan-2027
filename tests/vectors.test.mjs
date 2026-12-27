import assert from "node:assert/strict";
import test from "node:test";
import {
  v,
  measure,
  unitVector,
  relation,
  combination,
  decompose,
  solveVectors,
  validInput,
  determinant,
} from "../src/math/vectors.ts";

const zero = v(0, 0),
  a = v(3, 1),
  b = v(-1, 2);
const withMode = (mode, values = [3, 1, -1, 2, 2, -1, 5, 4]) =>
  solveVectors(mode, values);
const near = (x, y) =>
  assert.ok(Math.abs(x - y) < 1e-10 * Math.max(1, Math.abs(y)), x + " ≠ " + y);

test("平面向量 · 模、轴向、四象限和有向分量", () => {
  for (const [x, y, deg] of [
    [1, 0, 0],
    [0, 2, 90],
    [-3, 0, 180],
    [0, -1, 270],
    [1, 1, 45],
    [-1, 1, 135],
    [-1, -1, 225],
    [1, -1, 315],
  ]) {
    const m = measure(v(x, y));
    near(m.direction, deg);
    near(m.norm, Math.sqrt(x * x + y * y));
    assert.deepEqual(m.signs, [Math.sign(x), Math.sign(y)]);
  }
  assert.equal(measure(v(-3, 4)).norm, 5);
  assert.equal(measure(v(100, -0.000001)).direction < 360, true);
});

test("平面向量 · 零向量的方向与单位化均无定义，正负零统一", () => {
  assert.deepEqual(v(-0, -0), zero);
  assert.deepEqual(measure(zero), { norm: 0, direction: null, signs: [0, 0] });
  assert.equal(unitVector(zero), null);
  assert.equal(withMode("unit", [0, 0, -1, 2, 1, -1, 0, 0]).c, null);
  assert.deepEqual(withMode("scale", [0, 0, 0, 0, -100, 0, 0, 0]).c, zero);
});

test("平面向量 · 同向单位向量保留象限，包括最小非零输入", () => {
  assert.deepEqual(unitVector(v(-3, 4)), v(-0.6, 0.8));
  for (const p of [
    v(0, -0.000001),
    v(-0.000001, 0.000001),
    v(100, -100),
    v(-34.123456, -7),
  ]) {
    const u = unitVector(p);
    near(measure(u).norm, 1);
    near(measure(u).direction, measure(p).direction);
  }
});

test("平面向量 · 加减法与有向线段的起终点", () => {
  const plus = withMode("add"),
    minus = withMode("subtract");
  assert.deepEqual(plus.c, v(2, 3));
  assert.deepEqual(minus.c, v(4, -1));
  assert.deepEqual(minus.second, v(1, -2));
  assert.deepEqual(
    withMode("add", [0.1, -0.3, 0.2, 0.3, 0, 0, 0, 0]).c,
    v(0.3, 0),
  );
  assert.deepEqual(
    withMode("subtract", [0.1, 0.7, 0.1, 0.7, 0, 0, 0, 0]).c,
    zero,
  );
});

test("平面向量 · 负数数乘反向，零倍数归零，模随绝对值变化", () => {
  for (const k of [-100, -1.5, -0.000001, 0, 0.5, 1, 100]) {
    const p = withMode("scale", [3, 4, 1, 2, k, 0, 0, 0]).c;
    near(measure(p).norm, 5 * Math.abs(k));
    if (!k) assert.deepEqual(p, zero);
    else
      near(
        measure(p).direction,
        measure(v(3, 4)).direction + (k < 0 ? 180 : 0),
      );
  }
});

test("平面向量 · 平移只改变起点和终点，不改变向量", () => {
  const m = withMode("translate");
  assert.deepEqual(m.destination, v(2, 3));
  assert.deepEqual(m.c, a);
  assert.deepEqual(
    withMode("translate", [0, 0, 100, -100, 2, 3, 0, 0]).destination,
    v(100, -100),
  );
});

test("平面向量 · 相等、相反、同向、反向及零向量的共线约定", () => {
  for (const [p, q, key] of [
    [a, a, "equal"],
    [a, v(-3, -1), "opposite"],
    [a, v(6, 2), "same"],
    [a, v(-6, -2), "reverse"],
    [v(0, 1), v(0, -2), "reverse"],
    [v(-4, 0), v(-2, 0), "same"],
    [a, b, "independent"],
    [zero, b, "oneZero"],
    [a, zero, "oneZero"],
    [zero, zero, "bothZero"],
  ]) {
    const r = relation(p, q);
    assert.equal(r.kind, key);
    assert.equal(r.collinear, key !== "independent");
  }
});

test("平面向量 · 共线使用六位小数的整数乘积，极小非零差也能识别", () => {
  assert.equal(determinant(v(0.1, 0.3), v(0.3, 0.9)), 0n);
  const p = v(100, 99.999999),
    q = v(99.999999, 99.999998);
  assert.equal(determinant(p, q), -1n);
  assert.equal(relation(p, q).collinear, false);
  assert.equal(combination(p, q, 99.999998, -99.999999).c.x, -1e-12);
});

test("平面向量 · 线性组合保留负系数、消去和坐标极值", () => {
  const m = withMode("combine");
  assert.deepEqual(m.first, v(6, 2));
  assert.deepEqual(m.second, v(1, -2));
  assert.deepEqual(m.c, v(7, 0));
  assert.deepEqual(combination(a, v(-6, -2), 2, 1).c, zero);
  assert.deepEqual(
    combination(v(-100, 100), v(100, -100), -100, 100).c,
    v(20000, -20000),
  );
  assert.deepEqual(
    combination(v(0.000001, -0.000001), b, 0.000001, 0).c,
    v(1e-12, -1e-12),
  );
});

test("平面向量 · 基底不共线时唯一分解并约分，交换基底时交换系数", () => {
  for (const [p, q, s, t] of [
    [a, b, 2, 1],
    [b, a, 1, 2],
  ]) {
    const d = decompose(p, q, v(5, 4));
    assert.equal(d.kind, "unique");
    assert.equal(d.lambda.value, s);
    assert.equal(d.mu.value, t);
  }
  const d = decompose(v(-3, 0), v(0, 6), v(1, -2));
  assert.deepEqual(d.lambda, { num: -1n, den: 3n, value: -1 / 3 });
  assert.deepEqual(d.lambda, d.mu);
  const r = withMode("decompose");
  assert.deepEqual(r.first, v(6, 2));
  assert.deepEqual(r.second, b);
  assert.deepEqual(r.c, v(5, 4));
});

test("平面向量 · 共线时区分无解与无穷多解，两个零向量单独判断", () => {
  for (const [p, q] of [
    [a, a],
    [a, v(-6, -2)],
    [zero, a],
    [a, zero],
  ]) {
    assert.equal(decompose(p, q, b).kind, "none");
    assert.equal(decompose(p, q, zero).kind, "many");
    assert.equal(decompose(p, q, v(-3, -1)).kind, "many");
  }
  assert.equal(decompose(zero, zero, zero).kind, "many");
  assert.equal(decompose(zero, zero, a).kind, "none");
  assert.equal(decompose(a, b, zero).kind, "unique");
});

test("平面向量 · 接近共线时目标坐标不由舍入后的系数反算", () => {
  const r = withMode(
    "decompose",
    [100, 99.999999, 99.999999, 99.999998, 1, 1, 100, -100],
  );
  assert.equal(r.basis.kind, "unique");
  assert.deepEqual(r.c, v(100, -100));
  assert.ok(Math.abs(r.basis.lambda.value) > 1e15);
  assert.ok(Number.isFinite(r.first.x) && Number.isFinite(r.second.y));
});

test("平面向量 · 穷举小整数的组合与逆向分解，验证共线和双向还原", () => {
  const grid = [];
  for (let x = -2; x <= 2; x++)
    for (let y = -2; y <= 2; y++) grid.push(v(x, y));
  let n = 0;
  for (const p of grid)
    for (const q of grid)
      for (const l of [-2, 0, 1, 3])
        for (const m of [-3, 0, 2]) {
          const t = v(l * p.x + m * q.x, l * p.y + m * q.y);
          assert.deepEqual(combination(p, q, l, m).c, t);
          const d = decompose(p, q, t);
          if (p.x * q.y === p.y * q.x) assert.equal(d.kind, "many");
          else {
            assert.equal(d.kind, "unique");
            assert.equal(d.lambda.value, l);
            assert.equal(d.mu.value, m);
          }
          n++;
        }
  assert.equal(n, 7500);
});

test("平面向量 · 输入限制、非有限值与错误项数", () => {
  for (const x of [0, 0.000001, -100, 99.999999, 100]) assert.ok(validInput(x));
  for (const x of [-100.000001, 100.01, 1e-7, NaN, Infinity, -Infinity]) {
    assert.equal(validInput(x), false);
    assert.throws(() => withMode("add", [0, 1, x, 0, 0, 0, 0, 0]), RangeError);
  }
  assert.throws(() => withMode("combine", [1, 2]), RangeError);
});
test("平面向量 · 方向角逼近整周时不越界，非零分量和极小差不显示为零", async () => {
  const { numberText, directionText, signedComponents, productText } =
    await import("../src/models/vector-lesson.ts");
  const p = v(9999, -1e-12);
  assert.ok(measure(p).direction < 360);
  assert.equal(directionText(p), "略小于 360°");
  assert.equal(directionText(zero), "方向未定");
  assert.equal(directionText(v(1, 1)), "45°");
  assert.equal(numberText(-0), "0");
  assert.equal(numberText(-99.999999), "−99.999999");
  assert.equal(numberText(1e-12, true), "1×10⁻¹²");
  assert.equal(productText(-1n), "−0.000000000001");
  assert.equal(productText(-1000_000_000_000n), "−1");
  assert.equal(productText(0n), "0");
  assert.equal(productText(20000_000_000_000_000n), "20000");
  assert.equal(signedComponents(v(-2, 0)), "横负向左 · 纵为零");
  assert.equal(signedComponents(v(0, 1)), "横为零 · 纵正向上");
});

test("平面向量 · 推导匹配作图与退化条件，唯一分解保留有理数", async () => {
  const { steps, describeBasis, describeRelation, fractionText } =
    await import("../src/models/vector-lesson.ts");
  assert.match(steps(withMode("add"), "triangle")[0], /首尾/);
  assert.match(
    steps(withMode("subtract"), "triangle")[0],
    /从 b 的终点指向 a 的终点/,
  );
  assert.match(steps(withMode("subtract"), "parallel")[0], /−b/);
  assert.match(
    steps(withMode("scale", [1, 1, 0, 1, -3, 1, 0, 0]), "triangle")[0],
    /反向/,
  );
  assert.match(
    steps(withMode("translate"), "triangle").join(" "),
    /Q = \(2, 3\)/,
  );
  assert.match(
    steps(withMode("combine"), "triangle")[1],
    /2 × 3 \+ \(−1\) × \(−1\) = 7/,
  );
  assert.match(
    steps(withMode("unit", Array(8).fill(0)), "triangle")[0],
    /不能单位化/,
  );
  for (const [values, word] of [
    [[3, 0, 0, 3, 0, 0, -1, 0], "唯一"],
    [[0, 0, 0, 1, 0, 0, 1, 1], "无解"],
    [[0, 0, 0, 0, 0, 0, 0, 0], "无穷多"],
  ]) {
    const r = withMode("decompose", values);
    assert.ok(describeBasis(r).includes(word));
    if (r.basis.kind === "unique")
      assert.equal(fractionText(r.basis.lambda), "−1/3");
    if (r.rel.kind === "bothZero")
      assert.match(describeRelation(r), /相等.*相反/);
  }
});
test("平面向量 · 共线且可表示时给出一组可核验的精确系数", () => {
  for (const [p, q, t, l, m] of [
    [v(2, -1), v(-6, 3), v(4, -2), 2, 0],
    [zero, v(0, -3), v(0, 1), 0, -1 / 3],
    [v(0, -0.000001), zero, v(0, 100), -1e8, 0],
    [zero, zero, zero, 0, 0],
  ]) {
    const d = decompose(p, q, t);
    assert.equal(d.kind, "many");
    assert.equal(d.lambda.value, l);
    assert.equal(d.mu.value, m);
    for (const k of ["x", "y"])
      near(d.lambda.value * p[k] + d.mu.value * q[k], t[k]);
  }
});
