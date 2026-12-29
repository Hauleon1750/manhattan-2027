import { test, expect } from "@playwright/test";
import { positionBoard, moveVertex } from "./geometry-actions.mjs";

const title = "空间位置关系与动态截面实验室";
const problems = new WeakMap();
test.beforeEach(async ({ page }) => {
  const errors = [];
  problems.set(page, errors);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
});
test.afterEach(({ page }) => expect(problems.get(page)).toEqual([]));
async function launch(page, example = "") {
  await page.goto("./#sections" + (example ? "?example=" + example : ""));
  await expect(page.locator(".sc-plot svg")).toBeVisible();
}
const read = (page, s) => page.locator('[data-sc="' + s + '"]');
const button = (page, s) => page.getByRole("button", { name: s, exact: true });
const point = (el) =>
  el.evaluate((node) => {
    const b = node.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });

test("动态截面 · 仅在打开后加载空间图板，重复进入与及时离开", async ({
  page,
}) => {
  await page.goto("./#models");
  await expect(page.locator('.card[href="#sections"]')).toBeVisible();
  const chunks = () =>
    page.evaluate(
      () =>
        performance
          .getEntriesByType("resource")
          .filter((r) => /sections-lab-.*\.js/.test(r.name)).length,
    );
  expect(await chunks()).toBe(0);
  await page.locator('.card[href="#sections"]').click();
  await expect(page.locator(".sc-plot svg")).toBeVisible();
  expect(await chunks()).toBe(1);
  await page.goto("./#lab");
  for (let j = 0; j < 3; j++) {
    await button(page, title).click();
    await expect(read(page, "name")).toHaveText("六边形");
    await button(page, "播放轨迹").click();
    const former = await page.locator(".sc-plot").elementHandle();
    await button(page, "二次函数与零点").click();
    await expect(page.locator("#num-a")).toBeVisible();
    await expect(page.locator(".sc-plot")).toHaveCount(0);
    const released = await former.evaluate(async (node) => {
      const content = node.innerHTML;
      const event = new KeyboardEvent("keydown", {
        key: "ArrowRight",
        cancelable: true,
      });
      node.dispatchEvent(event);
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      return (
        !node.isConnected &&
        node.innerHTML === content &&
        !event.defaultPrevented
      );
    });
    await former.dispose();
    expect(released).toBe(true);
  }
  await button(page, title).click();
  await expect(page.locator("#num-t")).toHaveValue("0.5");
  await expect(button(page, "播放轨迹")).toBeVisible();
});
test("动态截面 · 八种典型切法与独显、辅助线、点名一一对应", async ({
  page,
}) => {
  await launch(page);
  for (const [preset, count, name] of [
    ["三角形", 3, "三角形"],
    ["四边形", 4, "四边形"],
    ["五边形", 5, "五边形"],
    ["六边形", 6, "六边形"],
    ["过顶点", 1, "单点"],
    ["沿棱", 2, "线段"],
    ["重合面", 4, "面重合"],
    ["无交点", 0, "无交点"],
  ]) {
    await button(page, preset).click();
    await expect(read(page, "name")).toHaveText(name);
    await expect(page.locator("[data-sc-cross]")).toHaveCount(count);
    const rows = await page
      .locator(".sc-table tbody tr td:first-child")
      .allTextContents();
    expect(rows.filter((s) => s !== "—")).toHaveLength(count);
    if (count < 3) await expect(read(page, "area")).toHaveText("0");
  }
  await button(page, "六边形").click();
  await button(page, "截面独显").click();
  await expect(page.locator("[data-sc-grip]")).toHaveCount(0);
  await expect(page.locator("[data-sc-cross]")).toHaveCount(6);
  await expect(read(page, "area")).toHaveText("≈ 5.196152");
  await expect(page.locator(".sc-plot text")).toHaveCount(6);
  await button(page, "点名").click();
  await expect(page.locator(".sc-plot text")).toHaveCount(0);
  const count = await page.locator(".sc-plot path").count();
  await button(page, "辅助线").click();
  expect(await page.locator(".sc-plot path").count()).toBe(count - 3);
  await button(page, "重置").click();
  await expect(page.locator("[data-sc-grip]")).toBeVisible();
});
test("动态截面 · 平面竖拖、空白旋转、复原和横屏换肤", async ({
  page,
}, info) => {
  await launch(page);
  await positionBoard(page);
  const grip = page.locator("[data-sc-grip]");
  const xy = await point(grip);
  const scroll = await page.evaluate(() => scrollY);
  await moveVertex(page, xy, 0, -24, info.project.name === "android");
  const h = Number(await page.locator("#num-h").inputValue());
  expect(h).toBeGreaterThan(0);
  expect(
    Number(
      await page.locator(".sc-plane input[type=range]").first().inputValue(),
    ),
  ).toBeCloseTo(h, 6);
  expect(await page.evaluate(() => scrollY)).toEqual(scroll);
  const diagram = page.locator(".sc-plot svg");
  const original = await diagram.innerHTML();
  const bounds = await diagram.boundingBox();
  await moveVertex(
    page,
    { x: bounds.x + 14, y: bounds.y + 15 },
    60,
    16,
    info.project.name === "android",
  );
  await expect.poll(() => diagram.innerHTML()).not.toBe(original);
  await button(page, "复原视角").click();
  await expect.poll(() => diagram.innerHTML()).toBe(original);
  await button(page, "透视").click();
  await expect.poll(() => diagram.innerHTML()).not.toBe(original);
  const area = await read(page, "area").textContent();
  await page.locator("#theme").click();
  await page.setViewportSize({ width: 812, height: 375 });
  await expect(read(page, "area")).toHaveText(area);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBe(0);
});
test("动态截面 · 高度、双向倾角、极小切口、无效输入及换轴", async ({
  page,
}) => {
  await launch(page);
  const h = page.locator("#num-h");
  await h.fill("1");
  await page.locator("#num-v").fill("0");
  await page.locator("#num-u").fill("0.000001");
  await expect(page.locator(".sc-angles output").first()).toHaveText(
    "≈0.000057°",
  );
  await expect(read(page, "name")).toHaveText("四边形");
  await page.locator("#num-u").fill("4");
  await page.locator("#num-v").fill("4");
  await h.fill("8.999999");
  const coords = await page
    .locator(".sc-table tbody td:last-child")
    .allTextContents();
  expect(new Set(coords.slice(0, 3)).size).toBe(3);
  expect(coords).toContain("(−1, −0.99999975, 1)");
  await button(page, "六边形").click();
  await h.fill("2.999999");
  await expect(read(page, "name")).toHaveText("三角形");
  await expect(read(page, "area")).not.toHaveText("0");
  await h.fill("3");
  await expect(read(page, "name")).toHaveText("单点");
  await h.fill("3.000001");
  await expect(read(page, "name")).toHaveText("无交点");
  for (const wrong of ["−10.000001", "1.1111111", "无效"]) {
    await h.fill(wrong);
    await expect(h).toHaveAttribute("aria-invalid", "true");
    await expect(read(page, "name")).toHaveText("无交点");
  }
  await h.press("Escape");
  await expect(h).toHaveValue("3.000001");
  await button(page, "四边形").click();
  await button(page, "x 轴").click();
  await expect(read(page, "angle")).toHaveText("90°");
  await expect(read(page, "area")).toHaveText("≈ 4");
  for (const [id, angle, target] of [
    ["u", "45", "1"],
    ["v", "-45", "-1"],
  ]) {
    await page.locator("#sc-angle-" + id).evaluate((el, v) => {
      el.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, angle);
    await expect(page.locator("#num-" + id)).toHaveValue(target);
  }
  await expect(read(page, "equation")).toHaveText("x = y − z");
  await expect(read(page, "name")).toHaveText("六边形");
  await button(page, "三棱锥").click();
  await expect(read(page, "name")).toHaveText("三角形");
  await expect(read(page, "area")).toHaveText("≈ 0.5");
});
test("空间关系 · 异面垂直、平行、重合、线在平面内、斜交", async ({ page }) => {
  await launch(page, "5");
  await expect(read(page, "lines")).toHaveText("AB 与 FG 异面且垂直");
  await expect(read(page, "linePlane")).toContainText("平行");
  await page.locator("#sc-n").selectOption("CD");
  await expect(read(page, "lines")).toContainText("平行");
  await page.locator("#sc-n").selectOption("AB");
  await expect(read(page, "lines")).toContainText("重合");
  await page.locator("#num-h").fill("-1");
  await expect(read(page, "linePlane")).toContainText("直线在面内");
  await expect(read(page, "planes")).toContainText("重合");
  await page.locator("#sc-m").selectOption("AE");
  await page.locator("#sc-beta").selectOption("ABE");
  await expect(read(page, "linePlane")).toContainText("垂直");
  await expect(read(page, "planes")).toContainText("垂直");
  await page.locator("#num-u").fill("0.000001");
  await expect(read(page, "linePlane")).toContainText("斜交");
});
test("空间关系 · P 的真实轨迹、投影拖动、动画暂停与继续", async ({
  page,
}, info) => {
  await launch(page, "7");
  await expect(read(page, "p")).toHaveText("P 在 AG 上，在 α 内");
  await page.locator("#num-t").fill("0.750001");
  await expect(read(page, "p")).toContainText("不在 α 内");
  await button(page, "透视").click();
  await positionBoard(page);
  const p = await point(page.locator("[data-sc-marker]"));
  await moveVertex(page, p, -18, 9, info.project.name === "android");
  expect(Number(await page.locator("#num-t").inputValue())).toBeLessThan(
    0.750001,
  );
  await button(page, "回到起点").click();
  await button(page, "播放轨迹").click();
  await expect
    .poll(async () => Number(await page.locator("#num-t").inputValue()))
    .toBeGreaterThan(0);
  await button(page, "暂停轨迹").click();
  const paused = Number(await page.locator("#num-t").inputValue());
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  expect(Number(await page.locator("#num-t").inputValue())).toBe(paused);
  await button(page, "继续轨迹").click();
  await expect
    .poll(async () => Number(await page.locator("#num-t").inputValue()))
    .toBeGreaterThan(paused);
  await button(page, "重置").click();
  await expect(page.locator("#num-t")).toHaveValue("0.5");
});
test("空间关系 · 目录、方法库、教学实例与手机横竖屏", async ({ page }) => {
  await page.goto("./#catalog");
  const entry = page
    .locator(".catalog details")
    .filter({ has: page.locator('a[href="#sections"]') });
  await entry.locator("summary").click();
  await entry.locator('a[href="#sections"]').click();
  await expect(page.locator("h1")).toHaveText(title);
  await expect(page.locator(".lesson")).toHaveCount(8);
  await page.goto("./#methods");
  const lessons = page
    .locator(".lesson")
    .filter({ has: page.locator('a[href^="#sections?example="]') });
  await expect(lessons).toHaveCount(8);
  await lessons.last().locator("summary").click();
  await lessons.last().locator("a").click();
  await expect(read(page, "area")).toHaveText("≈ 0.5");
  await expect(page.locator(".sc-panel .ex-solution")).toContainText("易错点");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.locator('[data-sc-example="3"]').click();
  await expect(read(page, "name")).toHaveText("五边形");
  await page.setViewportSize({ width: 640, height: 320 });
  await expect(page.locator("[data-sc-cross]")).toHaveCount(5);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBe(0);
});

test("动态截面 · 旋转中保留截面路径、真实坐标与六个交点，测量逐帧间隔", async ({
  page,
}, info) => {
  await launch(page);
  await positionBoard(page);
  const timings = await page.locator(".sc-plot").evaluate(async (node) => {
    const frame = () =>
      new Promise((done) =>
        requestAnimationFrame(() => done(performance.now())),
      );
    const svg = node.firstElementChild;
    const path = node.querySelector("[data-sc-section] path");
    const shape = new Set();
    const times = [];
    const table = document.querySelector(".sc-table").innerText;
    await frame();
    for (let i = 0; i < 32; i++) {
      node.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
      times.push(await frame());
      if (
        svg !== node.firstElementChild ||
        path !== node.querySelector("[data-sc-section] path")
      )
        throw Error("旋转中替换了图板或截面路径");
      if (
        node.querySelectorAll("[data-sc-cross]").length !== 6 ||
        document.querySelector(".sc-table").innerText !== table
      )
        throw Error("视角改变不能改变截面坐标");
      shape.add(path.getAttribute("d"));
    }
    const gaps = times
      .slice(1)
      .map((t, i) => t - times[i])
      .sort((a, b) => a - b);
    return {
      states: shape.size,
      fps: (1000 * gaps.length) / (times.at(-1) - times[0]),
      p95: gaps[Math.ceil(0.95 * gaps.length) - 1],
    };
  });
  expect(timings.states).toBe(32);
  expect(timings.p95).toBeGreaterThan(0);
  expect(timings.fps).toBeGreaterThan(0);
  console.log(
    "动态截面连续重绘 " +
      info.project.name +
      "，32 个不同视角，" +
      timings.fps.toFixed(1) +
      " 帧/秒，帧间隔第 95 百分位 " +
      timings.p95.toFixed(1) +
      " 毫秒",
  );
});
