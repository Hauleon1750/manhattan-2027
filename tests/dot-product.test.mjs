import test from "node:test";
import assert from "node:assert/strict";
import { v } from "../src/math/vectors.ts";
import {
  coordinateDot, polarDot, safeAcos, solveDot, polarInput,
} from "../src/math/dot-product.ts";

const close = (a, b, tolerance = 1e-12) =>
  assert.ok(Math.abs(a - b) <= tolerance * Math.max(Math.abs(b), 1e-25),
    String(a) + " 与 " + String(b) + " 不符");
const vectors = (x, y, u, w, onto = "a") => coordinateDot(v(x,y), v(u,w), onto);

test("数量积 · 锐角、直角、钝角、同向和反向由坐标确定", () => {
  for (const [x,y,d,deg,kind] of [
    [1,1,2,45,"acute"], [0,-3,0,90,"right"], [-1,1,-2,135,"obtuse"],
    [3,0,6,0,"same"], [-4,0,-8,180,"opposite"],
  ]) {
    const m = vectors(2,0,x,y);
    assert.equal(m.dot,d);
    assert.equal(m.kind,kind);
    close(m.angle,deg);
    close(m.geometric,d);
    assert.equal(m.perpendicular,kind === "right");
  }
});

test("数量积 · 零向量不能给出夹角、余弦或垂直结论", () => {
  for (const m of [
    vectors(0,0,0,0), vectors(0,0,-1,2), vectors(3,4,0,0),
    polarDot(0,8,90), polarDot(7,0,0), polarDot(0,0,180),
  ]) {
    assert.equal(m.dot,0);
    assert.equal(m.kind,"zero");
    assert.equal(m.geometric,null);
    assert.equal(m.angle,null);
    assert.equal(m.cosine,null);
    assert.equal(m.perpendicular,false);
  }
});

test("数量积 · 投影的目标为零时无定义，投影的来源为零时仍有零投影", () => {
  for (const m of [vectors(0,0,3,4),vectors(3,4,0,0,"b"),vectors(0,0,0,0)]) {
    assert.equal(m.projection,null);
  }
  for (const m of [vectors(0,0,3,4,"b"),vectors(3,4,0,0),polarDot(4,0,72)]) {
    assert.equal(m.projection.scalar,0);
    assert.deepEqual(m.projection.foot,v(0,0));
  }
});

test("数量积 · 负投影保留符号，投影向量的模始终非负", () => {
  const m = vectors(4,0,-2,3);
  assert.equal(m.dot,-8);
  assert.equal(m.projection.scalar,-2);
  assert.equal(m.projection.length,2);
  assert.deepEqual(m.projection.foot,v(-2,0));
  const n = vectors(4,0,-2,3,"b");
  close(n.projection.scalar,-8/Math.sqrt(13));
  close(n.projection.foot.x,16/13);
  close(n.projection.foot.y,-24/13);
  assert.equal(m.dot,n.dot);
  assert.equal(m.angle,n.angle);
});

test("数量积 · 两个约一万的乘积相消后仍能分清正负与精确垂直", () => {
  for (const sign of [1,-1]) {
    const m = vectors(100,99.999999,-sign*99.999998,sign*99.999999);
    assert.equal(m.units,BigInt(sign));
    assert.equal(m.dot,sign*1e-12);
    assert.equal(m.kind,sign>0?"acute":"obtuse");
    assert.ok(sign>0?m.angle<90:m.angle>90);
    assert.equal(m.perpendicular,false);
    close(m.geometric,m.dot);
    assert.equal(Math.sign(m.projection.scalar),sign);
  }
  const r = vectors(0.1,0.3,0.9,-0.3);
  assert.equal(r.kind,"right");
  assert.equal(r.geometric,0);
  assert.deepEqual(r.projection.foot,v(0,0));
});

test("数量积 · 近共线与反余弦端点不误判", () => {
  assert.equal(safeAcos(1+Number.EPSILON),0);
  assert.equal(safeAcos(-1-Number.EPSILON),Math.PI);
  const m = vectors(100,99.999999,99.999999,99.999998);
  const n = vectors(100,99.999999,-99.999999,-99.999998);
  assert.ok(m.angle>0 && m.angle<1e-12);
  assert.ok(n.angle<180 && n.angle>179.999999);
  assert.equal(m.kind,"acute");
  assert.equal(n.kind,"obtuse");
  assert.equal(m.cross,-1e-12);
  assert.equal(n.cross,1e-12);
});

test("数量积 · 极小非零向量、坐标极值与数量积的精确整数分子", () => {
  const t = vectors(0.000001,0,-0.000001,0);
  assert.equal(t.units,-1n);
  assert.equal(t.dot,-1e-12);
  assert.equal(t.angle,180);
  close(t.projection.scalar,-0.000001);
  const max = vectors(100,-100,-100,100);
  assert.equal(max.dot,-20000);
  assert.equal(max.units,-20000000000000000n);
  assert.deepEqual(max.projection.foot,v(-100,100));
  assert.equal(vectors(100,-100,100,-100).dot,20000);
  assert.equal(vectors(0.000001,0,0,0.000001).kind,"right");
});

test("数量积 · 模角输入保留特殊角和负投影，近直角两侧不吸附", () => {
  for (const [deg,d] of [[0,12],[60,6],[90,0],[120,-6],[180,-12]]) {
    const m=polarDot(4,3,deg);
    assert.equal(m.angle,deg);
    assert.equal(m.dot,d);
    close(m.coordinate,d);
    assert.equal(m.projection.scalar,d/4);
    assert.equal(m.units,null);
  }
  for (const deg of [0.000001,89.999999,90.000001,179.999999]) {
    const m=polarDot(0.000001,0.000001,deg);
    assert.equal(m.kind,deg<90?"acute":"obtuse");
    assert.equal(m.angle,deg);
    assert.ok(m.cross>0);
    assert.ok(m.dot!==0);
    close(m.coordinate,m.dot);
  }
});

test("数量积 · 运算律、模长与最值包含等号和零向量", () => {
  const m=vectors(3,4,-4,3);
  assert.equal(m.squareA,25);
  assert.equal(m.squareB,25);
  assert.equal(m.distributed,25);
  assert.equal(m.scaled,0);
  close(m.distance,Math.sqrt(50));
  assert.equal(m.bound,25);
  for (const [deg,value] of [[0,1],[180,7]]) close(polarDot(4,3,deg).distance,value);
  assert.equal(polarDot(0,4,30).bound,0);
  assert.equal(polarDot(3,3,0).distance,0);
  assert.ok(polarDot(100,100,0.000001).distance>0);
});

test("数量积 · 输入边界与无效数值", () => {
  assert.ok(polarInput(180,2));
  assert.ok(polarInput(0.000001,0));
  for(const n of [-1,100.000001,NaN,Infinity,0.0000001])
    assert.throws(()=>polarDot(n,3,60),RangeError);
  for(const n of [-0.000001,180.000001,90.0000001,Infinity])
    assert.throws(()=>polarDot(2,3,n),RangeError);
  for(const n of [NaN,-100.000001,1e-7,Infinity])
    assert.throws(()=>vectors(n,0,1,2),RangeError);
  assert.throws(()=>solveDot("coords",[1,2,3],"a"),RangeError);
  assert.throws(()=>solveDot("polar",[1,2,3,4],"a"),RangeError);
});

test("数量积 · 穷举 6561 组整数，用余弦定理、垂足与勾股关系独立核对", () => {
  let count=0;
  for(let x=-4;x<=4;x++)for(let y=-4;y<=4;y++)
    for(let u=-4;u<=4;u++)for(let w=-4;w<=4;w++) {
      const m=vectors(x,y,u,w);
      const aa=x*x+y*y,bb=u*u+w*w,ll=(x-u)**2+(y-w)**2;
      assert.equal(m.dot,(aa+bb-ll)/2);
      assert.equal(m.distributed,0 + (x+u)*x+(y+w)*y);
      assert.ok(Math.abs(m.distance**2-ll)<1e-12);
      if(aa&&bb){
        const q=Math.acos(Math.max(-1,Math.min(1,(aa+bb-ll)/(2*Math.sqrt(aa*bb)))));
        assert.ok(Math.abs(m.angle-q*180/Math.PI)<1e-9);
        assert.equal(m.perpendicular,aa+bb===ll);
        close(m.geometric,m.dot);
      }
      if(aa){
        const {foot:h,length,scalar}=m.projection;
        assert.ok(Math.abs((u-h.x)*x+(w-h.y)*y)<1e-12);
        assert.ok(Math.abs(h.x*y-h.y*x)<1e-12);
        assert.ok(Math.abs(Math.hypot(h.x,h.y)-Math.abs(scalar))<1e-12);
        assert.ok(Math.abs(length**2+(u-h.x)**2+(w-h.y)**2-bb)<1e-12);
      }
      count++;
    }
  assert.equal(count,6561);
});
