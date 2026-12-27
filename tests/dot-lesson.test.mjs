import test from "node:test";
import assert from "node:assert/strict";
import { solveDot, polarDot } from "../src/math/dot-product.ts";
import { dotReadout } from "../src/models/dot-lesson.ts";

const render = (...coords) => dotReadout(solveDot("coords", coords, "a"));

test("数量积读数 · 标量保留负号，投影向量和模分别显示", () => {
  const r = render(4, 0, -2, 3);
  assert.match(r.result, /−8/);
  assert.match(r.relation, /钝角/);
  assert.match(r.scalar, /−2/);
  assert.match(r.foot, /\(−2, 0\)/);
  assert.match(r.magnitude, /2$/);
  assert.match(r.multiply, /4 × \(−2\)/);
  assert.match(r.check, /一致/);
  assert.match(r.distance, /6\.708/);
});

test("数量积读数 · 近垂直及近共线不把舍入后的边界值写成等式", () => {
  const pos = render(100,99.999999,-99.999998,99.999999);
  const neg = render(100,99.999999,99.999998,-99.999999);
  assert.match(pos.coordinate, / = 0\.000000000001$/);
  assert.match(neg.coordinate, / = −0\.000000000001$/);
  assert.match(pos.angle, /小于 90°/);
  assert.match(neg.angle, /大于 90°/);
  assert.match(pos.proof, /不垂直/);
  assert.match(neg.proof, /不垂直/);
  const near = render(100,99.999999,99.999999,99.999998);
  const back = render(100,99.999999,-99.999999,-99.999998);
  assert.match(near.cosine, /小于 1/);
  assert.match(back.cosine, /大于 −1/);
  assert.match(near.angle, /大于 0°/);
  assert.match(back.angle, /小于 180°/);
  assert.match(dotReadout(polarDot(1,2,89.999999)).angle, /89\.999999°/);
});

test("数量积读数 · 零目标和零来源分别解释，不使用反余弦或除以零", () => {
  const target = render(0,0,3,4);
  const source = render(3,4,0,0);
  assert.match(target.angle, /无定义/);
  assert.match(target.scalar, /无定义/);
  assert.match(source.scalar, /0$/);
  assert.match(source.foot, /\(0, 0\)/);
  for (const r of [target,source,render(0,0,0,0)]) {
    assert.match(r.proof, /不能判定垂直/);
    assert.doesNotMatch(Object.values(r).join(" "), /NaN|Infinity|undefined|\/ 0\b/);
  }
});

test("数量积读数 · 垂直证明、模长与最值示例随实参更新", () => {
  const r = render(2,-1,2,4);
  assert.match(r.proof, /a ⊥ b/);
  assert.match(r.angle, /90°/);
  assert.match(r.squares, /5.+20/);
  assert.match(r.distribute, /5$/);
  const anti = dotReadout(polarDot(4,3,180));
  assert.match(anti.bounds, /−12.+12/);
  assert.match(anti.distance, /7$/);
  assert.match(anti.scale, /24$/);
});
