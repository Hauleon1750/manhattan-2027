import { test, expect } from "@playwright/test";
import { moveVertex, positionBoard } from "./geometry-actions.mjs";

const failures = new WeakMap();
test.beforeEach(({ page }) => {
  const list = [];
  failures.set(page, list);
  page.on("pageerror", (e) => list.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) list.push(r.url());
  });
});
test.afterEach(({ page }) => expect(failures.get(page)).toEqual([]));

const ready = async (page, suffix = "") => {
  await page.goto("./#solids" + suffix);
  await expect(page.locator(".sl-plot svg")).toBeVisible();
};
const pick = (page, selector, index) =>
  page.locator(selector + " button").nth(index);
const named = (page, name) => page.getByRole("button", { name, exact: true });
const pathOf = (page) =>
  page.locator('.sl-plot [data-sp="visible"]').getAttribute("d");
const act = (node, info) =>
  info.project.use.hasTouch ? node.tap() : node.click();
const frame = (page) => page.evaluate(() => new Promise(requestAnimationFrame));

test("立体几何 · 延迟加载，WebGL 不可用或丢失时仍可观察和重置", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    window.glCalls = 0;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type.includes("webgl")) {
        window.glCalls++;
        return null;
      }
      return original.call(this, type, ...args);
    };
  });
  await page.goto("./#curve");
  await expect(page.locator(".plot svg")).toBeVisible();
  const chunks = () =>
    page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .map((e) => e.name)
        .filter((url) => /\/solids-lab-.*\.js/.test(url)),
    );
  expect(await chunks()).toHaveLength(0);
  await ready(page);
  expect(await chunks()).toHaveLength(1);
  await page.locator(".sl-plot").evaluate((el) => {
    el.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    el.dispatchEvent(new Event("webglcontextrestored"));
  });
  await act(pick(page, ".sl-choices", 3), info);
  await expect(page.locator(".sl-title")).toHaveText("正四棱锥");
  await expect(page.locator(".sl-volume")).toHaveText("= 48");
  await act(page.locator(".sl-board .reset"), info);
  await expect(page.locator(".sl-title")).toHaveText("正方体");
  await expect(page.locator(".sl-area")).toHaveText("= 96");
  await expect(page.locator(".sl-volume")).toHaveText("= 64");
  expect(await page.evaluate(() => window.glCalls)).toBe(0);
});

test("立体几何 · 尺寸输入、滑块和精度边界，圆台半径次序必须有效", async ({
  page,
}) => {
  await ready(page);
  const field = page.locator("#sl-size-0"),
    range = page.locator(".sl-dimensions input[type=range]").first();
  const initial = await pathOf(page);
  await field.fill("1.2");
  await expect(range).toHaveValue("1.2");
  await expect(page.locator(".sl-area")).toHaveText("= 8.64");
  await expect(page.locator(".sl-volume")).toHaveText("= 1.728");
  expect(await pathOf(page)).not.toBe(initial);
  const original = await pathOf(page);
  for (const bad of ["0", "-1", "1/2", "0.0000001", "100.000001", "非数字"]) {
    await field.fill(bad);
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator(".sl-dimensions .error")).toContainText(
      "输入无效",
    );
    expect(await pathOf(page)).toBe(original);
  }
  await field.press("Escape");
  await expect(field).toHaveValue("1.2");
  await field.fill("0.000001");
  await expect(page.locator(".sl-volume")).toHaveText("= 1×10⁻¹⁸");
  await field.fill("99.999999");
  await expect(range).toHaveValue("99.999999");
  await expect(page.locator(".sl-volume")).toHaveText("≈ 999999.97");
  await field.fill("100");
  await expect(page.locator(".sl-volume")).toHaveText("= 1000000");
  await range.press("ArrowLeft");
  await expect(field).toHaveValue("99.9");
  await pick(page, ".sl-choices", 7).click();
  const prior = await pathOf(page);
  await field.fill("1");
  await expect(page.locator(".sl-dimensions .error")).toContainText("R > r");
  expect(await pathOf(page)).toBe(prior);
  await field.fill("0.1");
  await expect(page.locator(".sl-dimensions .error")).toContainText("R > r");
  await field.fill("1.000001");
  await expect(page.locator(".sl-dimensions .error")).toHaveText("");
  expect(await pathOf(page)).not.toBe(prior);
});

test("立体几何 · 三视图等比例，投影、图层、透明度及转屏联动", async ({
  page,
}, info) => {
  await ready(page);
  await act(pick(page, ".sl-choices", 1), info);
  const dimensions = [5, 3, 4];
  const ratios = [
    [0, 2],
    [1, 2],
    [0, 1],
  ];
  let worldScale;
  for (const [i, [horizontal, vertical]] of ratios.entries()) {
    await act(pick(page, ".sl-views", i + 1), info);
    await expect(pick(page, ".sl-views", i + 1)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const [w, h] = await page
      .locator('.sl-plot [data-sp="visible"]')
      .evaluate((el) => {
        const box = el.getBBox();
        return [box.width, box.height];
      });
    const scale = w / dimensions[horizontal];
    expect(h / dimensions[vertical]).toBeCloseTo(scale, 2);
    if (worldScale !== undefined) expect(scale).toBeCloseTo(worldScale, 2);
    worldScale = scale;
  }
  await act(pick(page, ".sl-views", 0), info);
  const initial = await pathOf(page);
  await act(pick(page, ".sl-projection", 1), info);
  await expect(page.locator(".sl-plot svg")).toHaveAttribute(
    "aria-label",
    /透视投影/,
  );
  expect(await pathOf(page)).not.toBe(initial);
  for (const [i, part] of ["hidden", "labels", "guides"].entries()) {
    const selector = '.sl-plot [data-sp="' + part + '"]';
    await expect(page.locator(selector)).toHaveCount(1);
    await act(pick(page, ".sl-layers", i), info);
    await expect(page.locator(selector)).toHaveCount(0);
  }
  const transparency = page.getByRole("slider", { name: "表面透明度" });
  await transparency.press("End");
  await expect(page.locator(".sl-alpha")).toHaveText("100%");
  await expect(page.locator('.sl-plot [data-sp="mesh"]>g')).toHaveAttribute(
    "opacity",
    "0",
  );
  await transparency.press("Home");
  await expect(page.locator('.sl-plot [data-sp="mesh"]>g')).toHaveAttribute(
    "opacity",
    "1",
  );
  const size = page.viewportSize();
  if (size.width < size.height)
    await page.setViewportSize({ width: size.height, height: size.width });
  await act(page.locator("#theme"), info);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect
    .poll(() =>
      page.locator(".sl-plot").evaluate((el) => {
        const { width, height } = el.querySelector("svg").viewBox.baseVal;
        return Math.max(
          Math.abs(width - el.clientWidth),
          Math.abs(height - el.clientHeight),
        );
      }),
    )
    .toBe(0);
  await expect(page.locator(".sl-title")).toHaveText("长方体");
});

test("立体几何 · 拖动旋转、双指缩放和键盘等效操作，图外仍可滚动", async ({
  page,
}, info) => {
  await ready(page);
  await positionBoard(page);
  const plot = page.locator(".sl-plot");
  const r = await plot.boundingBox(),
    start = { x: r.x + r.width * 0.45, y: r.y + r.height * 0.5 };
  const path = await pathOf(page),
    scroll = await page.evaluate(() => scrollY);
  const isAndroid = info.project.name === "android";
  await moveVertex(page, start, 65, 23, isAndroid);
  await frame(page);
  expect(await pathOf(page)).not.toBe(path);
  expect(await page.evaluate(() => scrollY)).toBe(scroll);
  if (isAndroid) {
    const cdp = await page.context().newCDPSession(page);
    const send = (type, d) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: d
          ? [
              { x: start.x - d, y: start.y, id: 1 },
              { x: start.x + d, y: start.y, id: 2 },
            ]
          : [],
      });
    try {
      await send("touchStart", 26);
      for (const d of [29, 34, 38, 43, 49, 52]) await send("touchMove", d);
      await send("touchEnd", 0);
    } finally {
      await cdp.detach();
    }
    await expect(page.locator(".sl-scale")).toHaveText("200%");
    expect(await page.evaluate(() => scrollY)).toBe(scroll);
  } else {
    await plot.press("+");
    await expect(page.locator(".sl-scale")).toHaveText("115%");
  }
  await act(pick(page, ".sl-views", 0), info);
  await expect(page.locator(".sl-scale")).toHaveText("100%");
  await expect.poll(() => pathOf(page)).toBe(path);
  await plot.press("ArrowRight");
  await expect.poll(() => pathOf(page)).not.toBe(path);
  await plot.press("Home");
  await expect.poll(() => pathOf(page)).toBe(path);
  await act(named(page, "放大图形"), info);
  await expect(page.locator(".sl-scale")).toHaveText("122%");
  await act(named(page, "缩小图形"), info);
  await expect(page.locator(".sl-scale")).toHaveText("100%");
  await page.mouse.move(8, 120);
  const beforeScroll = await page.evaluate(() => scrollY);
  // Mobile WebKit does not expose mouse.wheel. Exercise a real key
  // scroll there, a native swipe on Android, and a desktop wheel.
  if (isAndroid) await moveVertex(page, { x: 8, y: 530 }, 0, -160, true);
  else if (info.project.use.hasTouch) await page.keyboard.press("PageDown");
  else await page.mouse.wheel(0, 180);
  await expect
    .poll(() => page.evaluate(() => scrollY))
    .toBeGreaterThan(beforeScroll);
});

test("立体几何 · 展开动画暂停续播、回折与表面积体积联动", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
  await ready(page);
  const action = pick(page, ".sl-net-actions", 1),
    net = page.getByRole("slider", { name: "展开进度" });
  const click = async (node) => node.evaluate((el) => el.click());
  await click(action);
  await expect(action).toHaveText("暂停");
  await page.clock.fastForward(850);
  const percent = Number(await net.inputValue());
  expect(percent).toBeGreaterThan(0);
  expect(percent).toBeLessThan(100);
  await click(action);
  await expect(action).toHaveText("继续");
  await page.clock.fastForward(1000);
  await expect(net).toHaveValue(String(percent));
  await click(action);
  await page.clock.fastForward(3000);
  await expect(net).toHaveValue("100");
  await expect(action).toHaveText("折回");
  await expect(page.locator('[data-sp="net"]')).toBeVisible();
  await expect(page.locator(".sl-area")).toHaveText("= 96");
  await click(action);
  await page.clock.fastForward(3000);
  await expect(net).toHaveValue("0");
  await expect(page.locator('[data-sp="mesh"]')).toBeVisible();
  await click(pick(page, ".sl-choices", 6));
  await click(page.locator(".sl-surface"));
  await expect(net).toHaveValue("100");
  await expect(page.locator(".sl-net")).toContainText("216°");
  await click(page.locator(".sl-volume-check"));
  await expect(net).toHaveValue("0");
  await click(pick(page, ".sl-choices", 8));
  await expect(action).toBeDisabled();
  await expect(net).toBeDisabled();
  await expect(page.locator(".sl-net")).toContainText("不能");
});

test("立体几何 · 由例题载入圆台，检验内切临界值和外接球", async ({
  page,
}, info) => {
  await ready(page, "?example=8");
  await expect(page.locator(".sl-title")).toHaveText("圆台");
  await expect(page.locator(".sl-relation")).toContainText("ρ ≈ 2");
  await expect(page.locator('.sl-plot [data-sp="ball"]')).toBeVisible();
  await expect(page.locator(".lesson[open] summary")).toContainText("圆台");
  await page.locator("#sl-size-2").fill("4.000001");
  await expect(page.locator(".sl-relation")).toContainText("不存在同轴内切球");
  await expect(page.locator('.sl-plot [data-sp="ball"]')).toHaveCount(0);
  await act(pick(page, ".sl-relations", 2), info);
  await expect(page.locator('.sl-plot [data-sp="ball"]')).toBeVisible();
  await expect(page.locator(".sl-relation")).toContainText("球心位置");
  await act(pick(page, ".sl-demos", 5), info);
  await expect(page.locator(".sl-title")).toHaveText("圆柱");
  await expect(page.locator("#sl-size-0")).toHaveValue("3");
  await expect(page.locator("#sl-size-1")).toHaveValue("6");
  await expect(page.locator(".sl-relation")).toContainText("ρ ≈ 3");
});
test("立体几何 · 九种预设、配球和展开逐帧保持图框、滑块和公式区域", async ({
  page,
}, info) => {
  test.setTimeout(100000);
  await ready(page);
  const { width, height } = page.viewportSize();
  const sizes = [[width, height]];
  if (width < height) sizes.push([height, width], [320, 640]);
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h });
    await positionBoard(page);
    const result = await page.locator(".experiment").evaluate(async (root) => {
      const nodes = Array.from(
        root.querySelectorAll(
          ".sl-board,.sl-plot,.sl-metrics,.sl-metrics .readout,.sl-panel,.sl-choices,.sl-dimensions,.sl-dimensions .coeff,.sl-dimensions .coeff:first-child input,.sl-block,.sl-block .readout,.sl-block button,.sl-block input,.coeff-note",
        ),
      );
      const fields = Array.from(
        root.querySelectorAll(".readout,button,.coeff label,input[type=text]"),
      );
      const states = () => [
        scrollX,
        scrollY,
        document.documentElement.scrollHeight,
        ...nodes.flatMap((n) => {
          const box = n.getBoundingClientRect();
          return [box.x, box.y, box.width, box.height];
        }),
      ];
      const baseline = states();
      const data = {
        frames: 0,
        shift: 0,
        replaced: false,
        overflow: "",
        issue: "",
        changed: 0,
      };
      const changed = new Set();
      const frame = () => new Promise(requestAnimationFrame);
      function sample() {
        data.frames++;
        const positions = states();
        for (let i = 0; i < positions.length; i++) {
          const difference = Math.abs(baseline[i] - positions[i]);
          if (difference > data.shift) {
            data.shift = difference;
            data.issue =
              i < 3
                ? ["横向滚动", "竖向滚动", "页面高度"][i]
                : nodes[Math.floor((i - 3) / 4)].className;
          }
        }
        data.replaced ||= nodes.some((n) => !n.isConnected);
        for (const el of fields)
          if (
            el.scrollWidth > el.clientWidth + 1 ||
            el.scrollHeight > el.clientHeight + 1
          )
            data.overflow ||= el.value || el.textContent || el.className;
        if (document.documentElement.scrollWidth > innerWidth)
          data.overflow ||= "页面超宽";
        const svg = root.querySelector(".sl-plot svg");
        const box = svg.viewBox.baseVal;
        const text = Array.from(svg.querySelectorAll("text"), (v) => [
          v.textContent,
          v.getBBox(),
        ]);
        for (const [i, [label, r]] of text.entries()) {
          if (
            r.x < 0 ||
            r.y < 0 ||
            r.x + r.width > box.width ||
            r.y + r.height > box.height
          )
            data.overflow ||= "标注越界 " + label;
          for (const [z, s] of text.slice(i + 1)) {
            if (
              r.x < s.x + s.width &&
              s.x < r.x + r.width &&
              r.y < s.y + s.height &&
              s.y < r.y + r.height
            )
              data.overflow ||= "标注重叠 " + label + " " + z;
          }
        }
        changed.add(svg.getAttribute("aria-label"));
      }
      const controls = (selector) =>
        root.querySelectorAll(selector + " button");
      const input = (el, n) => {
        el.value = String(n);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      };
      sample();
      for (const [n, b] of Array.from(controls(".sl-choices")).entries()) {
        b.click();
        controls(".sl-projection")[n % 2].click();
        await frame();
        sample();
        for (const k of [1, 2]) {
          controls(".sl-relations")[k].click();
          await frame();
          sample();
        }
        document.querySelector("#theme").click();
        if (n < 8) {
          input(root.querySelector('[aria-label="展开进度"]'), 100);
          await frame();
          sample();
        }
        input(root.querySelector("#sl-size-0"), 99.999999);
        await frame();
        sample();
      }
      root.querySelector(".reset").click();
      await frame();
      sample();
      data.changed = changed.size;
      return data;
    });
    expect(result.changed).toBeGreaterThanOrEqual(17);
    expect(result.frames).toBeGreaterThan(40);
    expect(result.replaced).toBe(false);
    expect(result.overflow).toBe("");
    expect(result.shift, JSON.stringify(result)).toBeLessThan(0.5);
    console.log(
      "立体几何 " +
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

test("立体几何 · 持续旋转圆台并测量真实重绘帧间隔", async ({ page }, info) => {
  await ready(page, "?example=8");
  await positionBoard(page);
  const result = await page.locator(".sl-plot").evaluate(async (node) => {
    const timer = () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => resolve(performance.now())),
      );
    const snapshots = new Set();
    const times = [];
    const key = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
    });
    await timer();
    for (let i = 0; i < 32; i++) {
      node.dispatchEvent(key);
      const now = await timer();
      times.push(now);
      snapshots.add(
        node.querySelector('[data-sp="visible"]').getAttribute("d"),
      );
    }
    const gaps = times
      .slice(1)
      .map((v, i) => v - times[i])
      .sort((a, b) => a - b);
    return {
      intervals: gaps.length,
      states: snapshots.size,
      fps: (1000 * gaps.length) / (times.at(-1) - times[0]),
      p95: gaps[Math.ceil(0.95 * gaps.length) - 1],
    };
  });
  expect(result.states).toBe(32);
  expect(result.fps).toBeGreaterThan(0);
  expect(result.p95).toBeGreaterThan(0);
  console.log(
    "三维连续重绘 " +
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

test("立体几何 · 自由实验室重复进出，释放观察器、手势、全局事件及待绘制帧", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const observers = new Set(),
      listeners = new Map();
    const base = window.ResizeObserver;
    window.ResizeObserver = class extends base {
      observe(el, ...args) {
        if (el.matches(".sl-plot")) observers.add(this);
        return super.observe(el, ...args);
      }
      disconnect() {
        observers.delete(this);
        return super.disconnect();
      }
    };
    const add = EventTarget.prototype.addEventListener,
      remove = EventTarget.prototype.removeEventListener;
    EventTarget.prototype.addEventListener = function (type, fn, ...args) {
      if (
        (this instanceof HTMLElement && this.matches(".sl-plot")) ||
        (this === document &&
          type === "visibilitychange" &&
          document.querySelector(".sl-plot"))
      ) {
        if (!listeners.has(fn)) listeners.set(fn, new Set());
        listeners.get(fn).add(type);
      }
      return add.call(this, type, fn, ...args);
    };
    EventTarget.prototype.removeEventListener = function (type, fn, ...args) {
      if (listeners.has(fn)) {
        const types = listeners.get(fn);
        types.delete(type);
        if (!types.size) listeners.delete(fn);
      }
      return remove.call(this, type, fn, ...args);
    };
    window.liveSolidResources = () => ({
      observers: observers.size,
      listeners: listeners.size,
    });
  });
  await page.goto("./#lab");
  const tab = named(page, "立体几何基础与三维实验室");
  for (let i = 0; i < 4; i++) {
    await tab.evaluate((el) => el.click());
    await expect(page.locator(".sl-plot svg")).toBeVisible();
    if (!i) {
      await pick(page, ".sl-demos", 2).evaluate((el) => el.click());
      await expect(page.locator(".sl-solution")).toContainText("底面周长为 12");
      await expect(page.locator(".sl-title")).toHaveText("三棱柱");
    }
    const result = await page.evaluate(() => {
      const initial = window.liveSolidResources();
      const request = window.requestAnimationFrame,
        cancel = window.cancelAnimationFrame;
      const ids = new Set();
      window.requestAnimationFrame = (cb) => {
        const id = request.call(window, cb);
        ids.add(id);
        return id;
      };
      window.cancelAnimationFrame = (id) => {
        ids.delete(id);
        cancel.call(window, id);
      };
      document.querySelector(".sl-net-actions button:nth-child(2)").click();
      document
        .querySelector(".sl-plot")
        .dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
      document.querySelector(".sl-net-actions button:nth-child(2)").click();
      const queued = ids.size;
      window.requestAnimationFrame = request;
      document.querySelector(".tabs button").click();
      window.cancelAnimationFrame = cancel;
      return {
        initial,
        queued,
        pending: ids.size,
        after: window.liveSolidResources(),
      };
    });
    expect(result.initial.observers).toBe(1);
    expect(result.initial.listeners).toBeGreaterThan(0);
    expect(result.queued).toBeGreaterThanOrEqual(2);
    expect(result.pending).toBe(0);
    expect(result.after).toEqual({ observers: 0, listeners: 0 });
    await expect(page.locator(".sl-plot")).toHaveCount(0);
  }
  console.log(
    "三维退出 " +
      info.project.name +
      "，4 次挂载，待绘制帧、观察器及手势和全局监听均归零",
  );
});

test("立体几何 · 保留图板根节点，逐次比对模型、配球、展开和图层的完整图元", async ({
  page,
}) => {
  await ready(page);
  const result = await page.locator(".experiment").evaluate(async (root) => {
    const plot = root.querySelector(".sl-plot");
    const initial = plot.firstElementChild;
    const native = Object.getOwnPropertyDescriptor(
      Element.prototype,
      "innerHTML",
    );
    let source = "",
      checks = 0,
      issue = "";
    // Observe only markup emitted by the live renderer. Parse a second
    // copy off-screen to verify every tag, attribute and text node.
    Object.defineProperty(Element.prototype, "innerHTML", {
      ...native,
      set(value) {
        if (typeof value === "string" && value.startsWith("<svg "))
          source = value;
        native.set.call(this, value);
      },
    });
    const reference = document.createElement("template");
    function compare(step) {
      if (!source) throw Error("未捕获当前图形 " + step);
      native.set.call(reference, source);
      if (
        !plot.firstElementChild.isEqualNode(reference.content.firstElementChild)
      )
        issue ||= step;
      checks++;
      source = "";
    }
    const buttons = (selector) =>
      Array.from(root.querySelectorAll(selector + " button"));
    try {
      for (const [i, b] of buttons(".sl-choices").entries()) {
        b.click();
        compare("切换模型 " + i);
        buttons(".sl-projection")[i % 2].click();
        compare("切换投影 " + i);
        for (const index of [1, 2]) {
          buttons(".sl-relations")[index].click();
          compare("配球 " + i + " " + index);
        }
        if (i !== 8) {
          const progress = root.querySelector('[aria-label="展开进度"]');
          for (const n of [31, 100, 0]) {
            progress.value = String(n);
            progress.dispatchEvent(new Event("input", { bubbles: true }));
            compare("展开 " + i + " " + n);
          }
        }
        for (const layer of buttons(".sl-layers")) {
          layer.click();
          compare("图层 " + i + " " + layer.textContent);
        }
      }
      root.querySelector(".reset").click();
      compare("重置");
      const edge = plot.querySelector('[data-sp="visible"]');
      plot.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
      await new Promise(requestAnimationFrame);
      compare("旋转");
      return {
        issue,
        checks,
        sameRoot: initial === plot.firstElementChild,
        sameEdge: edge === plot.querySelector('[data-sp="visible"]'),
      };
    } finally {
      Object.defineProperty(Element.prototype, "innerHTML", native);
    }
  });
  expect(result.issue).toBe("");
  expect(result.checks).toBe(89);
  expect(result.sameRoot).toBe(true);
  expect(result.sameEdge).toBe(true);
});

test("立体几何 · 平板竖屏将棱长滑块居中后可触及整行", async ({ page }) => {
  await ready(page);
  const field = page.locator(".sl-dimensions input[type=range]").first();
  for (const [width, height] of [
    [621, 700],
    [768, 880],
    [768, 881],
    [768, 1024],
    [840, 1120],
  ]) {
    await page.setViewportSize({ width, height });
    const misses = await field.evaluate(async (el) => {
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
      const r = el.getBoundingClientRect();
      scrollBy(0, r.y + r.height / 2 - innerHeight / 2);
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const b = el.getBoundingClientRect();
      const x = b.left + b.width / 2;
      return [b.top + 1, b.top + b.height / 2, b.bottom - 1].filter(
        (y) => document.elementFromPoint(x, y) !== el,
      );
    });
    expect(misses, width + "×" + height).toEqual([]);
  }
});

test("立体几何 · 小球的完整有效数字和十的幂在宽字体下不溢出", async ({
  page,
}) => {
  await ready(page);
  await pick(page, ".sl-choices", 8).click();
  const metrics = page.locator(".sl-metrics");
  await metrics.evaluate((el) =>
    el.style.setProperty("--serif", '"DejaVu Serif", serif'),
  );
  const sizes = async () =>
    metrics.locator(".readout").evaluateAll(async (boxes) => {
      await document.fonts.ready;
      return boxes.map((el) => [
        el.clientWidth,
        el.clientHeight,
        Math.max(
          0,
          el.scrollWidth - el.clientWidth,
          el.scrollHeight - el.clientHeight,
        ),
      ]);
    });
  for (const width of [320, 375, 390, 412, 430, 768]) {
    await page.setViewportSize({ width, height: 844 });
    const radius = page.locator("#sl-size-0");
    await radius.fill("3");
    const baseline = await sizes();
    await radius.fill("0.000001");
    await expect(metrics.locator(".readout")).toHaveText([
      "≈ 1.2566371×10⁻¹¹",
      "≈ 4.1887902×10⁻¹⁸",
    ]);
    const changed = await sizes();
    expect(
      changed.map((s) => s[2]),
      width + "px",
    ).toEqual([0, 0]);
    expect(changed).toEqual(baseline);
  }
});
