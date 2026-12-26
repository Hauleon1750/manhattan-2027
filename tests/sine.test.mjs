import { initialView, sineGraph, sinePlane } from "../src/draw/sine.ts";
import assert from "node:assert/strict";
import test from "node:test";
import {
  defaults,
  sine,
  phaseInput,
  radianText,
  formulaTerms,
} from "../src/math/sine.ts";

const pi = Math.PI;
const near = (actual, expected) =>
  assert.ok(
    Math.abs(actual - expected) < 1e-11 * Math.max(Math.abs(expected), 1),
    actual + " ≠ " + expected,
  );

test("正弦型 · 初相和水平平移量分开，五点与默认例题一致", () => {
  const m = sine(defaults);
  assert.equal(formulaTerms(m).join(""), "y = 2sin(2x + π/2) + 1");
  assert.equal(m.amplitude, 2);
  assert.equal(m.period, pi);
  assert.equal(m.shift, -pi / 4);
  assert.deepEqual([m.minimum, m.maximum], [-1, 3]);
  assert.deepEqual(
    m.points.map((p) => radianText(p.x)),
    ["−π/4", "0", "π/4", "π/2", "3π/4"],
  );
  assert.deepEqual(
    m.points.map((p) => p.y),
    [1, 3, 1, -1, 1],
  );
  assert.equal(m.axis, 0);
});

test("正弦型 · 负角频率使横坐标递减，负系数使峰谷互换", () => {
  const m = sine([-3, -2, pi / 2, -4]);
  assert.equal(m.period, pi);
  assert.equal(m.amplitude, 3);
  assert.equal(m.shift, pi / 4);
  assert.deepEqual(
    m.points.map((p) => p.x),
    [pi / 4, 0, -pi / 4, -pi / 2, (-3 * pi) / 4],
  );
  assert.deepEqual(
    m.points.map((p) => p.y),
    [-4, -7, -4, -1, -4],
  );
  assert.equal(
    formulaTerms(sine([-1, -1, -pi / 6, 0])).join(""),
    "y = −sin(−x − π/6)",
  );
});

test("正弦型 · 由相位反解五点，所有轴两侧等值，周期恒正", () => {
  for (const a of [-100, -0.000001, 0.3, 1]) {
    for (const w of [-100, -0.125, 0.000001, 1, 2.333333]) {
      for (const phi of [-100, -pi / 3, 0, 0.000001, 100]) {
        const m = sine([a, w, phi, -0.1]);
        const f = (x) => a * Math.sin(w * x + phi) - 0.1;
        assert.ok(m.period > 0);
        near(w * m.shift + phi, 0);
        near(m.period * Math.abs(w), 2 * pi);
        m.points.forEach(({ x, y }, i) => {
          near(w * x + phi, (i * pi) / 2);
          near(y, f(x));
          near(f(x + m.period), y);
          near(y, f(2 * m.axis - x));
        });
        near(m.axis, m.points[1].x);
        near(m.points[4].x - m.points[0].x, Math.sign(w) * m.period);
      }
    }
  }
});

test("正弦型 · 六位小数的极值与抵消不引入尾数，不把微小非零系数当零", () => {
  const m = sine([-0.1, 1, 0, 0.2]);
  assert.deepEqual([m.minimum, m.maximum], [0.1, 0.3]);
  const tiny = sine([0.000001, -0.000001, -100, 99.999999]);
  assert.equal(tiny.shift, -1e8);
  assert.equal(tiny.maximum, 100);
  assert.equal(tiny.minimum, 99.999998);
  assert.equal(tiny.points.length, 5);
  const close = sine([1, 100, 1.570796, 0]);
  assert.ok(close.axis > 0 && close.axis < 1e-8);
  assert.notEqual(radianText(close.axis), "0");
});

test("正弦型 · A 为零或 ω 为零都没有最小正周期、唯一平移或五个相位点", () => {
  for (const [params, expected] of [
    [[0, 2, 1, -3], -3],
    [[0, 0, 0, 0], 0],
    [[2, 0, pi / 2, 1], 3],
    [[-3, 0, pi / 6, 0.5], -1],
    [[100, 0, -31 * pi, 0], 0],
    [[-2, 0, -pi / 2, -2], 0],
    [[2, 0, 3.141593, 1], 2 * Math.sin(3.141593) + 1],
  ]) {
    const m = sine(params);
    assert.equal(m.amplitude, 0);
    assert.equal(m.minimum, expected);
    assert.equal(m.maximum, expected);
    for (const v of [m.shift, m.period, m.axis]) assert.equal(v, null);
    assert.deepEqual(m.points, []);
  }
});

test("正弦型 · π 分数可往返，六位小数弧度保留原意，不执行表达式", () => {
  for (const [s, expected] of [
    ["π", pi],
    ["-pi/3", -pi / 3],
    ["+3π/2", (3 * pi) / 2],
    ["-5π/6", (-5 * pi) / 6],
    ["π/360", pi / 360],
  ]) {
    const phi = phaseInput(s);
    near(phi, expected);
    assert.equal(phaseInput(radianText(phi)), phi);
  }
  assert.equal(radianText(3.141593), "3.141593");
  assert.equal(radianText((2 * pi) / 3), "2π/3");
  for (const s of [
    "π/0",
    "3/4",
    "pi/361",
    "π/2+1",
    "sin(π)",
    "32π",
    "πx",
    "ππ",
    "",
  ]) {
    assert.equal(phaseInput(s), null);
  }
});

test("正弦型 · 拒绝越界、非有限值和超精度输入", () => {
  for (let i = 0; i < 4; i++) {
    for (const n of [100.000001, -101, Infinity, NaN, 1e-7]) {
      const params = [...defaults];
      params[i] = n;
      assert.throws(() => sine(params), RangeError);
    }
  }
});
test("正弦型绘图 · 两条曲线逐段对照解析值，覆盖负频率、小数和视野平移", () => {
  for (const params of [
    defaults,
    [-3, -1.25, pi / 6, -1],
    [0.000001, 100, -100, 99.999999],
    [0.2, 0.2, -1, 1.5],
  ]) {
    const m = sine(params);
    for (const width of [260, 313, 614]) {
      for (const base of [true, false]) {
        const view = { ...initialView, base };
        const plane = sinePlane(width, m, view);
        const { left, right, start, span, Y } = plane;
        const svg = sineGraph(width, m, view);
        for (const name of base ? ["image", "base"] : ["image"]) {
          const d = svg
            .split('class="' + name + '-curve" d="')[1]
            .split('"')[0];
          const nums = d.replace(/[MC]/g, " ").trim().split(/\s+/).map(Number);
          near(nums[0], left);
          near(nums.at(-2), right);
          for (let i = 0; i < nums.length - 2; i += 6) {
            const [x0, y0, x1, y1, x2, y2, x3, y3] = nums.slice(i, i + 8);
            assert.ok(x0 < x1 && x1 < x2 && x2 < x3);
            for (let j = 0; j <= 8; j++) {
              const t = j / 8,
                u = 1 - t;
              const x =
                start + (span * (x0 + (x3 - x0) * t - left)) / (right - left);
              const y =
                u ** 3 * y0 +
                3 * u * u * t * y1 +
                3 * u * t * t * y2 +
                t ** 3 * y3;
              const f =
                name === "base"
                  ? Math.sin(x)
                  : m.a * Math.sin(m.omega * x + m.phi) + m.k;
              assert.ok(Math.abs(y - Y(f)) < 0.012, "曲线偏差大于 0.012 像素");
            }
          }
        }
      }
    }
  }
});

test("正弦型绘图 · 五点投影与高亮准确，微小频率限制绘图量且不伪造原函数", () => {
  for (const params of [
    defaults,
    [-2, -0.000001, 100, -100],
    [100, -100, -100, 100],
    [1, 0.000001, -pi / 2, 0],
  ]) {
    const m = sine(params);
    const view = { ...initialView, selected: 3 };
    const { left, right, top, bottom, X, Y, dense } = sinePlane(260, m, view);
    const svg = sineGraph(260, m, view);
    const matches = [
      ...svg.matchAll(
        /class="sine-point( selected)?"><circle cx="([^"]+)" cy="([^"]+)"/g,
      ),
    ];
    assert.equal(matches.length, 5);
    for (const [i, p] of m.points.entries()) {
      assert.equal(!!matches[i][1], i === 3);
      near(+matches[i][2], X(p.x));
      near(+matches[i][3], Y(p.y));
      assert.ok(
        X(p.x) >= left + 12 &&
          X(p.x) <= right - 12 &&
          Y(p.y) >= top - 1e-7 &&
          Y(p.y) <= bottom + 1e-7,
      );
    }
    assert.equal(dense, Math.abs(m.omega) === 0.000001);
    assert.equal(svg.includes('class="base-band"'), dense);
    assert.equal(svg.includes('class="base-curve"'), !dense);
    assert.ok(svg.length < 18000);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
  }
});

test("正弦型绘图 · 常函数画水平线，重合曲线保留虚实线，隐藏曲线移除相应标记", () => {
  const m = sine([1, 1, 0, 0]);
  const both = sineGraph(313, m);
  const paths = [...both.matchAll(/class="(?:image|base)-curve" d="([^"]+)"/g)];
  assert.equal(paths[0][1], paths[1][1]);
  assert.match(both, /base-curve[^>]+stroke-dasharray/);
  for (const base of [true, false]) {
    const hidden = sineGraph(313, m, { base, image: false, selected: 0 });
    assert.doesNotMatch(hidden, /image-curve|sine-point/);
    assert.equal(hidden.includes("base-curve"), base);
    for (const params of [
      [0, 2, -1, 1],
      [2, 0, pi / 2, 1],
      [1, 0, 0, 0],
    ]) {
      const constant = sineGraph(313, sine(params), {
        base,
        image: true,
        selected: 0,
      });
      assert.match(constant, /image-curve" d="M[\d.]+ [\d.]+ H[\d.]+"/);
      assert.doesNotMatch(constant, /sine-point|NaN|Infinity/);
    }
  }
});
