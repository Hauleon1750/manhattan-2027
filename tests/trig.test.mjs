import assert from "node:assert/strict";
import test from "node:test";
import { circleGraph, waveGraph, wavePlane } from "../src/draw/trig.ts";
import {
  angleText,
  parseAngle,
  trig,
  unwrap,
  period,
  valueLabel,
} from "../src/math/trig.ts";

const near = (a, b, tol = 1e-12) =>
  assert.ok(Math.abs(a - b) <= tol, a + " ≠ " + b);

test("单位圆 · 度数、十进制弧度与带 π 的精确分数，拒绝残缺或越界输入", () => {
  for (const [s, unit, angle] of [
    ["−450°", "deg", -450],
    ["+3600", "deg", 3600],
    ["-0,125", "deg", -0.125],
    ["−3π/4", "rad", -135],
    ["pi / 2", "rad", 90],
    ["2π", "rad", 360],
    ["0.5π", "rad", 90],
    ["π/7", "rad", 180 / 7],
    ["-20π", "rad", -3600],
    ["1.5", "rad", 270 / Math.PI],
    ["0", "rad", 0],
  ]) {
    const parsed = parseAngle(s, unit);
    assert.notEqual(parsed, null);
    near(parsed, angle);
  }
  for (const s of [
    "1 2",
    "",
    "+",
    "0/0",
    "1e3",
    "NaN",
    "Infinity",
    "1.2345678901",
    "<img>",
    "π/0",
    "π/361",
    "π//2",
    "ππ",
    "21π",
    "π/",
    "3600.1",
    "-3610",
  ])
    assert.equal(parseAngle(s, "rad"), null, s);
  for (const s of ["π", "3600.1", "−3601", "90rad", "3.1415926535", "°"])
    assert.equal(parseAngle(s, "deg"), null, s);
});
test("单位圆 · 弧度约分、正负角和整圈数均保留，单位切换不把小角舍入为零", () => {
  for (const [degrees, text] of [
    [0, "0"],
    [-90, "−π/2"],
    [180, "π"],
    [-180, "−π"],
    [390, "13π/6"],
    [-1080, "−6π"],
    [180 / 7, "π/7"],
    [3600, "20π"],
  ]) {
    assert.equal(angleText(degrees, "rad").text, text);
    assert.equal(parseAngle(text, "rad"), degrees);
  }
  assert.equal(angleText(0.000001, "rad").exact, false);
  assert.notEqual(angleText(0.000001, "rad").text, "0");
  assert.equal(angleText(-0, "deg").text, "0°");
  assert.equal(angleText(parseAngle("1.5", "rad"), "rad").exact, true);
});
test("单位圆 · 换算显示的弧度可再次输入，不会越界或跳到极点另一侧", () => {
  for (const d of [
    -3599.999999999, 3599.999999999, 89.999999999, -89.999999999, 0.000000001,
    -0.000000001,
  ]) {
    const label = angleText(d, "rad");
    assert.equal(label.exact, true);
    assert.equal(parseAngle(label.text, "rad"), d);
  }
  for (let pole = -3510; pole <= 3510; pole += 180)
    for (const step of [-1e-9, 1e-9, -1e-8, 1e-8]) {
      const d = pole + step;
      const actual = parseAngle(angleText(d, "rad").text, "rad");
      assert.notEqual(actual, null);
      assert.equal(Math.sign(trig(actual).tan), Math.sign(trig(d).tan));
    }
});

test("单位圆 · 小数倍 π 在极点两侧换算和复填，不能把非零偏角舍入到坐标轴", () => {
  for (const quarter of [-39, -5, -1, 0, 1, 5, 39]) {
    for (const side of [-1, 1]) {
      const p = (quarter * 180e9 + side) / 1e9;
      const input = p.toFixed(9) + "π/360";
      const d = parseAngle(input, "rad");
      assert.notEqual(d, null);
      const rad = angleText(d, "rad");
      assert.equal(parseAngle(rad.text, "rad"), d, input + " → " + rad.text);
      assert.equal(rad.exact, true);
      const deg = angleText(d, "deg");
      assert.equal(deg.exact, false);
      const degrees = parseAngle(deg.text, "deg");
      assert.notEqual(degrees, null);
      assert.equal(Math.sign(degrees - 90 * quarter), side);
      const value = trig(d);
      assert.notEqual(value.tan, null);
      assert.equal(Math.sign(value.tan), quarter ? -side : side);
      assert.equal(trig(degrees).location, value.location);
    }
  }
});

test("单位圆 · 长度检查针对完整原文，允许带符号的长分数并拒绝超长输入", () => {
  const full = "-7199.999999999pi/360";
  const spaced = "-7199.999999999 pi / 360";
  assert.equal(parseAngle(full, "rad"), -3599.9999999995);
  assert.equal(parseAngle(spaced, "rad"), -3599.9999999995);
  assert.equal(parseAngle(spaced + " ", "rad"), null);
  for (const bad of [
    full + "x",
    "0".repeat(100) + "π/2",
    " ".repeat(100) + "1",
  ])
    assert.equal(parseAngle(bad, "rad"), null);
  assert.equal(parseAngle("0".repeat(100) + "90", "deg"), null);
});

test("单位圆 · 在正切极点两侧加减一周，偏角、正切与弧度回填不变", () => {
  for (const q of [1, 7, 45, 179, 180, 359, 360]) {
    for (const side of [-1, 1]) {
      const angleAt = (turns) =>
        parseAngle(
          ((0.5 + turns * 2) * q + side / 1e9).toFixed(9) + "π/" + q,
          "rad",
        );
      const start = angleAt(0);
      const initial = trig(start);
      near(initial.tan * Math.tan((side * Math.PI) / (q * 1e9)), -1);
      for (const direction of [-1, 1]) {
        let m = initial;
        for (let i = 1; i <= 9; i++) {
          m = trig(m.initial, m.turns + direction);
          const d = m.degrees;
          assert.equal(d, angleAt(i * direction));
          assert.equal(m.tan, initial.tan);
          assert.equal(m.normalized, initial.normalized);
          assert.equal(parseAngle(angleText(d, "rad").text, "rad"), d);
        }
        for (let i = 1; i <= 9; i++) m = trig(m.initial, m.turns - direction);
        assert.deepEqual(m, initial);
      }
    }
  }
});

test("单位圆 · 十进制弧度极接近坐标轴时，整数圈平移保留原偏角", () => {
  // Reference values use the exact decimal input and 50 digits of π.
  for (const [s, tangent] of [
    ["15.707963268", 5.103380768678308e-11],
    ["21.991148575", -1.2855266923850367e-10],
    ["39.269908170", -7837941516.239115],
    ["39.269908171", -886851480.2725762],
    ["54.977871438", -5598529654.456511],
    ["61.261056745", 1032897771776.2863],
  ]) {
    const d = parseAngle(s, "rad");
    const m = trig(d);
    near(m.tan / tangent, 1);
    near(trig(-d).tan / tangent, -1);
    assert.equal(parseAngle(angleText(d, "rad").text, "rad"), d);
    const turned = trig(d, -1);
    assert.equal(turned.degrees, d - 360);
    assert.equal(turned.tan, m.tan);
    assert.equal(turned.normalized, m.normalized);
  }
  const turned = trig(parseAngle("-26.703537556", "rad"), 14);
  const label = angleText(turned.degrees, "rad");
  assert.equal(label.exact, false);
  const reentered = trig(parseAngle(label.text, "rad"));
  assert.equal(reentered.location, turned.location);
  near(reentered.tan / turned.tan, 1, 0.01);
});

test("单位圆 · 所有坐标轴上准确取零，只有奇数倍 π/2 的正切无定义", () => {
  const axes = [
    [1, 0, 0, "x 轴正半轴"],
    [0, 1, null, "y 轴正半轴"],
    [-1, 0, 0, "x 轴负半轴"],
    [0, -1, null, "y 轴负半轴"],
  ];
  for (let i = -40; i <= 40; i++) {
    const t = trig(90 * i);
    assert.deepEqual([t.cos, t.sin, t.tan, t.location], axes[(i + 40) % 4]);
    assert.equal(t.tan === null, i % 2 !== 0);
    assert.ok(!Object.is(t.normalized, -0));
  }
  for (const invalid of [NaN, Infinity, 3600.01, -3601])
    assert.throws(() => trig(invalid), RangeError);
  for (const [d, turns] of [
    [3599, 1],
    [-3599, -1],
    [30, 0.5],
  ])
    assert.throws(() => trig(d, turns), RangeError);
});
test("单位圆 · 正切在无定义点左右异号，不能因接近轴线就判为无定义", () => {
  for (const pole of [-3510, -450, -90, 90, 270, 810, 3510]) {
    const left = trig(pole - 0.000001),
      right = trig(pole + 0.000001);
    assert.ok(left.tan > 5e7 && right.tan < -5e7);
    assert.equal(left.cos > 0, right.cos < 0);
    assert.notEqual(valueLabel(left, "cos"), "0");
    assert.equal(valueLabel(trig(pole), "tan"), "无定义");
    assert.notEqual(trig(pole + 1e-9).tan, null);
  }
  assert.ok(trig(parseAngle("1.570796", "rad")).tan > 0);
  assert.ok(trig(parseAngle("1.570797", "rad")).tan < 0);
});
test("单位圆 · 特殊角的精确值、参考角、象限符号及同终边关系", () => {
  for (const [degrees, location, values] of [
    [30, "第一象限", ["1/2", "√3/2", "√3/3"]],
    [135, "第二象限", ["√2/2", "−√2/2", "−1"]],
    [-120, "第三象限", ["−√3/2", "−1/2", "√3"]],
    [330, "第四象限", ["−1/2", "√3/2", "−√3/3"]],
    [270, "y 轴负半轴", ["−1", "0", "无定义"]],
  ]) {
    for (const turns of [-8, -1, 0, 1, 8]) {
      const m = trig(degrees + 360 * turns);
      assert.equal(m.location, location);
      assert.equal(m.normalized, (degrees + 360) % 360);
      const shifted = trig(degrees, turns);
      assert.equal(shifted.degrees, m.degrees);
      assert.equal(shifted.tan, m.tan);
      assert.equal(shifted.location, m.location);
      assert.deepEqual(
        ["sin", "cos", "tan"].map((k) => valueLabel(m, k)),
        values,
      );
    }
  }
});
test("单位圆 · 全量整度与非整度样本的坐标、平方和、商及周期", () => {
  for (let i = -3600; i <= 3600; i++)
    for (const d of i === 3600 ? [i] : [i, i + 0.123456]) {
      const t = trig(d),
        r = (d * Math.PI) / 180;
      near(t.sin, Math.sin(r));
      near(t.cos, Math.cos(r));
      if (d % 90 !== 0)
        assert.equal(
          t.location,
          ["第一象限", "第二象限", "第三象限", "第四象限"][
            Math.floor(t.normalized / 90)
          ],
        );
      near(t.sin * t.sin + t.cos * t.cos, 1);
      if (t.tan !== null) near(t.tan * t.cos, t.sin);
      assert.ok(t.normalized >= 0 && t.normalized < 360);
      if (d <= 3240) {
        const next = trig(d + 360);
        near(t.sin, next.sin);
        near(t.cos, next.cos);
      }
    }
});
test("单位圆 · 连续跨过零度及正负半周，不丢圈、不跳回，极限处可反向", () => {
  for (const [start, end, expected] of [
    [358, 2, 362],
    [-358, -2, -362],
    [179, -179, 181],
    [-179, 179, -181],
    [1079, 1, 1081],
    [3599, 2, 3600],
    [3600, -1, 3599],
    [-3599, -1, -3600],
  ])
    assert.equal(unwrap(start, end), expected);
  for (const direction of [1, -1]) {
    let d = 0;
    for (let n = 1; n <= 1440; n++) {
      const r = (n * direction * Math.PI) / 180;
      d = unwrap(d, (Math.atan2(Math.sin(r), Math.cos(r)) * 180) / Math.PI);
      assert.equal(d, n * direction);
    }
  }
});
test("单位圆 · 横轴覆盖当前角所在的一整周，整圈边界显示原角", () => {
  for (const [d, start] of [
    [0, 0],
    [360, 0],
    [360.1, 360],
    [720, 360],
    [-0.1, -360],
    [-360, -360],
    [-360.1, -720],
    [3600, 3240],
    [-3600, -3600],
  ]) {
    const p = period(d);
    assert.equal(p, start);
    assert.ok(d >= p && d <= p + 360);
  }
});

function dotPosition(svg, className) {
  const part = svg.split('class="' + className + '"')[1];
  const [, x, y] = part.match(/<circle cx="([\d.]+)" cy="([\d.]+)"/);
  return [+x, +y];
}

test("单位圆绘图 · 正负角同终边，点始终在圆上，坐标轴与两条曲线的数据点对齐", () => {
  for (const degrees of [
    -3600, -405, -270, -89.999999, -30, 0, 30, 45, 90, 180, 270, 359.9, 360,
    765, 1350, 3599, 3600,
  ]) {
    const m = trig(degrees);
    const circle = circleGraph(m);
    assert.doesNotMatch(circle, /Infinity|NaN|undefined/);
    const [x, y] = dotPosition(circle, "unit-point");
    near(Math.hypot(x - 128, y - 128), 96);
    near(x, 128 + 96 * m.cos);
    near(y, 128 - 96 * m.sin);
    for (const width of [260, 298, 313, 414, 606]) {
      const { X, Y } = wavePlane(width);
      for (const unit of ["deg", "rad"]) {
        const svg = waveGraph(width, m, unit);
        assert.doesNotMatch(svg, /Infinity|NaN|undefined/);
        for (const k of ["sin", "cos"]) {
          const [px, py] = dotPosition(svg, k + "-point");
          near(px, X(degrees - period(degrees)));
          near(py, Y(m[k]));
          assert.ok(px >= 20 && px <= width - 20);
        }
        assert.ok(
          svg.includes(">" + angleText(period(degrees), unit).text + "<"),
        );
        assert.ok(
          svg.includes(">" + angleText(period(degrees) + 360, unit).text + "<"),
        );
      }
    }
  }
});

test("单位圆绘图 · 逐度检查 P 标记避开正负半轴的坐标与刻度文字", () => {
  for (let d = 0; d < 360; d++) {
    const texts = [
      ...circleGraph(trig(d)).matchAll(
        /<text x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]+)</g,
      ),
    ];
    const p = texts.pop();
    assert.equal(p[3], "P", String(d));
    for (const [, x, y] of texts)
      assert.ok(
        Math.abs(x - p[1]) >= 19 || Math.abs(y - p[2]) >= 20,
        String(d),
      );
  }
});

test("单位圆绘图 · 插值曲线逐段采样核对，正弦、余弦峰值与零点准确", () => {
  for (const width of [260, 313, 606]) {
    const svg = waveGraph(width, trig(-450), "deg");
    const { X, Y } = wavePlane(width);
    for (const [key, formula] of [
      ["sin", Math.sin],
      ["cos", Math.cos],
    ]) {
      const d = svg.split('class="' + key + '-wave" d="')[1].split('"')[0];
      const values = d.replace(/[MC]/g, " ").trim().split(/\s+/).map(Number);
      assert.equal((values.length - 2) % 6, 0);
      near(values[0], X(0));
      near(values.at(-2), X(360));
      for (let i = 0; i < values.length - 2; i += 6) {
        const [x0, y0, x1, y1, x2, y2, x3, y3] = values.slice(i, i + 8);
        assert.ok(x0 < x1 && x1 < x2 && x2 < x3);
        for (let k = 0; k <= 20; k++) {
          const t = k / 20,
            u = 1 - t;
          const f = (a, b, c, d) =>
            a * u ** 3 + 3 * b * u * u * t + 3 * c * u * t * t + d * t ** 3;
          const x = f(x0, x1, x2, x3),
            y = f(y0, y1, y2, y3);
          near(
            y,
            Y(formula(((x - X(0)) / (X(360) - X(0))) * 2 * Math.PI)),
            0.01,
          );
        }
      }
    }
  }
});

test("微度刻度先整数约化再求三角值，非网格角保持原有精度", () => {
  const d = trig(0.000001);
  for (let k = -9; k <= 9; k++) {
    const t = trig((k * 360000000 + 1) / 1e6);
    assert.equal(t.normalized, d.normalized);
    for (const key of ["sin", "cos", "tan", "location"])
      assert.equal(t[key], d[key]);
  }
  assert.equal(trig(90.000000001).cos, -Math.sin(1e-9 * (Math.PI / 180)));
  assert.equal(trig(359.999999999).sin, trig(-1e-9).sin);
  const small = 90 + 1e-11;
  assert.equal(trig(small).cos, -Math.sin((small - 90) * (Math.PI / 180)));
  assert.notEqual(trig(small).tan, null);
});
