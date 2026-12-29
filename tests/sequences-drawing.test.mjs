import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTerm, sequence } from "../src/math/sequences.ts";
import {
  sequenceFrame,
  sequenceChart,
  nearestTerm,
} from "../src/draw/sequences.ts";

const model = (first, d, n = 4, kind = "arithmetic") =>
  sequence(kind, parseTerm(String(first)), parseTerm(String(d)), n);
const tags = (s, key) =>
  [...s.matchAll(new RegExp("<" + key + " [^>]+>", "g"))].map((m) => m[0]);
const attr = (s, k) => Number(s.match(new RegExp(" " + k + '="([^"]+)"'))[1]);
const close = (x, y) =>
  assert.ok(Math.abs(x - y) < 1e-9, x + " 与 " + y + " 不一致");

test("数列默认只画正整数散点，反算各点能恢复输入项值", () => {
  const a = model(2, 3),
    f = sequenceFrame(320, 196, a, "dots");
  const s = sequenceChart(f, a, 2, 4);
  assert.equal(s.includes("<path"), false);
  assert.equal(s.includes("<polyline"), false);
  const points = tags(s, "circle").filter((x) =>
    x.includes('class="seq-mark"'),
  );
  assert.equal(points.length, 4);
  points.forEach((tag, i) => {
    close((attr(tag, "cx") - f.left) / f.pitch + 0.5, i + 1);
    close((f.zero - attr(tag, "cy")) / f.scale, [2, 5, 8, 11][i]);
  });
  assert.equal((s.match(/data-current="true"/g) || []).length, 1);
  assert.match(s, /data-index="2" data-current="true"/);
});

test("正负项柱图从零起绘，累加图每根浮动柱连接上一和与当前和", () => {
  const a = model(3, -2, 4, "geometric");
  for (const mode of ["columns", "sum"]) {
    const f = sequenceFrame(344, 220, a, mode);
    const s = sequenceChart(f, a, 3, 4);
    const bars = tags(s, "rect").filter((x) => x.includes('class="seq-bar"'));
    assert.equal(bars.length, 4);
    const y = [3, -6, 12, -24],
      sums = [0, 3, -3, 9, -15];
    bars.forEach((tag, i) => {
      const start = mode === "columns" ? 0 : sums[i];
      close((f.zero - attr(tag, "y")) / f.scale, Math.max(start, start + y[i]));
      close(attr(tag, "height") / f.scale, Math.abs(y[i]));
      close(
        (attr(tag, "x") + attr(tag, "width") / 2 - f.left) / f.pitch + 0.5,
        i + 1,
      );
    });
  }
});

test("逐项播放固定坐标系，新项出现前不显示后面的数据", () => {
  const a = model(-3, 2, 8),
    f = sequenceFrame(325, 204, a, "sum");
  let previous = [];
  for (let i = 1; i <= 8; i++) {
    const s = sequenceChart(f, a, i, i);
    const dots = tags(s, "circle")
      .filter((x) => x.includes('class="seq-mark"'))
      .map((t) => [attr(t, "cx"), attr(t, "cy")]);
    assert.equal(dots.length, i);
    assert.deepEqual(dots.slice(0, -1), previous);
    previous = dots;
    assert.equal((s.match(/data-index="/g) || []).length, i);
  }
});

test("极大、极小、全零和单项数列的投影与横拖选点均在有效范围", () => {
  for (const a of [
    model(0, 0, 1),
    model(-3, 0, 32, "geometric"),
    model(0.000001, 0.000001, 32, "geometric"),
    model(-100, -100, 32, "geometric"),
    model(2, -2, 32, "geometric"),
    model("1/4", "-1/3", 13),
  ]) {
    for (const view of ["dots", "columns", "sum"]) {
      const f = sequenceFrame(260, 140, a, view);
      const s = sequenceChart(f, a, a.n, a.n);
      assert.doesNotMatch(s, /NaN|Infinity|undefined/);
      assert.equal(nearestTerm(f, -200), 1);
      assert.equal(nearestTerm(f, 260), a.n);
      for (const { index } of a.rows) {
        const x = f.left + (index - 0.5) * f.pitch;
        assert.equal(nearestTerm(f, x), index);
        assert.equal(nearestTerm(f, x + f.pitch * 0.48), index);
      }
      for (const tag of tags(s, "circle")) {
        assert.ok(attr(tag, "cx") >= 0 && attr(tag, "cx") <= 260);
        assert.ok(attr(tag, "cy") >= 0 && attr(tag, "cy") <= 140);
      }
      for (const tag of tags(s, "rect")) {
        assert.ok(attr(tag, "y") >= 0);
        assert.ok(attr(tag, "y") + attr(tag, "height") <= 140);
      }
    }
  }
});
