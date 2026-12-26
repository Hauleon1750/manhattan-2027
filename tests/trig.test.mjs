import assert from "node:assert/strict";
import test from "node:test";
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
