import { test, expect } from "@playwright/test";
import { positionBoard, moveVertex } from "./geometry-actions.mjs";
const read = (page, key) => page.locator('[data-ap="' + key + '"]');
const choose = (p, name) =>
  p.getByRole("button", { name, exact: true }).click();
const errors = new WeakMap();
test.beforeEach(async ({ page }) => {
  const list = [];
  errors.set(page, list);
  page.on("pageerror", (e) => list.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) list.push(r.url());
  });
  await page.goto("./#applications");
  await expect(page.locator(".ap-plot svg")).toBeVisible();
});
test.afterEach(({ page }) => {
  expect(errors.get(page)).toEqual([]);
});
test("导数综合 · 三次基准、端点取等、重根与严格比较", async ({ page }) => {
  const a = page.locator("#num-a");
  await expect(read(page, "all")).toHaveText("a ≥ 2");
  await expect(read(page, "some")).toHaveText("a ≥ −2");
  for (const [n, count, all, some] of [
    ["-2.000001", 0, false, false],
    ["-2", 2, false, true],
    ["0", 3, false, true],
    ["1.999999", 3, false, true],
    ["2", 2, true, true],
    ["2.000001", 0, true, true],
  ]) {
    await a.fill(n);
    await expect(page.locator("[data-ap-root]")).toHaveCount(count);
    await expect(read(page, "allNow")).toHaveText(all ? "恒成立" : "不恒成立");
    await expect(read(page, "someNow")).toHaveText(
      some ? "能成立" : "不能成立",
    );
    await expect(
      page.locator(".ap-upper text").filter({ hasText: "2点" }),
    ).toHaveCount(n === "1.999999" ? 1 : 0);
    if (count === 2) {
      await expect(page.locator('[data-ap-root="endpoint"]')).toHaveCount(1);
      await expect(page.locator('[data-ap-root="tangent"]')).toHaveCount(1);
    }
  }
  await a.fill("2");
  await choose(page, ">");
  await expect(read(page, "allNow")).toHaveText("不恒成立");
  await choose(page, "≤");
  await expect(read(page, "someNow")).toHaveText("能成立");
  await choose(page, "<");
  await expect(read(page, "someNow")).toHaveText("不能成立");
  await choose(page, "原函数");
  await expect(read(page, "reference")).toContainText("横轴");
  await expect(page.locator("[data-ap-root]")).toHaveCount(2);
  await choose(page, "重置");
  await expect(a).toHaveValue("0");
  await expect(read(page, "compare")).toHaveText("f(x) ≥ 0");
});
test("导数综合 · 反比例不跨断点，约分不补空心端点", async ({ page }) => {
  await choose(page, "反比");
  await expect(read(page, "condition")).toContainText("∪");
  await expect(page.locator('[data-ap-arc="base"]')).toHaveCount(2);
  await expect(read(page, "roots")).toContainText("无交点");
  await page.locator(".ap-locate").click();
  await expect(page.locator("#num-a")).toHaveValue("0.5");
  await expect(read(page, "roots")).toHaveText("端点取等 x = −2");
  await choose(page, "缺口");
  await page.locator("#num-a").fill("1");
  await choose(page, ">");
  await expect(page.locator(".ap-upper [data-ap-limit=true]")).toHaveCount(1);
  await expect(page.locator("[data-ap-root]")).toHaveCount(0);
  await expect(read(page, "all")).toHaveText("a ≥ 1");
  await expect(read(page, "min")).toContainText("不取到");
  await choose(page, "≤");
  await expect(read(page, "some")).toHaveText("a < 1");
  await expect(read(page, "someNow")).toHaveText("不能成立");
});
test("导数综合 · 指数与对数的趋近、临界参数和输入恢复", async ({ page }) => {
  const input = page.locator("#num-a"),
    slider = page.locator(".ap-panel input[type=range]");
  await choose(page, "指数");
  await expect(read(page, "roots")).toContainText("相切 x = 0");
  await input.fill("-0.000001");
  await expect(slider).toHaveValue("-0.000001");
  await expect(page.locator("[data-ap-root=cross]")).toHaveCount(2);
  await expect(
    page.locator(".ap-upper text").filter({ hasText: "2点" }),
  ).toBeVisible();
  await choose(page, "对数");
  await expect(read(page, "roots")).toContainText("无交点");
  await page.getByRole("button", { name: "a 变号" }).click();
  await expect(input).toHaveValue("0.000001");
  await expect(page.locator("[data-ap-root=cross]")).toHaveCount(2);
  const before = await page.locator(".ap-plot svg").innerHTML();
  for (const wrong of ["6.000001", "1/0", "0.0000001", "数学"]) {
    await input.fill(wrong);
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator(".ap-panel .error")).toContainText("保留");
    expect(await page.locator(".ap-plot svg").innerHTML()).toBe(before);
  }
  await input.press("Escape");
  await expect(input).toHaveValue("0.000001");
  await expect(page.locator(".ap-panel .error")).toBeEmpty();
  await page.locator(".ap-locate").click();
  await expect(read(page, "roots")).toHaveText("相切 x = 1");
});
test("导数综合 · 上下拖动水平线，旋转与换肤后图像和参数保持同步", async ({
  page,
}, info) => {
  await positionBoard(page);
  const line = page.locator(".ap-hit");
  const box = await line.boundingBox();
  const scroll = await page.evaluate(() => scrollY);
  const point = { x: box.x + box.width * 0.33, y: box.y + box.height / 2 };
  await moveVertex(page, point, 2, 26, info.project.name === "android");
  const a = Number(await page.locator("#num-a").inputValue());
  expect(a).toBeGreaterThan(0);
  expect(
    Number(await page.locator(".ap-panel input[type=range]").inputValue()),
  ).toBeCloseTo(a, 6);
  expect(await page.evaluate(() => scrollY)).toEqual(scroll);
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: height, height: width });
  await page.locator("#theme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".ap-plot svg")).toBeVisible();
  await expect(read(page, "level")).toHaveText("y = −" + a);
  await expect(page.locator("#num-a")).toHaveValue(String(a));
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBe(0);
});
test("导数综合 · 七道例题与四个学习入口，离开后恢复默认值", async ({
  page,
}) => {
  const title = "导数综合应用实验室";
  await page.goto("./#catalog");
  const chapter = page
    .locator(".catalog details")
    .filter({ has: page.locator('a[href="#applications"]') });
  await chapter.locator("summary").click();
  await chapter.locator('a[href="#applications"]').click();
  await expect(page.locator("h1")).toHaveText(title);
  await page.goto("./#models");
  await page.locator('.card[href="#applications"]').click();
  await expect(page.locator(".lesson")).toHaveCount(7);
  await page.goto("./#methods");
  const demos = page
    .locator(".lesson")
    .filter({ has: page.locator('a[href^="#applications?example="]') });
  await expect(demos).toHaveCount(7);
  await demos.last().locator("summary").click();
  await demos.last().locator("a").click();
  await expect(read(page, "compare")).toHaveText("f(x) > 0");
  await expect(page.locator(".ex-solution")).toContainText("易错点");
  await page.goto("./#lab");
  await choose(page, title);
  await expect(page.locator("#num-a")).toHaveValue("0");
  await page.locator('[data-ap-example="4"]').click();
  await expect(read(page, "condition")).toHaveText("ℝ");
  await expect(page.locator(".ex-solution")).toContainText("仅当 x = 0");
  await choose(page, "二次函数与零点");
  await choose(page, title);
  await expect(read(page, "condition")).toHaveText("[−2, 2]");
  await expect(page.locator(".ex-solution")).toBeHidden();
});
