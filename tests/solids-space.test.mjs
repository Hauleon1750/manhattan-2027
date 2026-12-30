import test from "node:test";
import assert from "node:assert/strict";
import {
  add3,
  sub3,
  mul3,
  dot3,
  cross3,
  norm3,
  unit3,
  turn3,
  mean3,
  mesh3,
  camera3,
  projector3,
  facing3,
} from "../src/math/space.ts";

const close = (a, b, tol = 1e-10) =>
  assert.ok(
    Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b)),
    a + " ≠ " + b,
  );
const point = (p, q) => q.forEach((x, i) => close(p[i], x));

const cube = [
  [-1, -1, -1],
  [1, -1, -1],
  [1, 1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
  [1, -1, 1],
  [1, 1, 1],
  [-1, 1, 1],
];
const faces = [
  [0, 1, 2, 3],
  [4, 5, 6, 7],
  [0, 1, 5, 4],
  [1, 2, 6, 5],
  [2, 3, 7, 6],
  [3, 0, 4, 7],
];

test("三维核心 · 右手坐标、长度与任意直线的刚体旋转", () => {
  assert.deepEqual(cross3([1, 0, 0], [0, 1, 0]), [0, 0, 1]);
  close(dot3([2, 3, -4], [3, 2, 3]), 0);
  close(norm3([2, 3, 6]), 7);
  point(mean3(cube), [0, 0, 0]);
  point(unit3([0, 0, 1e-300]), [0, 0, 1]);
  assert.throws(() => unit3([0, 0, 0]), RangeError);
  assert.throws(() => mean3([]), RangeError);
  point(turn3([3, 1, 1], [1, 1, 1], [1, 1, 5], Math.PI / 2), [1, 3, 1]);
  assert.throws(() => turn3([1, 2, 3], [0, 0, 0], [0, 0, 0], 0), RangeError);
  for (let i = 1; i <= 90; i++) {
    const a = [i / 2, 2, -3],
      b = [-4, 3, i / 5],
      v = [-i, 7, 2],
      angle = i * 0.103;
    const w = turn3(v, a, b, angle);
    point(turn3(w, a, b, -angle), v);
    for (const p of [a, b]) close(norm3(sub3(p, v)), norm3(sub3(p, w)));
  }
});

test("三维核心 · 多面体按外侧方向判面，统一棱并保持输入不变", () => {
  const raw = JSON.stringify([cube, faces]);
  const mesh = mesh3(cube, faces);
  assert.equal(JSON.stringify([cube, faces]), raw);
  assert.equal(mesh.faces.length, 6);
  assert.equal(mesh.edges.length, 12);
  assert.equal(mesh.vertices.length - mesh.edges.length + mesh.faces.length, 2);
  for (const f of mesh.faces) {
    close(norm3(f.normal), 1);
    close(dot3(f.normal, sub3(f.center, mesh.center)), 1);
    for (const i of f.indices)
      close(dot3(sub3(cube[i], f.center), f.normal), 0);
  }
  for (const e of mesh.edges) {
    assert.equal(e.faces.length, 2);
    for (const i of e.faces)
      for (const j of [e.a, e.b]) assert.ok(mesh.faces[i].indices.includes(j));
  }
  assert.throws(() => mesh3(cube, [[0, 0, 1]]), RangeError);
  assert.throws(() => mesh3(cube, [[0, 1, 20]]), RangeError);
});

test("三维核心 · 正侧俯视三投影对应实际坐标，近大远小只在透视中出现", () => {
  const c = [2, -1, 3];
  const [p, s, t] = ["front", "side", "top"].map((name) =>
    projector3(340, 240, c, 5, camera3(name), 20),
  );
  for (const proj of [p, s, t]) {
    close(proj.scale, 20);
    const { x, y, depth } = proj.project(c);
    close(x, 170);
    close(y, 120);
    close(depth, 0);
  }
  const v = add3(c, [1, 2, 3]);
  close(p.project(v).x, 190);
  close(p.project(v).y, 60);
  close(s.project(v).x, 210);
  close(s.project(v).y, 60);
  close(t.project(v).x, 190);
  close(t.project(v).y, 80);
  const near = add3(c, [1, -2, 0]),
    far = add3(c, [1, 2, 0]);
  close(p.project(near).x, p.project(far).x);
  const perspective = projector3(340, 240, c, 5, camera3("front", true));
  assert.ok(perspective.project(near).x > perspective.project(far).x);
  assert.throws(() => projector3(340, 240, c, 0, camera3()), RangeError);
});

test("三维核心 · 双投影独立光线回代，俯视与极端缩放不奇异", () => {
  let seed = 719;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  for (const perspective of [true, false])
    for (let i = 0; i < 240; i++) {
      const cam = camera3("home", perspective);
      cam.yaw = rand() * 2 * Math.PI;
      cam.pitch = i < 5 ? Math.PI / 2 : rand() * Math.PI;
      cam.zoom = 0.5 + 2 * (rand() + 0.5);
      const center = [rand(), rand(), rand()],
        r = 0.00001 + 100 * (rand() + 0.5);
      const pr = projector3(320, 280, center, r, cam);
      const p = add3(center, mul3([rand(), rand(), rand()], r));
      const { x, y, depth } = pr.project(p);
      point(pr.unproject(x, y, depth), p);
      const ray = pr.ray(x, y);
      close(norm3(ray.direction), 1);
      close(norm3(cross3(sub3(p, ray.origin), ray.direction)), 0);
      close(dot3(pr.right, pr.up), 0);
      point(cross3(pr.right, pr.up), pr.sight);
      if (cam.zoom <= 1) assert.ok(x >= 24 && x <= 296 && y >= 24 && y <= 256);
    }
});

test("三维核心 · 凸体可见性随观察方向和视点变化，与屏幕线段朝向无关", () => {
  const mesh = mesh3(cube, faces);
  for (const perspective of [false, true]) {
    const p = projector3(
      300,
      300,
      [0, 0, 0],
      Math.sqrt(3),
      camera3("home", perspective),
    );
    const visible = facing3(mesh, p);
    assert.deepEqual(visible, [false, true, true, true, false, false]);
    assert.equal(
      mesh.edges.filter((e) => e.faces.every((i) => !visible[i])).length,
      3,
    );
    for (const [mode, index] of [
      ["front", 2],
      ["side", 3],
      ["top", 1],
    ]) {
      const proj = projector3(
        300,
        300,
        [0, 0, 0],
        Math.sqrt(3),
        camera3(mode, perspective),
      );
      assert.deepEqual(
        facing3(mesh, proj),
        mesh.faces.map((_, i) => i === index),
      );
    }
  }
});
