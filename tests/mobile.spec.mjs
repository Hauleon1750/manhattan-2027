import { test, expect } from "@playwright/test";
const errors = new WeakMap();
test.beforeEach(async ({ page }) => {
  const list = [];
  errors.set(page, list);
  page.on("pageerror", (e) => list.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) list.push(r.url());
  });
  await page.goto("./");
  await expect(page.locator("h1")).toHaveText("数学超级工厂");
});
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([]);
});
const action = async (locator, testInfo) =>
  testInfo.project.use.hasTouch ? locator.tap() : locator.click();
async function fit(page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
async function shot(page, info, key) {
  if (process.env.CAPTURE)
    await page.screenshot({
      path: process.env.CAPTURE + "/" + info.project.name + "-" + key + ".png",
      scale: "css",
    });
}
test("导航、主题和横竖屏", async ({ page }, info) => {
  await fit(page);
  expect(
    await page.locator(".brand img").evaluate((img) => img.naturalWidth),
  ).toBeGreaterThan(0);
  await shot(page, info, "home");
  await action(page.locator("#theme"), info);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await shot(page, info, "dark");
  for (const route of ["catalog", "models", "methods", "lab", "home"]) {
    await action(page.locator('nav a[href="#' + route + '"]'), info);
    await expect(page.locator("nav [aria-current]")).toHaveAttribute(
      "href",
      "#" + route,
    );
    await fit(page);
    if (route === "catalog") {
      await expect(page.locator(".chapter")).toHaveCount(10);
      await expect(page.getByText("待开发")).toHaveCount(8);
      await action(page.locator("summary").first(), info);
      await expect(page.locator(".links a").first()).toBeVisible();
    }
    if (route === "methods") {
      await action(page.locator(".lesson summary").first(), info);
      await expect(page.locator("li").first()).toBeVisible();
    }
    if (route === "lab") {
      await action(page.locator(".tabs button").last(), info);
      await expect(page.locator("#num-a")).toBeVisible();
    }
  }
  const { width, height } = page.viewportSize();
  if (width < height)
    await page.setViewportSize({ width: height, height: width });
  for (const id of [
    "home",
    "catalog",
    "models",
    "methods",
    "lab",
    "sets",
    "curve",
  ]) {
    await page.goto("./#" + id);
    await expect(page.locator("h1")).toBeVisible();
    await fit(page);
    if (["sets", "curve"].includes(id)) {
      await expect(page.locator(".plot svg")).toBeVisible();
      await shot(page, info, "wide-" + id);
    }
  }
});
test("数轴的开闭、交并差与空集", async ({ page }, info) => {
  await action(page.locator(".card").first(), info);
  const output = page.locator("output");
  await expect(output).toHaveText("A ∩ B = (-1, 1)");
  await shot(page, info, "sets");
  await action(page.getByLabel("A 右端点闭合"), info);
  await expect(output).toHaveText("A ∩ B = (-1, 1]");
  await action(page.getByText("并集", { exact: true }), info);
  await expect(output).toHaveText("A ∪ B = [-3, 3]");
  await action(page.getByText("A 差 B", { exact: true }), info);
  await expect(output).toHaveText("A ∖ B = [-3, -1]");
  await action(page.getByText("B 差 A", { exact: true }), info);
  await expect(output).toHaveText("B ∖ A = (1, 3]");
  await action(page.locator(".reset"), info);
  await page.getByRole("slider", { name: "A 左端" }).fill("1");
  await expect(output).toContainText("空集");
  await action(page.getByLabel("A 右端点闭合"), info);
  await expect(output).toHaveText("A ∩ B = {1}");
  await fit(page);
});
test("函数绘图、滑块、输入与退化", async ({ page }, info) => {
  await action(page.locator(".card").last(), info);
  const output = page.locator("output");
  await expect(output).toContainText("-1，3");
  await shot(page, info, "curve");
  const graph = page.locator(".plot path").last();
  const old = await graph.getAttribute("d");
  await page.locator("#num-c").fill("1");
  await expect(output).toContainText("重根");
  await expect(graph).not.toHaveAttribute("d", old);
  await page.locator("#num-c").fill("2");
  await expect(output).toContainText("无实零点");
  await page.getByRole("slider", { name: "系数 a" }).fill("0");
  await expect(page.locator(".kind")).toHaveText("一次函数");
  await expect(output).toContainText("1");
  await page.locator("#num-b").fill("0");
  await expect(output).toContainText("无实零点");
  await page.locator("#num-c").fill("0");
  await expect(output).toContainText("全体实数");
  await page.locator("#num-a").fill("300");
  await expect(page.getByRole("alert")).toContainText("输入无效");
  await page.locator("#num-a").fill("0.000001");
  await expect(page.locator(".error")).toBeEmpty();
  await action(page.getByLabel("a 变号"), info);
  await expect(page.locator(".kind")).toHaveText("开口向下");
  await page.locator("#num-b").fill("100");
  await page.locator("#num-c").fill("-99.999999");
  await expect(page.locator(".plot svg")).not.toHaveAttribute("viewBox", /NaN/);
  await fit(page);
  await action(page.locator(".view"), info);
  await expect(page.locator(".view")).toHaveText("自动视野");
  await action(page.locator(".reset"), info);
  await expect(output).toContainText("-1，3");
});
test("数轴拖动、读数与缩放", async ({ page }, info) => {
  await page.goto("./#sets");
  const handle = page.locator(".plot circle").first();
  await expect(handle).toBeVisible();
  const box = await handle.boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 45, y, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByRole("slider", { name: "A 左端" })).not.toHaveValue(
    "-3",
  );
  await action(page.locator(".reset"), info);
  await expect(page.locator("output")).toContainText("(-1, 1)");
  const size = page.viewportSize();
  await page.setViewportSize({ width: size.height, height: size.width });
  await expect(page.locator("output")).toContainText("(-1, 1)");
  await fit(page);
});
test("小数重根、非法输入和切换恢复", async ({ page }, info) => {
  await page.goto("./#lab");
  await action(page.locator(".tabs button").last(), info);
  for (const [id, value] of [
    ["a", "0.1"],
    ["b", "0.6"],
    ["c", "0.9"],
  ])
    await page.locator("#num-" + id).fill(value);
  await expect(page.locator("output")).toContainText("-3（重根）");
  await expect(page.locator("dd").first()).toHaveText("0");
  await expect(page.locator("dd").last()).toHaveText("x = -3");
  await page.locator("#num-a").fill("0.0000001");
  await expect(page.getByRole("alert")).toContainText("输入无效");
  await expect(page.locator("output")).toContainText("-3（重根）");
  await action(page.locator(".tabs button").first(), info);
  await expect(page.locator("output")).toContainText("(-1, 1)");
  await action(page.locator(".tabs button").last(), info);
  await expect(page.locator("#num-a")).toHaveValue("1");
});
test("窄屏和横屏边界尺寸", async ({ page }, info) => {
  test.setTimeout(60000);
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [414, 896],
    [568, 320],
    [667, 375],
    [844, 390],
    [915, 412],
    [844, 1050],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    for (const id of ["home", "lab", "curve", "catalog"]) {
      await page.goto("./#" + id);
      await expect(page.locator("h1")).toHaveText(
        {
          home: "数学超级工厂",
          lab: "自由实验室",
          curve: "二次函数与零点",
          catalog: "知识目录",
        }[id],
      );
      await fit(page);
      const bad = await page
        .locator("nav a,main button,main input")
        .evaluateAll((elements) =>
          elements
            .filter(
              (e) =>
                e.getBoundingClientRect().height < 44 ||
                e.getBoundingClientRect().width < 44,
            )
            .map((e) => e.textContent),
        );
      expect(bad, width + "×" + height + " " + id).toEqual([]);
    }
  }
});
