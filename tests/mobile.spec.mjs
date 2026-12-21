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
test("拖动四个端点、切换开闭并在转屏后核对读数", async ({ page }, info) => {
  await page.goto("./#sets");
  const handles = page.locator(".plot circle");
  await expect(handles.first()).toBeVisible();
  // The default A spans four units. Move each pointer outwards by two.
  const distance =
    ((await handles.nth(1).boundingBox()).x -
      (await handles.first().boundingBox()).x) /
    2;
  for (const [i, value] of [-5, 3, -3, 5].entries()) {
    const box = await handles.nth(i).boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + (i % 2 ? distance : -distance), y, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByRole("slider").nth(i)).toHaveValue(String(value));
  }
  await expect(page.locator("output")).toHaveText("A ∩ B = (-3, 3)");
  for (const [i, closed] of [false, true, true, false].entries()) {
    const button = page.locator(".endpoint button").nth(i);
    await action(button, info);
    await expect(button).toHaveAttribute("aria-pressed", String(closed));
  }
  await expect(page.locator("output")).toHaveText("A ∩ B = [-3, 3]");
  await action(page.locator(".reset"), info);
  await expect(page.locator("output")).toContainText("(-1, 1)");
  const size = page.viewportSize();
  await page.setViewportSize({ width: size.height, height: size.width });
  await expect(page.locator("output")).toContainText("(-1, 1)");
  await fit(page);
});
test("集合知识可独立展开，运算时保留阅读状态", async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("./#sets");
  const guide = page.getByRole("region", { name: "集合知识速查" });
  const notes = guide.locator("details");
  await expect(notes).toHaveCount(3);
  await expect(guide.locator("details[open]")).toHaveCount(0);
  for (const [i, example] of [
    "a ≤ x < b",
    "A ∖ B",
    "[0, 2] ∩ [2, 4] = {2}",
  ].entries()) {
    const note = notes.nth(i);
    await action(note.locator("summary"), info);
    await expect(note.getByText(example, { exact: false })).toBeVisible();
  }
  await action(page.getByText("并集", { exact: true }), info);
  await expect(page.locator("output")).toHaveText("A ∪ B = [-3, 3]");
  await expect(guide.locator("details[open]")).toHaveCount(3);
  await action(notes.nth(1).locator("summary"), info);
  await expect(guide.locator("details[open]")).toHaveCount(2);
  await fit(page);
});
test("三个系数变号、纠错、固定视野和重置同步", async ({ page }, info) => {
  await page.goto("./#curve");
  for (const [id, value] of [
    ["a", "-99.123456"],
    ["b", "2.5"],
    ["c", "-0.000001"],
  ]) {
    const field = page.locator("#num-" + id);
    await field.fill(value);
    await action(page.getByLabel(id + " 变号"), info);
    const flipped = String(-Number(value));
    await expect(field).toHaveValue(flipped);
    await expect(page.getByRole("slider", { name: "系数 " + id })).toHaveValue(
      flipped,
    );
  }
  const field = page.locator("#num-a");
  await field.fill("101");
  await expect(page.getByRole("alert")).toContainText("输入无效");
  await field.press("Escape");
  await expect(field).toHaveValue("99.123456");
  await expect(page.locator(".error")).toBeEmpty();
  const view = page.locator(".view");
  await action(view, info);
  await expect(view).toHaveAttribute("aria-pressed", "true");
  await action(view, info);
  await expect(view).toHaveAttribute("aria-pressed", "false");
  await action(view, info);
  await action(page.locator(".reset"), info);
  await expect(view).toHaveAttribute("aria-pressed", "false");
  for (const [i, value] of ["1", "-2", "-3"].entries()) {
    const range = page.getByRole("slider").nth(i);
    await expect(page.locator(".coeff input[type=text]").nth(i)).toHaveValue(
      value,
    );
    await expect(range).toHaveValue(value);
    await expect(range).toHaveAttribute("max", "10");
    await expect(range).toHaveAttribute("step", "0.1");
  }
  await expect(page.locator("output")).toContainText("-1，3");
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
        .locator("nav a,main button,main input,.set-guide summary")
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
