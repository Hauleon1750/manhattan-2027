import test from "node:test";
import assert from "node:assert/strict";
import { solveDot, polarDot } from "../src/math/dot-product.ts";
import { dotSketch } from "../src/draw/dot-product.ts";
import { vectorPlane, vectorGraph } from "../src/draw/vectors.ts";

const draw = (model, w = 312, h = 206) => {
  const scene = dotSketch(model);
  const plane = vectorPlane(w, h, scene);
  const graph = vectorGraph(scene, plane, "a", false);
  return { scene, plane, graph };
};
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + " ≠ " + b);
const tip = (graph, key) => graph.split('data-vector="' + key + '"')[1]
  .match(/class="arrow-head" points="([^ ]+)/)[1].split(",").map(Number);

test("数量积绘图 · 负投影落在反向延长线，垂线和投影终点对应", () => {
  const { graph, plane } = draw(solveDot("coords", [4,0,-2,3], "a"));
  const [hx, hy] = tip(graph, "projection");
  close(hx, plane.width / 2 - 2 * plane.scale);
  close(hy, plane.height / 2);
  assert.match(graph,/class="dot-drop"/);
  assert.match(graph,/class="dot-foot-square"/);
  assert.match(graph,/class="dot-angle"/);
  assert.match(graph,/class="dot-axis"/);
  assert.doesNotMatch(graph,/class="dot-right"/);
});

test("数量积绘图 · 交换投影方向保持垂足共线，图上垂线与目标正交", () => {
  for (const key of ["a","b"]) {
    const model=solveDot("coords",[3,4,-1,5],key);
    const {graph,plane}=draw(model);
    const [x,y]=tip(graph,"projection");
    const [sx,sy]=tip(graph,key==="a"?"b":"a");
    const [u,w]=tip(graph,key);
    const dx=u-plane.width/2, dy=w-plane.height/2;
    close((x-plane.width/2)*dy-(y-plane.height/2)*dx,0);
    close((sx-x)*dx+(sy-y)*dy,0);
    close(Math.hypot(x-plane.width/2,y-plane.height/2),Math.abs(model.projection.scalar)*plane.scale);
  }
});

test("数量积绘图 · 真直角才标直角，零向量不画夹角和伪垂线", () => {
  const right=draw(polarDot(4,3,90)).graph;
  assert.match(right,/class="dot-right"/);
  assert.match(right,/class="zero-vector"/);
  assert.doesNotMatch(right,/class="dot-(angle|foot-square)"/);
  for(const deg of [89.999999,90.000001]){
    const graph=draw(polarDot(4,3,deg)).graph;
    assert.doesNotMatch(graph,/class="dot-right"/);
    assert.match(graph,/class="dot-angle"/);
  }
  for(const model of [polarDot(0,2,90),polarDot(2,0,50),polarDot(0,0,120)]){
    const {graph}=draw(model);
    assert.doesNotMatch(graph,/class="dot-(angle|right|drop|foot-square)"/);
    assert.equal(graph.includes('data-vector="projection"'),model.lengthA!==0);
    assert.equal((graph.match(/data-handle=/g)||[]).length,2);
  }
});

test("数量积绘图 · 角弧取较小夹角，顺逆方向、同向、反向的退化图形", () => {
  for(const y of [2,-2]){
    const {graph}=draw(solveDot("coords",[3,0,-2,y],"a"));
    const arc=graph.match(/class="dot-angle" d="([^"]+)"/)[1];
    assert.ok(arc.includes(" 0 0 " + (y>0?0:1) + " "));
    assert.ok(arc.startsWith("M"));
  }
  assert.doesNotMatch(draw(polarDot(4,3,0)).graph,/class="dot-(angle|drop)"/);
  assert.match(draw(polarDot(4,3,180)).graph,/class="dot-angle"/);
});

test("数量积绘图 · 手机横竖屏和桌面上的等比例投影、极值与极小非零向量", () => {
  for(const [w,h] of [[260,125],[313,205],[366,130],[611,370]]) {
    for(const coords of [[100,-100,100,99.999999],[100,99.999999,-99.999998,99.999999],
      [0.000001,0,0,0.000001],[0,0,0,0],[-4,0,7,1]]){
      for(const onto of ["a","b"]){
        const {graph,plane,scene}=draw(solveDot("coords",coords,onto),w,h);
        assert.doesNotMatch(graph,/NaN|Infinity|undefined/);
        for(const arrow of scene.arrows){
          const p=plane.project(arrow.end);
          assert.ok(p.x>=15 && p.x<=w-15 && p.y>=15 && p.y<=h-15);
          close(Math.hypot(p.x-w/2,p.y-h/2),Math.hypot(arrow.end.x,arrow.end.y)*plane.scale);
        }
        if(coords[0]===0.000001) assert.ok(plane.scale*0.000001>15);
      }
    }
  }
});
