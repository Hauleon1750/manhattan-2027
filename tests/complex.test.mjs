import test from "node:test";
import assert from "node:assert/strict";
import { v } from "../src/math/vectors.ts";
import {
  solveComplex,
  iPower,
  classify,
  locationOf,
} from "../src/math/complex.ts";

const close = (x, y, tol = 1e-12) =>
  assert.ok(
    Math.abs(x - y) <= tol * Math.max(1, Math.abs(x), Math.abs(y)),
    x + " ≠ " + y,
  );

test("复数 · 零、非零实数、纯虚数和其余虚数按原分量区分", () => {
  for (const [a, b, kind] of [
    [-0, 0, "zero"],
    [1, 0, "real"],
    [-0.000001, -0, "real"],
    [0, 1, "pure"],
    [0, -0.000001, "pure"],
    [0.000001, -100, "imaginary"],
    [-100, 0.000001, "imaginary"],
  ])
    assert.equal(classify(v(a, b)), kind);
  const m = solveComplex("conjugate", [-0, 0, -0, -0]);
  assert.deepEqual(m.c, v(0, 0));
  assert.equal(m.first.square, 0n);
  assert.equal(m.first.modulus, 0);
});

test("复数 · 四象限、两轴正负半轴和原点", () => {
  for (const [x, y, place] of [
    [1, 2, "第一象限"],
    [-1, 2, "第二象限"],
    [-1, -2, "第三象限"],
    [1, -2, "第四象限"],
    [1, 0, "正实轴"],
    [-1, 0, "负实轴"],
    [0, 1, "正虚轴"],
    [0, -1, "负虚轴"],
    [0, 0, "原点"],
  ])
    assert.equal(locationOf(v(x, y)), place);
});

test("复数 · 相等必须同时满足实部和虚部相等，模相等不充分", () => {
  for (const [x, y, r, i] of [
    [3, -4, true, true],
    [3, 4, true, false],
    [-3, -4, false, true],
    [3.000001, -4.000001, false, false],
  ]) {
    const m = solveComplex("subtract", [3, -4, x, y]);
    assert.equal(m.sameReal, r);
    assert.equal(m.sameImag, i);
    assert.equal(m.equal, r && i);
    assert.equal(m.equal, m.c.x === 0 && m.c.y === 0);
  }
  assert.ok(solveComplex("add", [0, -0, -0, 0]).equal);
});

test("复数 · 加减法合并同类项，十进制相消不残留假虚部", () => {
  assert.deepEqual(solveComplex("add", [0.1, -0.7, 0.2, 0.7]).c, v(0.3, 0));
  assert.deepEqual(
    solveComplex("subtract", [0.3, 0.1, 0.2, 0.3]).c,
    v(0.1, -0.2),
  );
  assert.deepEqual(
    solveComplex("subtract", [-100, -100, 100, 100]).c,
    v(-200, -200),
  );
  assert.deepEqual(solveComplex("add", [3, 1, -1, 2]).c, v(2, 3));
});

test("复数 · 乘法使用 i² = −1，保留极小非零分量与极值", () => {
  for (const [values, want] of [
    [[0, 1, 0, 1], v(-1, 0)],
    [[3, 1, -1, 2], v(-5, 5)],
    [[1, -2, -3, -4], v(-11, 2)],
    [[-100, -100, 100, -100], v(-20000, 0)],
    [[0.000001, 0, 0, -0.000001], v(0, -1e-12)],
  ])
    assert.deepEqual(solveComplex("multiply", values).c, want);
  const m = solveComplex("multiply", [100, 99.999999, 99.999998, 99.999999]);
  assert.equal(m.exact.re, -1n);
  assert.equal(m.c.x, -1e-12);
  assert.equal(locationOf(m.c), "第二象限");
  assert.equal(classify(m.c), "imaginary");
});

test("复数 · 共轭对称、共轭的共轭和模平方，允许选择任一原数", () => {
  const values = [3, -4, 0, 2];
  const m = solveComplex("conjugate", values);
  assert.deepEqual(m.c, v(3, 4));
  assert.equal(m.first.modulus, 5);
  assert.equal(m.first.square, 25000000000000n);
  assert.deepEqual(solveComplex("conjugate", [3, 4, 0, 0]).c, m.a);
  assert.deepEqual(solveComplex("conjugate", values, "b").c, v(0, -2));
  assert.deepEqual(solveComplex("multiply", [3, -4, 3, 4]).c, v(25, 0));
  assert.deepEqual(solveComplex("conjugate", [-3, 0, 1, 1]).c, v(-3, 0));
});

test("复数 · 除法的分母实数化与带符号的精确分数", () => {
  const m = solveComplex("divide", [3, 2, 1, -1]);
  assert.deepEqual(m.second.conjugate, v(1, 1));
  assert.deepEqual(m.exact, {
    re: 1000000000000n,
    im: 5000000000000n,
    den: 2000000000000n,
  });
  assert.deepEqual(m.c, v(0.5, 2.5));
  assert.deepEqual(solveComplex("divide", [3, 1, -1, 2]).c, v(-1 / 5, -7 / 5));
  assert.deepEqual(solveComplex("divide", [1, -2, 0, 1]).c, v(-2, -1));
  assert.deepEqual(solveComplex("divide", [0, 0, 1, 2]).c, v(0, 0));
  assert.deepEqual(solveComplex("divide", [1, 0, 3, 0]).c, v(1 / 3, 0));
});

test("复数 · 除数为零（含 0 ÷ 0）才停算，乘零正常", () => {
  for (const values of [
    [0, 0, 0, 0],
    [3, 4, 0, -0],
  ]) {
    const q = solveComplex("divide", values);
    assert.equal(q.exact, null);
    assert.equal(q.c, null);
    assert.equal(q.rotation, null);
    assert.deepEqual(solveComplex("multiply", values).c, v(0, 0));
  }
  const tiny = solveComplex("divide", [100, -100, 0.000001, 0]);
  assert.equal(tiny.exact.den, 1n);
  assert.deepEqual(tiny.c, v(1e8, -1e8));
  assert.equal(tiny.rotation.scale, 1e6);
  assert.deepEqual(
    solveComplex("divide", [0.000001, 0, 0, 0.000001]).c,
    v(0, -1),
  );
});

test("复数 · 除法的相消边界由整数乘积确定", () => {
  const q = solveComplex("divide", [100, 99.999999, 99.999999, 99.999998]);
  assert.equal(q.exact.im, 1n);
  assert.ok(q.c.y > 0 && q.c.y < 1e-15);
  assert.equal(classify(q.c), "imaginary");
  const z = solveComplex("divide", [100, -99.999999, 100, -99.999999]);
  assert.deepEqual(z.c, v(1, 0));
});

test("复数 · 旋转保留方向，模按乘数缩放，除法逆向", () => {
  for (const [x, y, deg, scale] of [
    [1, 0, 0, 1],
    [0, 2, 90, 2],
    [-1, 0, 180, 1],
    [0, -3, -90, 3],
    [1, -1, -45, Math.SQRT2],
  ]) {
    const p = solveComplex("multiply", [3, 4, x, y]);
    const q = solveComplex("divide", [3, 4, x, y]);
    close(p.rotation.degrees, deg);
    close(q.rotation.degrees, -deg);
    close(p.rotation.scale, scale);
    close(q.rotation.scale, 1 / scale);
    close(Math.hypot(p.c.x, p.c.y), 5 * scale);
    close(Math.hypot(q.c.x, q.c.y), 5 / scale);
  }
  assert.equal(solveComplex("multiply", [3, 2, 0, 0]).rotation, null);
  assert.deepEqual(solveComplex("multiply", [0, 0, 0, 2]).c, v(0, 0));
});

test("复数 · i 的四次循环、0 次幂、大指数与四分之一转", () => {
  const cycle = [v(1, 0), v(0, 1), v(-1, 0), v(0, -1)];
  for (const n of [0, 1, 2, 3, 4, 5, 100, 2027, 999999]) {
    const m = iPower(n);
    assert.equal(m.remainder, n % 4);
    assert.equal(m.cycles, Math.floor(n / 4));
    assert.deepEqual(m.value, cycle[n % 4]);
    const p = solveComplex("power", [2, -3, 0, 1], "a", n);
    assert.deepEqual(p.c, [v(2, -3), v(3, 2), v(-2, 3), v(-3, -2)][n % 4]);
    assert.equal(p.rotation.scale, 1);
  }
  assert.deepEqual(solveComplex("power", [2, -3, 0, 1], "b", 2027).c, v(1, 0));
});

test("复数 · 非法输入和越界值在计算前拒绝", () => {
  for (const n of [NaN, Infinity, -100.000001, 100.000001, 1e-7])
    assert.throws(() => solveComplex("add", [0, n, 1, 2]), RangeError);
  for (const n of [-1, 2.5, NaN, Infinity, 1000000])
    assert.throws(() => iPower(n), RangeError);
  assert.throws(() => solveComplex("add", [1, 2, 3]), RangeError);
  assert.throws(() => solveComplex("other", [1, 2, 3, 4]), RangeError);
});
// This oracle checks each candidate by multiplication and squared distances.
// It never calls the solver to calculate a reference quotient or modulus.
test("复数 · 穷举 6561 组整数，用商乘除数、模平方与平行四边形恒等式反验", () => {
  let count = 0;
  for (let x = -4; x <= 4; x++)
    for (let y = -4; y <= 4; y++)
      for (let u = -4; u <= 4; u++)
        for (let w = -4; w <= 4; w++) {
          const inputs = [x, y, u, w];
          const p = solveComplex("multiply", inputs),
            q = solveComplex("divide", inputs);
          const sum = solveComplex("add", inputs).c,
            diff = solveComplex("subtract", inputs).c;
          const a = x * x + y * y,
            b = u * u + w * w;
          assert.equal(p.c.x ** 2 + p.c.y ** 2, a * b);
          assert.equal(
            sum.x ** 2 + sum.y ** 2 + diff.x ** 2 + diff.y ** 2,
            2 * (a + b),
          );
          if (b) {
            close(q.c.x * u - q.c.y * w, x);
            close(q.c.x * w + q.c.y * u, y);
            close((q.c.x ** 2 + q.c.y ** 2) * b, a);
            const { re, im, den } = q.exact;
            assert.equal(re * BigInt(u) - im * BigInt(w), den * BigInt(x));
            assert.equal(re * BigInt(w) + im * BigInt(u), den * BigInt(y));
          } else assert.equal(q.c, null);
          count++;
        }
  assert.equal(count, 6561);
});

test("复数 · 4000 组六位小数用独立的角度与长度计算核对乘除法", () => {
  let seed = 2027;
  const sample = () =>
    (((seed = (seed * 16807) % 2147483647) % 200000001) - 100000000) / 1e6;
  for (let i = 0; i < 4000; i++) {
    const [a, b, c, d] = [
      sample(),
      sample(),
      sample(),
      i % 4 ? sample() : 0.000001,
    ];
    const r = Math.hypot(a, b),
      s = Math.hypot(c, d);
    const alpha = Math.atan2(b, a),
      beta = Math.atan2(d, c);
    for (const [op, norm, theta] of [
      ["multiply", r * s, alpha + beta],
      ["divide", r / s, alpha - beta],
    ]) {
      const z = solveComplex(op, [a, b, c, d]).c;
      const error = Math.hypot(
        z.x - norm * Math.cos(theta),
        z.y - norm * Math.sin(theta),
      );
      assert.ok(error < 5e-15 * norm);
    }
  }
});
