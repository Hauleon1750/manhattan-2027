import assert from "node:assert/strict";
import test from "node:test";
import { expLog, validBase } from "../src/math/exp-log.ts";
import { expLogGraph } from "../src/draw/exp-log.ts";

const bases = [
  0.000001, 0.1, 0.5, 0.999999, 1.000001, 1.1, 2, 10, 99.123456, 100,
];
function near(actual, expected, epsilon = 1e-12) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon * Math.max(1, Math.abs(expected)),
    actual + " ≠ " + expected,
  );
}

test("指数与对数 · 底数为正且不等于 1，真数为正", () => {
  for (const a of [-Infinity, -2, -0, 0, 1, Infinity, NaN]) {
    assert.equal(validBase(a), false);
    assert.throws(() => expLog(a), RangeError);
  }
  for (const a of bases) {
    assert.equal(validBase(a), true);
    for (const x of [-1, 0, -Infinity, NaN, Infinity])
      assert.throws(() => expLog(a).logarithm(x), RangeError);
  }
});

test("指数与对数 · 定点及交换坐标的对应点精确落在两条曲线上", () => {
  for (const a of bases) {
    const { exponential, logarithm } = expLog(a);
    assert.equal(exponential(0), 1);
    assert.equal(logarithm(1), 0);
    assert.equal(exponential(1), a);
    assert.equal(logarithm(a), 1);
    near(exponential(-1), 1 / a);
    near(logarithm(1 / a), -1, 2e-10);
  }
});

test("指数与对数 · 双向复合还原自变量，包括紧邻 1 的六位小数", () => {
  for (const a of bases) {
    const { exponential, logarithm } = expLog(a);
    for (let i = -80; i <= 80; i++) {
      const t = i / 10;
      const y = exponential(t);
      assert.ok(y > 0 && Number.isFinite(y));
      near(logarithm(y), t, 3e-10);
      if (t > 0) near(exponential(logarithm(t)), t);
    }
  }
});

test("指数与对数 · 两函数在各自定义域内同增同减，跨过 1 同时改变方向", () => {
  for (const a of bases) {
    const { increasing, exponential, logarithm } = expLog(a);
    assert.equal(increasing, a > 1);
    for (const f of [exponential, logarithm]) {
      for (const x of [0.1, 0.5, 1, 2, 3]) {
        assert.equal(Math.sign(f(x + 0.1) - f(x)), a > 1 ? 1 : -1);
      }
    }
    const direction = increasing ? -1 : 1;
    assert.ok(exponential(direction * 10) > 0);
    assert.ok(exponential(direction * 10) < exponential(direction));
    assert.ok(logarithm(0.000001) * direction > logarithm(0.1) * direction);
  }
});

function points(svg, type) {
  const path = svg.match(
    new RegExp('class="' + type + '-curve" d="([^"]+)"'),
  )[1];
  return path
    .slice(1)
    .split("L")
    .map((p) => p.split(" ").map(Number));
}

test("指数与对数 · 三种显示模式只绘制选中的曲线与辅助线", () => {
  for (const a of bases) {
    const model = expLog(a);
    const both = expLogGraph(310, model, "both");
    assert.match(both, /class="mirror-line"/);
    assert.match(both, /y = x/);
    assert.match(both, /互为反函数/);
    assert.equal(both.includes('class="moving-pair"'), a <= 4);
    for (const type of ["exp", "log"]) {
      const single = expLogGraph(310, model, type);
      assert.deepEqual(points(single, type), points(both, type));
      assert.ok(!single.includes(type === "exp" ? "log-curve" : "exp-curve"));
      assert.doesNotMatch(single, /mirror-line|moving-pair/);
      assert.ok(
        single.includes(type === "exp" ? "渐近线 y = 0" : "渐近线 x = 0"),
      );
    }
  }
});

test("指数与对数 · 每对折线顶点关于等比例对角线镜像，陡峭处弦差小于 0.2 像素", () => {
  for (const width of [242, 260, 298, 313, 378, 595]) {
    for (const a of [...bases, 0.25, 3.999999, 4, 4.000001]) {
      const svg = expLogGraph(width, expLog(a), "both", width === 242);
      assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
      const height = Number(svg.match(/viewBox="0 0 [\d.]+ ([\d.]+)"/)[1]);
      const cx = width / 2,
        cy = height / 2,
        unit = (cy - 10) / 4;
      const exp = points(svg, "exp"),
        log = points(svg, "log");
      assert.equal(exp.length, log.length);
      assert.ok(exp.some(([x, y]) => x === cx && y === cy - unit));
      if (a <= 4)
        assert.ok(exp.some(([x, y]) => x === cx + unit && y === cy - unit * a));
      assert.ok(exp.length < 256);
      for (const [i, [x, y]] of exp.entries()) {
        near(log[i][0] - cx, cy - y);
        near(cy - log[i][1], x - cx);
        const u = (x - cx) / unit;
        near((cy - y) / unit, a ** u);
        if (!i) continue;
        const [prevX, prevY] = exp[i - 1];
        assert.ok(x > prevX);
        for (const t of [0.25, 0.5, 0.75]) {
          const w = (prevX + (x - prevX) * t - cx) / unit;
          const error = cy - (prevY + (y - prevY) * t) - unit * a ** w;
          assert.ok(Math.abs(error) < 0.2, a + " " + w + " " + error);
        }
      }
      // Both ends of each curve must reach or pass the viewport boundary.
      for (const path of [exp, log]) {
        for (const [x, y] of [path[0], path.at(-1)])
          assert.ok(Math.min(x, y, width - x, height - y) < 1e-8);
      }
    }
  }
});
