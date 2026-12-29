import { test, expect } from "@playwright/test";
import { moveVertex, positionBoard } from "./geometry-actions.mjs";

const errors = new WeakMap();
test.beforeEach(({ page }) => {
  const seen = [];
  errors.set(page, seen);
  page.on("pageerror", (error) => seen.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) seen.push(response.url());
  });
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));

const enter = async (page, example) => {
  await page.goto("./#spatial" + (example ? "?example=" + example : ""));
  await expect(page.locator(".sv-plot svg")).toBeVisible();
};
const pick = (page, group, i) =>
  page.locator(".sv-" + group + " button").nth(i);
const named = (page, name) => page.getByRole("button", { name, exact: true });
const line = (page, key) => page.locator('[data-sv-line="' + key + '"]');
const frame = (page) => page.evaluate(() => new Promise(requestAnimationFrame));
const click = (target, info) =>
  info.project.use.hasTouch ? target.tap() : target.click();
const point = (page, key) =>
  page
    .locator('[data-sv-point="' + key + '"] circle')
    .first()
    .evaluate((node) => {
      const r = node.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
const coordinates = (page) =>
  page
    .locator(".sv-fields input[type=text]")
    .evaluateAll((nodes) => nodes.slice(0, 3).map((n) => Number(n.value)));
const setPoints = (page, points) =>
  page.evaluate((data) => {
    const buttons = Array.from(document.querySelectorAll(".sv-points button"));
    const fields = Array.from(
      document.querySelectorAll(".sv-fields input[type=text]"),
    );
    for (const [key, values] of Object.entries(data)) {
      const pick = buttons.find((b) => b.textContent === key);
      if (!pick || pick.disabled) throw Error("该点无法通过控制台选中 " + key);
      pick.click();
      values.forEach((v, i) => {
        fields[i].value = String(v);
        fields[i].dispatchEvent(new Event("input", { bubbles: true }));
      });
    }
  }, points);

test("空间向量 · 按需加载、分量运算、数乘、变量变号和非法输入", async ({
  page,
}, info) => {
  await page.goto("./#vectors");
  await expect(page.locator(".vector-board")).toBeVisible();
  const chunks = () =>
    page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .map((e) => e.name)
        .filter((url) => /\/spatial-lab-.*\.js/.test(url)),
    );
  expect(await chunks()).toEqual([]);
  await enter(page);
  expect(await chunks()).toHaveLength(1);
  const detail = page.locator(".sv-detail"),
    factor = page.locator("#sv-factor");
  await expect(detail).toHaveText("u + v = (5, 2, 2)");
  await expect(line(page, "copyU")).toHaveCount(1);
  await click(pick(page, "tools", 1), info);
  await expect(detail).toHaveText("u − v = (3, −2, −2)");
  await expect(line(page, "copyDiff")).toHaveCount(1);
  await factor.fill("-1.125");
  await expect(pick(page, "tools", 2)).toHaveAttribute("aria-pressed", "true");
  await expect(detail).toHaveText("λu = (−4.5, 0, 0)");
  await click(named(page, "数乘系数 λ变号"), info);
  await expect(factor).toHaveValue("1.125");
  await expect(detail).toHaveText("λu = (4.5, 0, 0)");
  await factor.fill("0");
  await expect(detail).toHaveText("λu = (0, 0, 0)");
  await factor.fill("-0.000001");
  await expect(detail).toHaveText("λu = (−0.000004, 0, 0)");
  const x = page.locator("#sv-x"),
    range = page.getByRole("slider", { name: "点 B 的 x 坐标滑块" });
  await x.fill("99.999999");
  await expect(range).toHaveValue("99.999999");
  for (const value of ["100.000001", "0.0000001", "非数", ""]) {
    await x.fill(value);
    await expect(x).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator(".sv-fields .error")).toContainText("输入无效");
    await expect(range).toHaveValue("99.999999");
    await expect(detail).toHaveText("λu = (−0.000099999999, 0, 0)");
  }
  await x.press("Escape");
  await expect(x).toHaveValue("99.999999");
  await expect(page.locator(".sv-fields .error")).toHaveText("");
  await x.fill("100");
  await range.press("ArrowLeft");
  await expect(x).toHaveValue("99.9");
  await click(page.locator(".sv-board .reset"), info);
  await expect(x).toHaveValue("4");
  await expect(factor).toHaveValue("-2");
  await expect(detail).toHaveText("u + v = (5, 2, 2)");
});

test("空间向量 · 点积末位、零向量与夹角无定义，不能把近垂直标成直角", async ({
  page,
}, info) => {
  await enter(page, 2);
  const detail = page.locator(".sv-detail"),
    result = page.locator(".sv-result");
  await expect(result).toContainText("120°");
  await expect(detail).toHaveText("u·v = −1");
  await expect(line(page, "projection")).toHaveCount(1);
  await setPoints(page, {
    B: [99.999999, 99.999998, 0.000001],
    C: [99.999998, -99.999999, 0.000001],
  });
  await expect(result).toContainText("略小于 90°");
  await expect(detail).toHaveText("u·v = 0.000000000001");
  await click(named(page, "点 C 的 z 坐标变号"), info);
  await expect(result).toContainText("略大于 90°");
  await expect(detail).toHaveText("u·v = −0.000000000001");
  await page.locator("#sv-z").fill("0");
  await expect(result).toContainText("u ⟂ v");
  await expect(page.locator("[data-sv-angle]")).toHaveCount(1);
  await setPoints(page, { B: [0, 0, 0] });
  await expect(result).toContainText("零向量，夹角无定义");
  await expect(result).not.toContainText("垂直");
  await expect(detail).toHaveText("u·v = 0");
  await expect(page.locator("[data-sv-angle]")).toHaveCount(0);
  await expect(line(page, "projection")).toHaveCount(0);
});

test("空间向量 · 异面直线、公共点与不成立的平行证明", async ({
  page,
}, info) => {
  await enter(page, 3);
  const result = page.locator(".sv-result"),
    detail = page.locator(".sv-detail"),
    steps = page.locator(".sv-steps");
  await expect(result).toContainText("异面");
  await expect(detail).toContainText("60°");
  await expect(steps).toContainText("方向向量夹角 ≈ 120°");
  await expect(line(page, "parallelW")).toHaveCount(1);
  await click(pick(page, "tools", 1), info);
  await expect(result).toContainText("相交且垂直");
  await expect(steps).toContainText("I ≈ (2, 0, 0)");
  await click(pick(page, "tools", 0), info);
  await expect(result).toContainText("∥");
  await click(pick(page, "tools", 3), info);
  await expect(result).toContainText("重合");
  await setPoints(page, { Q: [-1, 0, 0] });
  await expect(result).toContainText("不能确定");
  await expect(steps).toContainText("P 与 Q 重合");
  await expect(detail).toContainText("无定义");
});

test("空间向量 · 正射影、线面角和近临界值，法向量失效时移除平面", async ({
  page,
}, info) => {
  await enter(page, 4);
  const result = page.locator(".sv-result"),
    detail = page.locator(".sv-detail"),
    steps = page.locator(".sv-steps");
  await expect(detail).toContainText("35.26439°");
  await expect(steps).toContainText("L − K ≈ (2, 2, 0)");
  await expect(line(page, "projection")).toHaveCount(1);
  await click(pick(page, "tools", 1), info);
  await expect(result).toHaveText("PQ ⟂ α");
  await expect(detail).toContainText("90°");
  await expect(steps).toContainText("射影为点");
  await click(pick(page, "tools", 3), info);
  await expect(result).toHaveText("直线 PQ 在 α 内");
  await click(pick(page, "tools", 0), info);
  await expect(result).toHaveText("PQ ∥ α");
  await page.locator("#sv-z").fill("2.000001");
  await expect(result).toContainText("斜交");
  await expect(steps).toContainText("w·n = −0.000001");
  await setPoints(page, { C: [4, 0, 0] });
  await expect(result).toContainText("不能确定");
  await expect(page.locator("[data-sv-plane]")).toHaveCount(0);
  await expect(steps).toContainText("共线或重合");
});

test("空间向量 · 两面平行、垂直与重合，指定二面角区分锐钝与退化", async ({
  page,
}, info) => {
  await enter(page, 8);
  const result = page.locator(".sv-result"),
    detail = page.locator(".sv-detail");
  await expect(result).toHaveText("α ∥ β");
  await expect(page.locator("[data-sv-plane]")).toHaveCount(2);
  await expect(line(page, "m")).toHaveCount(1);
  await click(pick(page, "tools", 1), info);
  await expect(result).toHaveText("α ⟂ β");
  await click(pick(page, "tools", 3), info);
  await expect(result).toContainText("重合");
  await setPoints(page, { R: [0, 2, 0] });
  await expect(result).toContainText("不能确定");
  await expect(page.locator("[data-sv-plane]")).toHaveCount(1);
  await expect(line(page, "m")).toHaveCount(0);
  await click(pick(page, "modes", 4), info);
  for (const [i, theta, small] of [
    [2, 135, 45],
    [0, 45, 45],
    [1, 90, 90],
    [3, 180, 0],
  ]) {
    await click(pick(page, "tools", i), info);
    await expect(result).toContainText(theta + "°");
    await expect(detail).toContainText(small + "°");
    await expect(page.locator("[data-sv-angle]")).toHaveCount(1);
  }
  await setPoints(page, { P: [3, 2, 0] });
  await expect(result).toHaveText("二面角 0°");
  await expect(page.locator("[data-sv-angle]")).toHaveCount(0);
  await page.locator("#sv-y").fill("0");
  await expect(result).toHaveText("无法确定二面角");
  await expect(page.locator(".sv-steps")).toContainText("无法确定 P 侧半平面");
  await expect(page.locator("[data-sv-plane]")).toHaveCount(1);
});

test("空间向量 · 延长线的垂足、参数点、距离与辅助线逐项核对", async ({
  page,
}, info) => {
  await enter(page, 6);
  const result = page.locator(".sv-result"),
    detail = page.locator(".sv-detail");
  await expect(result).toContainText("≈ 5");
  await expect(detail).toContainText("≈ 4");
  await expect(page.locator(".sv-steps")).toContainText("H 在延长线上");
  await page.locator("#sv-factor").fill("1.5");
  await expect(page.locator(".sv-fields .hint")).toContainText("(6, 0, 0)");
  const xy = (key) =>
    line(page, key)
      .locator("line")
      .evaluate((l) => [l.x2.baseVal.value, l.y2.baseVal.value]);
  expect(await xy("probe")).toEqual(await xy("lineFoot"));
  await click(pick(page, "layers", 2), info);
  await expect(line(page, "n")).toHaveCount(0);
  await expect(line(page, "planeFoot")).toHaveCount(1);
  await click(page.locator(".sv-compare"), info);
  await expect(line(page, "n")).toHaveCount(1);
  await click(pick(page, "tools", 0), info);
  await expect(result).toHaveText("点线距离 = 0");
  await expect(detail).toHaveText("点面距离 = 0");
  await expect(line(page, "probe")).toHaveCount(0);
  await setPoints(page, { B: [0, 0, 0] });
  await expect(result).toContainText("不能确定");
  await expect(detail).toContainText("不能确定");
});

test("空间向量 · 三视图拖点保留深度，重叠点按选中项拖动，图外可滚动", async ({
  page,
}, info) => {
  await enter(page);
  const isAndroid = info.project.name === "android";
  const plot = page.locator(".sv-plot");
  await page.locator("#sv-y").fill("0.123456");
  await page.locator("#sv-z").fill("0.234567");
  for (const [i, axis] of [
    [1, 1],
    [2, 0],
    [3, 2],
  ]) {
    await positionBoard(page);
    await click(pick(page, "views", i), info);
    await expect(pick(page, "views", i)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const before = await coordinates(page);
    const start = await point(page, "B"),
      top = await page.evaluate(() => scrollY);
    await moveVertex(page, start, -29, 14, isAndroid);
    await frame(page);
    const after = await coordinates(page);
    expect(after[axis]).toBe(before[axis]);
    expect(after).not.toEqual(before);
    expect(await page.evaluate(() => scrollY)).toBe(top);
    await expect(page.locator(".sv-current")).toHaveText("B");
  }
  await setPoints(page, { B: [0, 0, 0] });
  await positionBoard(page);
  await moveVertex(page, await point(page, "A"), 30, -16, isAndroid);
  expect(await coordinates(page)).not.toEqual([0, 0, 0]);
  await pick(page, "points", 0).evaluate((b) => b.click());
  expect(await coordinates(page)).toEqual([0, 0, 0]);
  await positionBoard(page);
  const box = await plot.boundingBox(),
    start = { x: box.x + 10, y: box.y + 12 };
  const before = await point(page, "C");
  await moveVertex(page, start, 58, 21, isAndroid);
  await frame(page);
  expect(await point(page, "C")).not.toEqual(before);
  expect(await coordinates(page)).toEqual([0, 0, 0]);
  const previous = await page.evaluate(() => scrollY);
  if (isAndroid) await moveVertex(page, { x: 8, y: 572 }, 0, -152, true);
  else if (info.project.use.hasTouch) await page.keyboard.press("PageDown");
  else await page.mouse.wheel(0, 180);
  await expect
    .poll(() => page.evaluate(() => scrollY))
    .toBeGreaterThan(previous);
});

test("空间向量 · 投影、图层、双指和键盘缩放、横屏暗色与重置", async ({
  page,
}, info) => {
  await enter(page, 7);
  await positionBoard(page);
  const before = await point(page, "Q");
  await click(pick(page, "projection", 1), info);
  await positionBoard(page);
  expect(await point(page, "Q")).not.toEqual(before);
  await click(pick(page, "layers", 0), info);
  await expect(line(page, "x")).toHaveCount(0);
  await click(pick(page, "layers", 1), info);
  await expect(page.locator(".sv-plot text")).toHaveCount(0);
  await positionBoard(page);
  const plot = page.locator(".sv-plot");
  if (info.project.name === "android") {
    const r = await plot.boundingBox(),
      cx = r.x + r.width / 2,
      cy = r.y + r.height / 2;
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, d) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: d
          ? [
              { x: cx - d, y: cy, id: 1 },
              { x: cx + d, y: cy, id: 2 },
            ]
          : [],
      });
    try {
      await touch("touchStart", 27);
      for (const d of [31, 36, 42, 49, 54]) await touch("touchMove", d);
      await touch("touchEnd", 0);
    } finally {
      await cdp.detach();
    }
    await expect(page.locator(".sv-scale")).toHaveText("200%");
  } else {
    await plot.press("+");
    await expect(page.locator(".sv-scale")).toHaveText("115%");
  }
  await plot.press("Home");
  await expect(page.locator(".sv-scale")).toHaveText("100%");
  await click(named(page, "放大图形"), info);
  await expect(page.locator(".sv-scale")).toHaveText("122%");
  const size = page.viewportSize();
  if (size.width < size.height)
    await page.setViewportSize({ width: size.height, height: size.width });
  await click(page.locator("#theme"), info);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect
    .poll(() =>
      plot.evaluate((el) => {
        const view = el.querySelector("svg").viewBox.baseVal;
        return Math.max(
          Math.abs(view.width - el.clientWidth),
          Math.abs(view.height - el.clientHeight),
        );
      }),
    )
    .toBe(0);
  await click(page.locator(".sv-board .reset"), info);
  await expect(page.locator(".sv-title")).toHaveText("向量运算");
  await expect(pick(page, "projection", 0)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(line(page, "x")).toHaveCount(1);
  await expect(page.locator(".sv-scale")).toHaveText("100%");
});

test("空间向量 · 方法库定位例题，模型内切换题解、数据和图形", async ({
  page,
}, info) => {
  await page.goto("./#methods");
  const anchor = page.locator('a[href="#spatial?example=5"]');
  await expect(page.locator('a[href^="#spatial?example="]')).toHaveCount(10);
  await anchor.locator("..").locator("summary").click();
  await click(anchor, info);
  await expect(page.locator(".sv-result")).toContainText("135°");
  await expect(page.locator(".lesson[open] summary")).toContainText("二面角");
  await expect(page.locator(".sv-demos button")).toHaveCount(10);
  await click(pick(page, "demos", 9), info);
  await expect(page.locator(".sv-title")).toHaveText("线面角");
  await expect(page.locator(".sv-current")).toHaveText("Q");
  expect(await coordinates(page)).toEqual([2, 0, 1]);
  await expect(page.locator(".sv-result")).toHaveText("PQ ∥ α");
  await expect(page.locator(".lesson[open]").last()).toContainText(
    "唯一满足题意",
  );
  await expect(page.locator(".sv-panel .set-guide details")).toHaveCount(8);
});

test("空间向量 · 实际滑块拖动同步数值，逐帧核对六模式、长公式、极值和退化", async ({
  page,
}, info) => {
  test.setTimeout(150000);
  await enter(page);
  const { width, height } = page.viewportSize();
  const screens = [[width, height]];
  if (width < height) screens.push([height, width], [320, 640]);
  const slider = page.locator(".sv-fields input[type=range]").first();
  await slider.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await frame(page);
  const r = await slider.boundingBox();
  const start = { x: r.x + r.width * 0.68, y: r.y + r.height / 2 };
  await moveVertex(
    page,
    start,
    -r.width * 0.4,
    0,
    info.project.name === "android",
  );
  const x = Number(await slider.inputValue());
  expect(x).toBeLessThan(0);
  await expect(page.locator("#sv-x")).toHaveValue(String(x));
  await page.locator(".sv-board .reset").evaluate((el) => el.click());
  for (const [w, h] of screens) {
    await page.setViewportSize({ width: w, height: h });
    await positionBoard(page);
    const result = await page.locator(".experiment").evaluate(async (root) => {
      const all = (q) => Array.from(root.querySelectorAll(q));
      const nodes = all(
        ".sv-board,.sv-plot,.sv-plot svg,.sv-metrics,.sv-metrics .readout,.sv-panel,.sv-modes,.sv-tools,.sv-points,.sv-fields,.sv-fields .coeff,.sv-fields input,.sv-fields button,.coeff-note,.sv-proof,.sv-steps section,.sv-steps .readout,.sv-block,.sv-modes button,.sv-tools button",
      );
      const fields = all(
        ".readout,button,.coeff label,input[type=text],.sv-steps h3,.sv-board .toolbar",
      );
      const states = () => [
        scrollX,
        scrollY,
        document.documentElement.scrollHeight,
        ...nodes.flatMap((n) => {
          const b = n.getBoundingClientRect();
          return [b.x, b.y, b.width, b.height];
        }),
      ];
      const baseline = states();
      const record = {
        frames: 0,
        shift: 0,
        replaced: false,
        overflow: "",
        issue: "",
        changed: 0,
      };
      const changed = new Set(),
        shots = new Set();
      function snapshot() {
        record.frames++;
        for (const [i, v] of states().entries()) {
          const delta = Math.abs(v - baseline[i]);
          if (delta > record.shift) {
            record.shift = delta;
            record.issue =
              i < 3
                ? ["页面横向滚动", "页面纵向滚动", "页面高度"][i]
                : nodes[Math.floor((i - 3) / 4)].className +
                  " " +
                  ["横坐标", "纵坐标", "宽度", "高度"][(i - 3) % 4];
          }
        }
        record.replaced ||= nodes.some((n) => !n.isConnected);
        for (const field of fields) {
          if (
            field.scrollWidth > field.clientWidth + 1 ||
            field.scrollHeight > field.clientHeight + 1
          )
            record.overflow ||=
              field.value || field.textContent || field.className;
        }
        if (document.documentElement.scrollWidth > innerWidth)
          record.overflow ||= "页面超宽";
        const svg = root.querySelector(".sv-plot svg");
        if (
          /NaN|Infinity|undefined/.test(
            svg.innerHTML + root.querySelector(".sv-steps").textContent,
          )
        )
          record.overflow ||= "非法读数";
        const view = svg.viewBox.baseVal;
        const labels = Array.from(svg.querySelectorAll("text"), (el) => [
          el.textContent,
          el.getBBox(),
        ]);
        for (const [i, [name, r]] of labels.entries()) {
          if (
            r.x < 0 ||
            r.y < 0 ||
            r.x + r.width > view.width ||
            r.y + r.height > view.height
          )
            record.overflow ||= "点名越界 " + name;
          for (const [other, s] of labels.slice(i + 1)) {
            if (
              r.x < s.x + s.width &&
              s.x < r.x + r.width &&
              r.y < s.y + s.height &&
              s.y < r.y + r.height
            )
              record.overflow ||= "点名重叠 " + name + " " + other;
          }
        }
        changed.add(root.querySelector(".sv-metrics").textContent);
        shots.add(svg.innerHTML);
      }
      const advance = async () => {
        await new Promise(requestAnimationFrame);
        snapshot();
      };
      const input = (el, v) => {
        el.value = String(v);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      };
      const ranges = all(".sv-fields input[type=range]");
      const entries = all(".sv-fields input[type=text]");
      const controls = (group) => all(".sv-" + group + " button");
      snapshot();
      for (let x = -10; x <= 10; x += 2) {
        input(ranges[0], x);
        await advance();
      }
      for (const [i, mode] of controls("modes").entries()) {
        mode.click();
        controls("projection")[i % 2].click();
        document.querySelector("#theme").click();
        await advance();
        for (const tool of controls("tools")) {
          tool.click();
          await advance();
        }
        for (const [j, b] of controls("points").entries()) {
          if (b.disabled) continue;
          b.click();
          for (let k = 0; k < 3; k++) {
            const v = (100000000 - 37 * (j + 1) - 23 * k - 13 * j * k) / 1e6;
            input(entries[k], (k + j) % 2 ? -v : v);
          }
        }
        input(entries[3], -99.999999);
        await advance();
        input(entries[3], -0.000001);
        await advance();
        for (const b of controls("points").slice(0, 2)) {
          b.click();
          for (const f of entries.slice(0, 3)) input(f, 0);
        }
        await advance();
      }
      root.querySelector(".sv-board .reset").click();
      await advance();
      record.changed = changed.size;
      record.shots = shots.size;
      return record;
    });
    expect(result.frames).toBe(61);
    expect(result.changed).toBeGreaterThan(23);
    expect(result.shots).toBeGreaterThan(36);
    expect(result.replaced).toBe(false);
    expect(result.overflow).toBe("");
    expect(result.shift, JSON.stringify(result)).toBeLessThan(0.5);
    console.log(
      "空间向量 " +
        info.project.name +
        " " +
        w +
        "×" +
        h +
        "，" +
        result.frames +
        " 帧，最大位移 " +
        result.shift +
        " CSS px",
    );
  }
});

test("空间向量 · 连续旋转双平面，测量实际重绘间隔", async ({ page }, info) => {
  await enter(page, 8);
  await positionBoard(page);
  const result = await page.locator(".sv-plot").evaluate(async (node) => {
    const timer = () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => resolve(performance.now())),
      );
    const snapshots = new Set(),
      times = [];
    const key = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
    });
    await timer();
    for (let i = 0; i < 32; i++) {
      node.dispatchEvent(key);
      times.push(await timer());
      snapshots.add(node.querySelector("[data-sv-plane]").getAttribute("d"));
    }
    const gaps = times
      .slice(1)
      .map((v, i) => v - times[i])
      .sort((a, b) => a - b);
    return {
      states: snapshots.size,
      fps: (1000 * gaps.length) / (times.at(-1) - times[0]),
      p95: gaps[Math.ceil(0.95 * gaps.length) - 1],
    };
  });
  expect(result.states).toBe(32);
  expect(result.fps).toBeGreaterThan(0);
  expect(result.p95).toBeGreaterThan(0);
  console.log(
    "空间向量连续重绘 " +
      info.project.name +
      "，" +
      result.states +
      " 个不同视角，" +
      result.fps.toFixed(1) +
      " 帧/秒，帧间隔第 95 百分位 " +
      result.p95.toFixed(1) +
      " 毫秒",
  );
});

test("空间向量 · 自由实验室连续四次进出，取消绘制并释放手势和观察器", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const live = new Set(),
      handlers = new Map();
    const original = window.ResizeObserver;
    window.ResizeObserver = class extends original {
      observe(el, ...args) {
        if (el.matches(".sv-plot")) live.add(this);
        return super.observe(el, ...args);
      }
      disconnect() {
        live.delete(this);
        return super.disconnect();
      }
    };
    const add = EventTarget.prototype.addEventListener,
      remove = EventTarget.prototype.removeEventListener;
    EventTarget.prototype.addEventListener = function (type, fn, ...args) {
      if (this instanceof HTMLElement && this.matches(".sv-plot")) {
        if (!handlers.has(fn)) handlers.set(fn, new Set());
        handlers.get(fn).add(type);
      }
      return add.call(this, type, fn, ...args);
    };
    EventTarget.prototype.removeEventListener = function (type, fn, ...args) {
      const types = handlers.get(fn);
      if (types) {
        types.delete(type);
        if (types.size === 0) handlers.delete(fn);
      }
      return remove.call(this, type, fn, ...args);
    };
    window.spatialResources = () => ({
      observers: live.size,
      handlers: handlers.size,
    });
  });
  await page.goto("./#lab");
  const tab = named(page, "空间向量与立体几何综合实验室");
  for (let i = 0; i < 4; i++) {
    await tab.evaluate((btn) => btn.click());
    await expect(page.locator(".sv-plot svg")).toBeVisible();
    if (!i) {
      await pick(page, "demos", 5).evaluate((btn) => btn.click());
      await expect(page.locator(".sv-solution")).toContainText("垂足 H(6,0,0)");
      await expect(page.locator(".sv-title")).toHaveText("求距离");
    }
    const result = await page.evaluate(() => {
      const start = window.spatialResources();
      const request = window.requestAnimationFrame,
        cancel = window.cancelAnimationFrame;
      const ids = new Set();
      window.requestAnimationFrame = (callback) => {
        const id = request.call(window, callback);
        ids.add(id);
        return id;
      };
      window.cancelAnimationFrame = (id) => {
        ids.delete(id);
        cancel.call(window, id);
      };
      document
        .querySelector(".sv-plot")
        .dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
      const queued = ids.size;
      window.requestAnimationFrame = request;
      document.querySelector(".tabs button").click();
      window.cancelAnimationFrame = cancel;
      return {
        start,
        queued,
        pending: ids.size,
        after: window.spatialResources(),
      };
    });
    expect(result.start.observers).toBe(1);
    expect(result.start.handlers).toBeGreaterThan(0);
    expect(result.queued).toBe(1);
    expect(result.pending).toBe(0);
    expect(result.after).toEqual({ observers: 0, handlers: 0 });
    await expect(page.locator(".sv-plot")).toHaveCount(0);
  }
  console.log(
    "空间向量退出 " +
      info.project.name +
      "，4 次挂载后待绘制帧、观察器和手势监听均归零",
  );
});
