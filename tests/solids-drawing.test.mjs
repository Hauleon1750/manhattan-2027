import test from "node:test";
import assert from "node:assert/strict";
import { camera3, projector3, sub3, dot3, norm3 } from "../src/math/space.ts";
import { solveSolid, solidsData, spherePartner } from "../src/math/solids.ts";
import { drawMesh3, labels3, silhouette3, path3 } from "../src/draw/space.ts";
import { plotSolid } from "../src/draw/solids.ts";

const close = (a, b) =>
  assert.ok(
    Math.abs(a - b) < 1e-8 * Math.max(1, Math.abs(a), Math.abs(b)),
    a + " ≠ " + b,
  );
const cube = solveSolid("cube", [2]);
test("三维绘图 · 正方体九条可见棱和三条隐棱，关闭虚线不删除可见棱", () => {
  const p = projector3(350, 300, [0, 0, 0], cube.radius, camera3());
  const body = drawMesh3(cube.mesh, p);
  assert.match(body, /data-sp="visible" data-count="9"/);
  assert.match(body, /data-sp="hidden" data-count="3"/);
  assert.match(body, /stroke-dasharray=/);
  const solid = drawMesh3(cube.mesh, p, { hidden: false });
  assert.match(solid, /data-sp="visible" data-count="9"/);
  assert.doesNotMatch(solid, /data-sp="hidden"/);
});

test("三维绘图 · 绘图路径严格跟随空间投影，沿 z 轴俯视时重合标签合并", () => {
  const p = projector3(300, 300, [0, 0, 0], 2, camera3("top"), 30);
  const path = path3(p, cube.mesh.vertices.slice(0, 4), true);
  const coords = path.match(/-?\d+(?:\.\d+)?/g).map(Number);
  assert.deepEqual(coords, [90, 210, 210, 210, 210, 90, 90, 90]);
  assert.match(path, /Z$/);
  const tags = labels3(
    p,
    cube.mesh.vertices.map((point, i) => ({ point, text: "ABCDEFGH"[i] })),
  );
  assert.equal(tags.match(/<text /g)?.length, 4);
  for (const c of "ABCDEFGH")
    assert.match(tags, new RegExp(">" + c + "·|·" + c + "<"));
});

test("三维绘图 · 真正的透视球轮廓在每个采样点都与视线垂直", () => {
  for (const perspective of [false, true]) {
    const p = projector3(400, 300, [0, 0, -1], 8, camera3("home", perspective));
    const c = [1, -2, 2];
    const points = silhouette3(p, c, 2);
    assert.ok(points.length >= 72);
    for (const v of points) {
      close(norm3(sub3(v, c)), 2);
      close(dot3(sub3(v, c), p.towardEye(v)), 0);
    }
  }
});

test("三维绘图 · 正侧俯视与透视，极端尺寸、内外接和所有展开帧无非有限坐标", () => {
  const check = (svg, width, height) => {
    assert.doesNotMatch(svg, /NaN|Infinity|undefined|<canvas/);
    assert.ok(svg.includes('viewBox="0 0 ' + width + " " + height + '"'));
    for (const path of svg.matchAll(/ d="([^"]+)"/g)) {
      const ns = path[1].match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
      for (let i = 0; i < ns.length; i++) {
        const limit = i % 2 ? height : width;
        assert.ok(
          ns[i] >= -0.01 && ns[i] <= limit + 0.01,
          "路径超出图框 " + ns[i] + " / " + limit,
        );
      }
    }
  };
  for (const [id, { defaults }] of Object.entries(solidsData)) {
    for (const [width, height] of [
      [256, 185],
      [620, 440],
    ]) {
      const solid = solveSolid(id, defaults);
      for (const view of ["home", "front", "side", "top"]) {
        for (const perspective of [true, false]) {
          const camera = camera3(view, perspective);
          for (const relation of [null, "inner", "outer"]) {
            const pair = relation ? spherePartner(solid, relation) : null;
            check(
              plotSolid(width, height, solid, camera, { pair, relation }),
              width,
              height,
            );
          }
          if (id !== "sphere")
            for (const net of [0.4, 1]) {
              check(
                plotSolid(width, height, solid, camera, { net }),
                width,
                height,
              );
            }
        }
      }
    }
  }
  for (const s of [
    solveSolid("cone", [100, 1e-6]),
    solveSolid("cylinder", [1e-6, 100]),
    solveSolid("pyramid", [100, 1e-6]),
    solveSolid("frustum", [100, 99.999999, 0.000001]),
  ]) {
    const p = spherePartner(s, "outer");
    check(
      plotSolid(300, 200, s, camera3("home", true), {
        pair: p,
        relation: "outer",
      }),
      300,
      200,
    );
    check(plotSolid(300, 200, s, camera3(), { net: 0.99999 }), 300, 200);
  }
});

test("三维绘图 · 配球球心与高度中点重合，点名不得与尺寸合写", () => {
  const s = solveSolid("frustum", [4, 1, 4]);
  const frame = plotSolid(375, 230, s, camera3(), {
    pair: spherePartner(s, "inner"),
    relation: "inner",
  });
  assert.match(frame, />S<\/text>/);
  assert.match(frame, />h<\/text>/);
  assert.doesNotMatch(frame, /S·h|h·S/);
});

test("三维绘图 · 正方体和球改变尺寸时可见大小连续变化，极小实体保留辨识空间", () => {
  for (const id of ["cube", "sphere"]) {
    let prior = 0;
    for (const n of [0.000001, 0.1, 1, 4, 10, 100]) {
      const s = solveSolid(id, [n]);
      const frame = plotSolid(355, 260, s, camera3("front"));
      const points = frame.match(
        /data-sp="(?:visible|ball)"[^>]*?(?:><defs>.*?<path|data-count="4") d="([^"]+)"/,
      )?.[1];
      assert.ok(points);
      const xs = points
        .match(/-?\d+(?:\.\d+)?/g)
        .map(Number)
        .filter((_, i) => i % 2 === 0);
      const width = Math.max(...xs) - Math.min(...xs);
      assert.ok(width > prior && width > 45 && width < 260);
      prior = width;
    }
  }
});

test("三维绘图 · 圆柱、圆锥和圆台共享边只画一次，轮廓面积等于全部可见曲面片之和", () => {
  const area = (points) =>
    points.reduce((sum, [x, y], i) => {
      const [u, v] = points[(i + 1) % points.length];
      return sum + (x * v - y * u) / 2;
    }, 0);
  for (const id of ["cylinder", "cone", "frustum"]) {
    const s = solveSolid(id, solidsData[id].defaults);
    for (const perspective of [false, true]) {
      for (const view of ["home", "front", "top"]) {
        const p = projector3(
          350,
          260,
          [0, 0, 0],
          s.radius,
          camera3(view, perspective),
        );
        const html = drawMesh3(s.mesh, p, { smooth: true });
        const d =
          html.match(/<path d="([^"]+)" fill="url\(#sp-side\)"/)?.[1] ?? "";
        const loops = d.split("M").filter(Boolean);
        assert.ok(loops.length <= 2, "侧面只允许一条外轮廓和至多一条内轮廓");
        const projected = s.mesh.vertices.map((v) => {
          const { x, y } = p.project(v);
          return [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000];
        });
        const reference = s.mesh.faces
          .filter(
            (f) =>
              f.indices.length <= 4 &&
              dot3(f.normal, p.towardEye(f.center)) > 1e-11,
          )
          .reduce(
            (sum, f) => sum + area(f.indices.map((i) => projected[i])),
            0,
          );
        const actual = loops.reduce(
          (sum, loop) =>
            sum +
            area(
              loop
                .slice(0, -1)
                .split("L")
                .map((xy) => xy.split(" ").map(Number)),
            ),
          0,
        );
        close(reference, actual);
      }
    }
  }
});
