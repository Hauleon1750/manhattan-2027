import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import {
  vertices,
  positionBoard,
  moveVertex,
  vectorPoint,
  derivativePoint,
} from "./geometry-actions.mjs";
const version = "V" + JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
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
async function checkPanelAccess(
  page,
  info,
  selector = ".panel button,.panel input",
) {
  if (info.project.use.hasTouch) {
    const covered = await page
      .locator(".experiment")
      .evaluate(async (root, selector) => {
        root.scrollIntoView({ block: "start" });
        await document.fonts.ready;
        await new Promise(requestAnimationFrame);
        const top = root.querySelector(".board").getBoundingClientRect().bottom;
        const bottom = document
          .querySelector("nav")
          .getBoundingClientRect().top;
        return [...root.querySelectorAll(selector)]
          .filter((el) => {
            const b = el.getBoundingClientRect();
            return (
              b.top < top ||
              b.bottom > bottom ||
              !el.contains(
                document.elementFromPoint(
                  b.left + b.width / 2,
                  b.top + b.height / 2,
                ),
              )
            );
          })
          .map(
            (el) => el.id || el.getAttribute("aria-label") || el.textContent,
          );
      }, selector);
    expect(covered).toEqual([]);
  }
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
      await expect(page.getByText("待开发")).toHaveCount(2);
      await action(page.locator("summary").first(), info);
      await expect(page.locator(".links a").first()).toBeVisible();
    }
    if (route === "methods") {
      await action(page.locator(".lesson summary").first(), info);
      await expect(page.locator("li").first()).toBeVisible();
    }
    if (route === "lab") {
      await action(page.getByRole("button", { name: "二次函数与零点" }), info);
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
    "inequality",
    "transform",
    "exp-log",
    "properties",
    "derivative",
    "extrema",
    "applications",
    "trig",
    "sine",
    "triangle",
    "vectors",
    "dot-product",
    "complex",
    "sequences",
    "sums",
    "solids",
    "sections",
    "spatial",
    "lines",
    "conics",
    "parabola",
  ]) {
    await page.goto("./#" + id);
    await expect(page.locator("h1")).toBeVisible();
    await fit(page);
    if (
      [
        "sets",
        "curve",
        "inequality",
        "transform",
        "exp-log",
        "properties",
        "derivative",
        "extrema",
        "applications",
        "trig",
        "sine",
        "triangle",
        "vectors",
        "dot-product",
        "complex",
        "sequences",
        "sums",
        "solids",
        "sections",
        "spatial",
        "lines",
        "conics",
        "parabola",
      ].includes(id)
    ) {
      await expect(page.locator(".plot svg")).toBeVisible();
      await shot(page, info, "wide-" + id);
    }
  }
});
test("数轴的开闭、交并差与空集", async ({ page }, info) => {
  await action(page.locator('.card[href="#sets"]'), info);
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
test("集合无界端点、补集、有限端点恢复和重置", async ({ page }, info) => {
  await page.goto("./#sets");
  const result = page.locator("output");
  const row = page.locator('.plot [data-row="解"]');
  const left = page.getByRole("slider", { name: "A 左端" });
  const closeLeft = page.getByLabel("A 左端点闭合");
  const press = (name) =>
    action(page.getByRole("button", { name, exact: true }), info);
  await expect(page.locator(".universe")).toHaveText("全集 U = ℝ");
  await left.fill("-7");
  await press("A 的补集");
  await expect(result).toHaveText("ℝ ∖ A = (-∞, -7) ∪ [1, +∞)");
  await expect(row.locator(".ray")).toHaveCount(2);
  await expect(row.locator('circle[fill="var(--paper)"]')).toHaveCount(1);
  await expect(row.locator('circle[fill="var(--green)"]')).toHaveCount(1);
  await press("B 右端正无穷");
  await expect(result).toHaveText("ℝ ∖ A = (-∞, -7) ∪ [1, +∞)");
  await press("A 左端负无穷");
  await expect(left).toBeDisabled();
  await expect(closeLeft).toBeDisabled();
  await expect(closeLeft).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".interval strong").first()).toHaveText(
    "A = (-∞, 1)",
  );
  await expect(result).toHaveText("ℝ ∖ A = [1, +∞)");
  await expect(row.locator(".ray")).toHaveCount(1);
  await expect(row.locator("circle")).toHaveCount(1);
  await press("A 右端点闭合");
  await expect(result).toHaveText("ℝ ∖ A = (1, +∞)");
  await press("并集");
  await expect(result).toHaveText("A ∪ B = ℝ");
  await expect(row.locator(".ray")).toHaveCount(2);
  await expect(row.locator("circle")).toHaveCount(0);
  await expect(row).toContainText("ℝ");
  await press("B 的补集");
  await expect(result).toHaveText("ℝ ∖ B = (-∞, -1]");
  await press("B 左端负无穷");
  await expect(result).toHaveText("ℝ ∖ B = ∅（空集）");
  await expect(row).toContainText("∅");
  await expect(row.locator(".ray, circle")).toHaveCount(0);
  await press("A 右端正无穷");
  await expect(page.getByRole("slider", { disabled: true })).toHaveCount(4);
  await press("A 左端负无穷");
  await expect(left).toHaveValue("-7");
  await expect(left).toBeEnabled();
  await expect(closeLeft).toHaveAttribute("aria-pressed", "true");
  await press("A 右端正无穷");
  await expect(page.locator(".interval strong").first()).toHaveText(
    "A = [-7, 1]",
  );
  await press("重置");
  await expect(page.locator(".infinity[aria-pressed=false]")).toHaveCount(4);
  await expect(page.getByRole("slider", { disabled: false })).toHaveCount(4);
  await expect(result).toHaveText("A ∩ B = (-1, 1)");
  await left.fill("2");
  await press("A 的补集");
  await expect(result).toHaveText("ℝ ∖ A = ℝ");
  await fit(page);
});
test("集合射线只允许拖动有限端点，箭头不吸附到边界刻度", async ({
  page,
}, info) => {
  await page.goto("./#sets");
  await action(page.getByLabel("A 左端负无穷"), info);
  const finite = page.getByRole("slider", { name: "A 右端" });
  await finite.fill("-10");
  await page.locator(".board").evaluate((el) => el.scrollIntoView());
  const a = page.locator('.plot [data-row="A"]');
  const zero = await page
    .locator(".plot svg > text")
    .filter({ hasText: /^0$/ })
    .boundingBox();
  async function moveToZero(handle) {
    const box = await handle.boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(zero.x + zero.width / 2, y, { steps: 6 });
    await page.mouse.up();
  }
  await moveToZero(a.locator(".ray"));
  await expect(finite).toHaveValue("-10");
  await moveToZero(a.locator("circle"));
  await expect(finite).toHaveValue("0");
  await expect(page.locator(".interval strong").first()).toHaveText(
    "A = (-∞, 0)",
  );
  await expect(page.locator("output")).toHaveText("A ∩ B = (-1, 0)");
  await expect(a.locator(".ray")).toHaveCount(1);
  await fit(page);
});
test("函数绘图、滑块、输入与退化", async ({ page }, info) => {
  await action(page.locator('.card[href="#curve"]'), info);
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
  await expect(notes).toHaveCount(6);
  await expect(guide.locator("details[open]")).toHaveCount(0);
  for (const [i, example] of [
    "a ≤ x < b",
    "A ∖ B",
    "[0, 2] ∩ [2, 4] = {2}",
    "(−∞, 2] 表示 x ≤ 2",
    "[0, 1) ∪ (3, 4]",
    "空集的补集是全集",
  ].entries()) {
    const note = notes.nth(i);
    await action(note.locator("summary"), info);
    await expect(note.getByText(example, { exact: false })).toBeVisible();
  }
  await action(page.getByText("并集", { exact: true }), info);
  await expect(page.locator("output")).toHaveText("A ∪ B = [-3, 3]");
  await expect(guide.locator("details[open]")).toHaveCount(6);
  await action(notes.nth(1).locator("summary"), info);
  await expect(guide.locator("details[open]")).toHaveCount(5);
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
  await action(page.getByRole("button", { name: "二次函数与零点" }), info);
  for (const [id, value] of [
    ["a", "0.1"],
    ["b", "0.6"],
    ["c", "0.9"],
  ])
    await page.locator("#num-" + id).fill(value);
  await expect(page.locator("output")).toContainText("-3（重根）");
  const properties = page.locator(".experiment .properties");
  await expect(properties.locator("dt")).toHaveText([
    "判别式 Δ",
    "顶点",
    "对称轴",
  ]);
  await expect(properties.locator("dd")).toHaveText(["0", "(-3, 0)", "x = -3"]);
  await expect(page.locator(".study-companion dt")).toHaveText([
    "零点",
    "判别式",
    "重根",
  ]);
  await page.locator("#num-a").fill("0.0000001");
  await expect(page.getByRole("alert")).toContainText("输入无效");
  await expect(page.locator("output")).toContainText("-3（重根）");
  await action(page.getByRole("button", { name: "集合与动态数轴" }), info);
  await expect(page.locator("output")).toContainText("(-1, 1)");
  await action(page.getByRole("button", { name: "二次函数与零点" }), info);
  await expect(page.locator("#num-a")).toHaveValue("1");
});
test("不等式四种关系联动图像、数轴、解集和退化步骤", async ({ page }, info) => {
  await action(page.locator('.card[href="#inequality"]'), info);
  const answer = page.locator(".answer");
  const roots = page.locator(".roots");
  const delta = page.locator(".discriminant");
  const steps = page.locator(".working ol");
  const rays = page.locator(".sign-line .ray");
  const selected = page.locator(".plot .selected-curve");
  const choose = async (name) => {
    const button = page.getByRole("button", { name, exact: true });
    await action(button, info);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".segments [aria-pressed=true]")).toHaveCount(1);
  };
  await expect(roots).toHaveText("零点 -1，3");
  await expect(delta).toHaveText("判别式 Δ = 16");
  await expect(steps).toContainText("两根外侧为正");
  if (info.project.use.hasTouch) {
    // Pin the board and put the four choices just below it. All three
    // sliders must still be reachable above the fixed bottom navigation.
    const covered = await page.evaluate(async () => {
      const board = document.querySelector(".inequality-board");
      const choices = document.querySelector(".segments");
      scrollBy(
        0,
        choices.getBoundingClientRect().top - board.offsetHeight - 12,
      );
      await new Promise(requestAnimationFrame);
      const top = board.getBoundingClientRect().bottom;
      const bottom = document.querySelector("nav").getBoundingClientRect().top;
      return [
        ...document.querySelectorAll(
          ".segments button, .coeff input, .coeff button",
        ),
      ]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.top < top ||
            r.bottom > bottom ||
            !el.contains(
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
            )
          );
        })
        .map((el) => el.id || el.getAttribute("aria-label"));
    });
    expect(covered).toEqual([]);
  }
  await shot(page, info, "inequality");
  for (const [label, symbol, result, outside, included] of [
    ["大于零", ">", "(-∞, -1) ∪ (3, +∞)", true, false],
    ["大于等于零", "≥", "(-∞, -1] ∪ [3, +∞)", true, true],
    ["小于零", "<", "(-1, 3)", false, false],
    ["小于等于零", "≤", "[-1, 3]", false, true],
  ]) {
    await choose(label);
    await expect(page.locator(".formula")).toHaveText(
      "x² − 2x − 3 " + symbol + " 0",
    );
    await expect(answer).toHaveText(result);
    await expect(rays).toHaveCount(outside ? 2 : 0);
    await expect(selected).toHaveCount(outside ? 2 : 1);
    await expect(page.locator(".sign-line svg")).toHaveAttribute(
      "aria-label",
      "解集数轴，按零点分段，解集为 " + result,
    );
    const fill = included ? "var(--green)" : "var(--paper)";
    await expect(
      page.locator('.experiment circle[fill="' + fill + '"]'),
    ).toHaveCount(4);
  }
  await page.locator("#num-c").fill("1");
  await expect(answer).toHaveText("{1}");
  await expect(roots).toContainText("1（重根）");
  await expect(delta).toContainText("Δ = 0");
  await expect(steps).toContainText("单点");
  await expect(selected).toHaveCount(0);
  await expect(page.locator(".sign-line circle")).toHaveCount(1);
  await page.locator("#num-c").fill("2");
  await expect(answer).toHaveText("∅（空集）");
  await expect(roots).toContainText("无实零点");
  await expect(delta).toContainText("Δ = -4");
  await expect(page.locator(".sign-line circle")).toHaveCount(0);
  await page.getByRole("slider", { name: "系数 a" }).fill("0");
  await expect(delta).toHaveText("判别式不适用");
  await expect(steps).toContainText("不等号反向");
  await expect(answer).toHaveText("[1, +∞)");
  await expect(rays).toHaveCount(1);
  await action(page.getByLabel("b 变号"), info);
  await expect(answer).toHaveText("(-∞, -1]");
  await page.locator("#num-b").fill("0");
  await expect(answer).toHaveText("∅（空集）");
  await page.locator("#num-c").fill("0");
  await expect(roots).toContainText("全体实数");
  await expect(answer).toHaveText("ℝ（全体实数）");
  await expect(rays).toHaveCount(2);
  await choose("小于零");
  await expect(answer).toHaveText("∅（空集）");
  await action(page.locator(".reset"), info);
  await expect(answer).toHaveText("(-∞, -1) ∪ (3, +∞)");
  await expect(page.getByLabel("大于零", { exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await fit(page);
});

test("不等式的章节、方法与实验室入口，小数重根和转屏", async ({
  page,
}, info) => {
  await page.goto("./#catalog");
  await action(page.locator("summary.chapter").first(), info);
  await action(page.locator('.links a[href="#inequality"]'), info);
  await expect(page.locator("h1")).toHaveText("一元二次不等式");
  await action(page.locator(".pitfalls summary"), info);
  await expect(page.getByText(/重根两侧不变号/)).toBeVisible();
  await page.goto("./#methods");
  const lesson = page
    .locator(".lesson")
    .filter({ hasText: "图像法解一元二次不等式" });
  await action(lesson.locator("summary"), info);
  await action(lesson.locator("a"), info);
  await expect(page.locator(".answer")).toHaveText("(-∞, -1) ∪ (3, +∞)");
  await page.goto("./#lab");
  const tab = page.getByRole("button", { name: "一元二次不等式" });
  await action(tab, info);
  await action(page.getByLabel("小于等于零"), info);
  for (const [i, value] of ["0.1", "0.6", "0.9"].entries()) {
    await page.locator(".coeff input[type=text]").nth(i).fill(value);
    await expect(page.getByRole("slider").nth(i)).toHaveValue(value);
  }
  await expect(page.locator(".answer")).toHaveText("{-3}");
  await page.locator("#num-a").fill("101");
  await expect(page.getByRole("alert")).toContainText("输入无效");
  await expect(page.locator(".answer")).toHaveText("{-3}");
  await page.locator("#num-a").press("Escape");
  await expect(page.locator("#num-a")).toHaveValue("0.1");
  await page.emulateMedia({ colorScheme: "dark" });
  const { width, height } = page.viewportSize();
  for (const size of [
    { width: height, height: width },
    { width, height },
  ]) {
    await page.setViewportSize(size);
    for (const chart of [".plot", ".sign-line"]) {
      await expect
        .poll(() =>
          page
            .locator(chart)
            .evaluate(
              (el) =>
                el.querySelector("svg").viewBox.baseVal.width ===
                Math.max(260, el.clientWidth),
            ),
        )
        .toBe(true);
    }
    await expect(page.locator(".answer")).toHaveText("{-3}");
    await fit(page);
  }
  await action(page.getByRole("button", { name: "集合与动态数轴" }), info);
  await expect(page.locator(".sign-line")).toHaveCount(0);
  await action(tab, info);
  await expect(page.locator(".answer")).toHaveText("(-∞, -1) ∪ (3, +∞)");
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
    for (const id of [
      "home",
      "lab",
      "sets",
      "curve",
      "inequality",
      "transform",
      "exp-log",
      "properties",
      "derivative",
      "extrema",
      "applications",
      "trig",
      "sine",
      "triangle",
      "vectors",
      "dot-product",
      "complex",
      "sequences",
      "sums",
      "solids",
      "sections",
      "spatial",
      "lines",
      "conics",
      "parabola",
      "catalog",
    ]) {
      await page.goto("./#" + id);
      await expect(page.locator("h1")).toHaveText(
        {
          home: "数学超级工厂",
          lab: "自由实验室",
          sets: "集合与动态数轴",
          curve: "二次函数与零点",
          inequality: "一元二次不等式",
          transform: "函数图像变换实验室",
          "exp-log": "指数函数与对数函数实验室",
          properties: "函数性质实验室",
          derivative: "导数与动态切线实验室",
          extrema: "导数与函数的单调性、极值及最值实验室",
          applications: "导数综合应用实验室",
          trig: "三角函数与动态单位圆实验室",
          sine: "正弦型函数图像变换实验室",
          triangle: "正弦定理与余弦定理实验室",
          vectors: "平面向量基础与线性运算实验室",
          "dot-product": "平面向量数量积、夹角与投影实验室",
          complex: "复数与复平面实验室",
          sequences: "数列基础与动态数列实验室",
          sums: "数列求和与递推实验室",
          solids: "立体几何基础与三维实验室",
          sections: "空间位置关系与动态截面实验室",
          spatial: "空间向量与立体几何综合实验室",
          lines: "直线与圆实验室",
          conics: "椭圆与双曲线实验室",
          parabola: "抛物线与圆锥曲线综合实验室",
          catalog: "知识目录",
        }[id],
      );
      await fit(page);
      if (id === "sequences") {
        await expect(page.locator(".plot svg").first()).toBeVisible();
        // Mount every optional list entry before measuring every touch target.
        await page.locator("#seq-count").fill("32");
        await expect(page.locator(".seq-list button:visible")).toHaveCount(32);
        await fit(page);
      }
      if (id === "sums") {
        await expect(page.locator(".plot svg").first()).toBeVisible();
        await page.locator("#sum-n").fill("16");
        await expect(page.locator(".sum-list button:visible")).toHaveCount(16);
        await page.locator(".sum-guide details").evaluateAll((guides) => {
          for (const guide of guides) guide.open = true;
        });
        await page.locator(".sum-player button").last().click();
        await expect(page.locator(".sum-dialog[open]")).toBeVisible();
        await fit(page);
      }
      if (id === "solids") {
        await expect(page.locator(".plot svg").first()).toBeVisible();
        // The box exposes all three size editors in the same fixed rows.
        await page.locator(".sl-choices button").nth(1).evaluate((b) => b.click());
        await expect(page.locator(".sl-dimensions input:visible")).toHaveCount(6);
        await fit(page);
      }
      if (id === "sections") {
        await expect(page.locator(".plot svg").first()).toBeVisible();
        await fit(page);
      }
      if (id === "spatial") {
        await expect(page.locator(".plot svg").first()).toBeVisible();
        await fit(page);
      }
      if (id === "lines") {
        await expect(page.locator(".plot svg").first()).toBeVisible();
        await fit(page);
      }
      if (id === "conics") {
        await expect(page.locator(".plot svg").first()).toBeVisible();
        await fit(page);
      }
      if (id === "parabola") {
        await expect(page.locator(".plot svg").first()).toBeVisible();
        await fit(page);
      }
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
test("最短射线的无穷标记、端点和行名互不遮挡", async ({ page }, info) => {
  if (info.project.use.hasTouch)
    await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./#sets");
  await action(page.getByLabel("A 左端负无穷"), info);
  await action(page.getByLabel("B 右端正无穷"), info);
  await page.getByRole("slider", { name: "A 右端" }).fill("-10");
  await page.getByRole("slider", { name: "B 左端" }).fill("10");
  await action(page.getByRole("button", { name: "并集", exact: true }), info);
  const labels = page.locator(".plot [data-row] text");
  await expect(labels).toHaveText([
    "A",
    "−∞",
    "-10",
    "B",
    "10",
    "+∞",
    "解",
    "−∞",
    "+∞",
  ]);
  const issues = await labels.evaluateAll(async (nodes) => {
    await document.fonts.ready;
    const bad = [];
    const bounds = nodes[0].ownerSVGElement.viewBox.baseVal;
    const boxes = nodes.map((node) => node.getBBox());
    for (const [i, a] of boxes.entries()) {
      if (
        a.x < 0 ||
        a.y < 0 ||
        a.x + a.width > bounds.width ||
        a.y + a.height > bounds.height
      )
        bad.push(nodes[i].textContent);
      for (const [j, b] of boxes.slice(0, i).entries()) {
        if (
          a.x < b.x + b.width &&
          b.x < a.x + a.width &&
          a.y < b.y + b.height &&
          b.y < a.y + a.height
        )
          bad.push([nodes[i].textContent, nodes[j].textContent]);
      }
    }
    return bad;
  });
  expect(issues).toEqual([]);
});

test("图像变换 · 两类曲线、水平符号、参数变号和整图对称", async ({
  page,
}, info) => {
  await action(page.locator('.card[href="#transform"]'), info);
  const field = (id) => page.locator("#num-" + id);
  const press = (name) =>
    action(page.getByRole("button", { name, exact: true }), info);
  const formula = page.locator(".formula");
  const point = page.locator(".point");
  await expect(page.locator(".base-formula")).toHaveText("f(x) = x²");
  await expect(formula).toHaveText("g(x) = (x − 2)² − 1");
  await expect(page.locator(".feature")).toHaveText("顶点 (2, −1)");
  if (info.project.use.hasTouch) {
    const covered = await page.evaluate(async () => {
      const board = document.querySelector(".transform-board");
      const top = document
        .querySelector(".segments")
        .getBoundingClientRect().top;
      scrollBy(0, top - board.offsetHeight - 12);
      await new Promise(requestAnimationFrame);
      const bottom = document.querySelector("nav").getBoundingClientRect().top;
      return [
        ...document.querySelectorAll(
          ".transform-panel input,.transform-panel button",
        ),
      ]
        .filter((el) => {
          const { left, top, width, height } = el.getBoundingClientRect();
          return (
            top < board.getBoundingClientRect().bottom ||
            top + height > bottom ||
            !el.contains(
              document.elementFromPoint(left + width / 2, top + height / 2),
            )
          );
        })
        .map((el) => el.id || el.getAttribute("aria-label") || el.textContent);
    });
    expect(covered).toEqual([]);
  }
  await shot(page, info, "transform");
  await expect(page.locator(".shift-rule")).toContainText("向右平移");
  await expect(point).toHaveText("(3, 0)");
  await expect(page.locator(".plot .base-curve[stroke-dasharray]")).toHaveCount(
    1,
  );
  const path = page.locator(".plot .image-curve");
  await expect(path).toHaveAttribute("d", /Q/);
  await press("h 变号");
  await expect(page.locator(".shift-rule")).toHaveText("x + 2 = 0，向左平移");
  await expect(page.getByRole("slider", { name: "水平平移 h" })).toHaveValue(
    "-2",
  );
  await press("绝对值函数");
  await expect(page.locator(".base-formula")).toHaveText("f(x) = |x|");
  await expect(formula).toHaveText("g(x) = |x + 2| − 1");
  await expect(path).toHaveAttribute("d", /L.*L/);
  await page.getByRole("slider", { name: "水平伸缩 b" }).fill("2");
  await field("a").fill("-1.5");
  await expect(field("b")).toHaveValue("2");
  await expect(page.locator(".horizontal")).toHaveText("压缩到 0.5 倍");
  await expect(page.locator(".vertical")).toContainText("上下翻转");
  await expect(point).toHaveText("(−1.5, −2.5)");
  const sameShape = await path.getAttribute("d");
  const oldPoint = await page.locator(".image-point").getAttribute("d");
  await press("b 变号");
  await expect(path).toHaveAttribute("d", sameShape);
  await expect(point).toHaveText("(−2.5, −2.5)");
  await expect(page.locator(".image-point")).not.toHaveAttribute("d", oldPoint);
  await expect(page.locator(".horizontal")).toContainText("左右翻转");
  await press("关于 y 轴对称");
  await expect(formula).toHaveText("g(x) = −1.5|2(x − 2)| − 1");
  await expect(point).toHaveText("(2.5, −2.5)");
  await press("关于 x 轴对称");
  await expect(formula).toHaveText("g(x) = 1.5|2(x − 2)| + 1");
  await expect(point).toHaveText("(2.5, 2.5)");
  for (const [i, n] of ["2", "1", "2", "1.5"].entries()) {
    await expect(page.getByRole("slider").nth(i)).toHaveValue(n);
    await expect(page.getByRole("textbox").nth(i)).toHaveValue(n);
  }
  await fit(page);
});

test("图像变换 · 零系数、重合、六位小数、错误恢复和重置", async ({
  page,
}, info) => {
  await page.goto("./#transform");
  const field = (id) => page.locator("#num-" + id);
  const formula = page.locator(".formula");
  const shape = page.locator(".image-curve");
  const status = page.locator(".shift-rule");
  await field("a").fill("0");
  await expect(formula).toHaveText("g(x) = −1");
  await expect(shape).toHaveAttribute("d", / H/);
  await expect(page.locator(".image-vertex")).toHaveCount(0);
  await expect(page.locator(".symmetry")).toHaveText("任意竖直直线");
  await expect(page.locator(".point")).toHaveText("(3, −1)");
  await field("b").fill("0");
  await field("a").fill("1");
  await expect(status).toContainText("b = 0");
  await expect(page.locator(".point")).toHaveText("无对应点");
  await expect(page.locator(".image-point")).toHaveCount(0);
  await field("k").fill("0");
  await expect(formula).toHaveText("g(x) = 0");
  await field("h").fill("0");
  await field("b").fill("−2");
  await field("a").fill("0,25");
  await expect(status).toContainText("两图重合");
  await expect(shape).toHaveAttribute(
    "d",
    await page.locator(".base-curve").getAttribute("d"),
  );
  await field("h").fill("99.123456");
  await field("b").fill("-0.000001");
  await expect(page.getByRole("slider", { name: "水平平移 h" })).toHaveValue(
    "99.123456",
  );
  await expect(page.locator(".point")).toHaveText("(−999900.876544, 0.25)");
  await expect(page.locator(".horizontal")).toHaveText(
    "伸长到 1000000 倍，左右翻转",
  );
  const stable = await page.locator(".plot svg").innerHTML();
  for (const invalid of ["101", "0.0000001", "1e3", "−"]) {
    await field("b").fill(invalid);
    await expect(page.getByRole("alert")).toContainText("输入无效");
    expect(await page.locator(".plot svg").innerHTML()).toBe(stable);
  }
  await field("b").press("Escape");
  await expect(field("b")).toHaveValue("-0.000001");
  await expect(page.getByRole("alert")).toBeEmpty();
  await action(page.getByRole("button", { name: "绝对值函数" }), info);
  await action(page.locator(".reset"), info);
  await expect(formula).toHaveText("g(x) = (x − 2)² − 1");
  await expect(page.locator(".segments [aria-pressed=true]")).toHaveText(
    "二次函数",
  );
  for (const slider of await page.getByRole("slider").all()) {
    await expect(slider).toHaveAttribute("max", "10");
    await expect(slider).toHaveAttribute("step", "0.1");
  }
  await fit(page);
});

test("图像变换 · 第二章、方法库和自由实验室入口，转屏保留状态", async ({
  page,
}, info) => {
  await page.goto("./#catalog");
  await action(
    page.locator("summary.chapter").filter({ hasText: "第二章" }),
    info,
  );
  await action(page.locator('.links a[href="#transform"]'), info);
  await expect(page.locator("h1")).toHaveText("函数图像变换实验室");
  await action(page.locator(".transform-panel summary").first(), info);
  await expect(page.getByText(/2x − 6 = 2/)).toBeVisible();
  await page.goto("./#methods");
  const method = page
    .locator(".lesson")
    .filter({ hasText: "用对应点读懂函数图像变换" });
  await action(method.locator("summary"), info);
  await action(method.locator("a"), info);
  await expect(page.locator(".transform-board")).toBeVisible();
  await page.goto("./#lab");
  const tab = page.getByRole("button", {
    name: "函数图像变换实验室",
    exact: true,
  });
  await action(tab, info);
  await action(page.getByRole("button", { name: "绝对值函数" }), info);
  await page.locator("#num-h").fill("-3");
  await page.emulateMedia({ colorScheme: "dark" });
  const { width, height } = page.viewportSize();
  for (const size of [
    { width: height, height: width },
    { width, height },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(() =>
        page
          .locator(".plot")
          .evaluate(
            (el) =>
              el.querySelector("svg").viewBox.baseVal.width ===
              Math.max(260, el.clientWidth),
          ),
      )
      .toBe(true);
    await expect(page.locator(".formula")).toHaveText("g(x) = |x + 3| − 1");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await fit(page);
  }
  await action(page.getByRole("button", { name: "二次函数与零点" }), info);
  await expect(page.locator(".transform-board")).toHaveCount(0);
  await action(tab, info);
  await expect(page.locator(".formula")).toHaveText("g(x) = (x − 2)² − 1");
});

test("指数与对数 · 同屏对照、单独显示、渐近线和性质随底数联动", async ({
  page,
}, info) => {
  await action(page.locator('.card[href="#exp-log"]'), info);
  const press = (name) =>
    action(page.getByRole("button", { name, exact: true }), info);
  const slider = page.getByRole("slider", { name: "底数 a" });
  const field = page.getByRole("textbox");
  const exp = page.locator(".plot .exp-curve");
  const log = page.locator(".plot .log-curve");
  const separation = page.locator(".plot .mirror-line");
  await expect(page.locator("footer span")).toHaveText(version);
  await expect(field).toHaveValue("2");
  await expect(slider).toHaveValue("2");
  await expect(page.locator(".pair")).toHaveText("(1, 2) ↔ (2, 1)");
  await expect(page.locator("output")).toContainText(
    "互为反函数，关于 y = x 对称",
  );
  await expect(page.locator(".base-properties td")).toHaveText([
    "ℝ",
    "(0, +∞)",
    "(0, +∞)",
    "ℝ",
    "严格递增",
    "严格递增",
    "(0, 1)",
    "(1, 0)",
    "y = 0",
    "x = 0",
  ]);
  await expect(separation).toHaveCount(1);
  await expect(page.locator(".plot circle")).toHaveCount(2);
  await expect(page.locator(".plot .moving-pair")).toHaveCount(1);
  const exp2 = await exp.getAttribute("d"),
    log2 = await log.getAttribute("d");
  await checkPanelAccess(page, info);
  await shot(page, info, "exp-log");
  await press("0.5");
  await expect(field).toHaveValue("0.5");
  await expect(slider).toHaveValue("0.5");
  await expect(page.locator(".trend")).toHaveText(["严格递减", "严格递减"]);
  await expect(page.locator(".pair")).toHaveText("(1, 0.5) ↔ (0.5, 1)");
  await expect(exp).not.toHaveAttribute("d", exp2);
  await expect(log).not.toHaveAttribute("d", log2);
  const half = await exp.getAttribute("d");
  await press("指数函数");
  await expect(exp).toHaveAttribute("d", half);
  await expect(log).toHaveCount(0);
  await expect(separation).toHaveCount(0);
  await expect(page.locator(".log-base")).toBeHidden();
  await expect(page.locator(".asymptote-key")).toHaveText("渐近线 y = 0");
  await expect(page.locator(".relation")).toHaveText("在 ℝ 上严格递减");
  await expect(page.locator(".plot .asymptote")).toHaveCount(1);
  await press("对数函数");
  await expect(exp).toHaveCount(0);
  await expect(log).toHaveCount(1);
  await expect(page.locator(".power-base")).toBeHidden();
  await expect(page.locator(".asymptote-key")).toHaveText("渐近线 x = 0");
  await expect(page.locator(".relation")).toHaveText("在 (0, +∞) 上严格递减");
  await slider.fill("2");
  await expect(field).toHaveValue("2");
  await expect(page.locator(".log-base")).toHaveText("2");
  await expect(log).toHaveAttribute("d", log2);
  await press("同屏对照");
  await expect(exp).toHaveAttribute("d", exp2);
  await expect(separation).toHaveCount(1);
  await expect(page.locator(".plot .asymptote")).toHaveCount(0);
  await fit(page);
});

test("指数与对数 · 跨过底数 1、六位小数、非法输入恢复与重置", async ({
  page,
}, info) => {
  await page.goto("./#exp-log");
  const field = page.getByRole("textbox"),
    slider = page.getByRole("slider");
  const press = (name) =>
    action(page.getByRole("button", { name, exact: true }), info);
  await expect(page.getByRole("button", { name: "a 变号" })).toHaveCount(0);
  for (const [val, trend] of [
    ["0.99", "递减"],
    ["1.01", "递增"],
  ]) {
    await press(val);
    await expect(field).toHaveValue(val);
    await expect(page.locator(".base-insight")).toContainText("接近 1");
    await expect(page.locator(".trend")).toHaveText([
      "严格" + trend,
      "严格" + trend,
    ]);
  }
  await slider.press("ArrowLeft");
  await expect(field).toHaveValue("0.99");
  await slider.press("ArrowRight");
  await expect(field).toHaveValue("1.01");
  await field.fill("0,25");
  await expect(slider).toHaveValue("0.25");
  for (const v of ["0.000001", "100", "99.999999", "0.999999", "1.000001"]) {
    await field.fill(v);
    await expect(slider).toHaveValue(v);
    await expect(page.locator(".power-base")).toHaveText(v);
    await expect(page.locator(".log-base")).toHaveText(v);
    await expect(page.locator(".pair")).toHaveText(`(1, ${v}) ↔ (${v}, 1)`);
    expect(await page.locator(".plot").innerHTML()).not.toMatch(
      /NaN|Infinity|undefined/,
    );
  }
  await slider.press("ArrowLeft");
  await expect(field).toHaveValue("0.999999");
  await slider.press("ArrowRight");
  await expect(field).toHaveValue("1.000001");
  const valid = await page.locator(".plot").innerHTML();
  for (const v of [
    "1",
    "0",
    "−0.5",
    "-1",
    "",
    "101",
    "1.0000001",
    "2e0",
    "abc",
  ]) {
    await field.fill(v);
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("alert")).toContainText(
      "底数须大于 0 且不等于 1",
    );
    await expect(slider).toHaveValue("1.000001");
    expect(await page.locator(".plot").innerHTML()).toBe(valid);
  }
  await field.press("Escape");
  await expect(field).toHaveValue("1.000001");
  await expect(page.getByRole("alert")).toBeEmpty();
  await field.fill("1");
  await press("0.5");
  await expect(field).toHaveValue("0.5");
  await expect(page.getByRole("alert")).toBeEmpty();
  await press("对数函数");
  await field.fill("99.123456");
  await expect(slider).toHaveAttribute("max", "100");
  await press("重置");
  await expect(page.locator(".segments [aria-pressed=true]")).toHaveText(
    "同屏对照",
  );
  await expect(field).toHaveValue("2");
  await expect(slider).toHaveAttribute("min", "0.01");
  await expect(slider).toHaveAttribute("step", "0.01");
  await expect(slider).toHaveAttribute("max", "4");
  await fit(page);
});

test("指数与对数 · 第二章、知识说明、方法库、自由实验室与转屏", async ({
  page,
}, info) => {
  await page.goto("./#catalog");
  await action(
    page.locator("summary.chapter").filter({ hasText: "第二章" }),
    info,
  );
  await action(page.locator('.links a[href="#exp-log"]'), info);
  await expect(page.locator("h1")).toHaveText("指数函数与对数函数实验室");
  for (const [title, detail] of [
    ["为什么关于直线", "垂直平分"],
    ["底数跨过", "无法由结果唯一确定指数"],
    ["高考易错点", "反转不等号"],
  ]) {
    const section = page
      .locator(".set-guide details")
      .filter({ hasText: title });
    await action(section.locator("summary"), info);
    await expect(
      section.locator("p").filter({ hasText: detail }),
    ).toBeVisible();
  }
  await page.goto("./#methods");
  const method = page
    .locator(".lesson")
    .filter({ hasText: "用反函数把对数问题转为指数问题" });
  await action(method.locator("summary"), info);
  await action(method.locator("a"), info);
  await expect(page.locator(".exp-log-board")).toBeVisible();
  await page.goto("./#lab");
  const tab = page.getByRole("button", { name: "指数函数与对数函数实验室" });
  await action(tab, info);
  await action(
    page.getByRole("button", { name: "对数函数", exact: true }),
    info,
  );
  await page.locator("#num-a").fill("0.999999");
  await page.emulateMedia({ colorScheme: "dark" });
  const { width, height } = page.viewportSize();
  for (const size of [
    { width: height, height: width },
    { width, height },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(() =>
        page
          .locator(".plot")
          .evaluate(
            (el) =>
              el.querySelector("svg").viewBox.baseVal.width ===
              Math.max(260, el.clientWidth),
          ),
      )
      .toBe(true);
    await expect(page.locator(".log-base")).toHaveText("0.999999");
    await expect(page.locator(".plot .exp-curve")).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await fit(page);
  }
  await action(page.getByRole("button", { name: "二次函数与零点" }), info);
  await expect(page.locator(".exp-log-board")).toHaveCount(0);
  await action(tab, info);
  await expect(page.locator(".power-base")).toHaveText("2");
  await expect(page.locator(".plot .mirror-line")).toHaveCount(1);
});

test("函数性质 · 六种预设与定义域、单调区间、并列最值和对称性联动", async ({
  page,
}, info) => {
  await action(page.locator('.card[href="#properties"]'), info);
  const press = (name) =>
    action(page.getByRole("button", { name, exact: true }), info);
  await expect(page.locator(".property-formula")).toHaveText("f(x) = x²");
  await checkPanelAccess(page, info);
  await expect(page.locator(".property-values dd")).toHaveText([
    "ℝ",
    "[0, +∞)",
    "(−∞, 0]",
    "不存在",
    "0（x = 0）",
  ]);
  await expect(page.locator(".comparison")).toHaveText(
    "x₁ < x₂，f(x₁) > f(x₂)",
  );
  await expect(page.locator(".plot .increasing")).toHaveCount(1);
  await expect(page.locator(".plot .decreasing")).toHaveCount(1);
  await expect(page.locator(".parity")).toHaveText("偶函数");
  await shot(page, info, "properties");
  await press("2 − x²");
  await expect(page.locator(".property-values dd")).toHaveText([
    "ℝ",
    "(−∞, 0]",
    "[0, +∞)",
    "2（x = 0）",
    "不存在",
  ]);
  await press("x² − 2x");
  await expect(page.locator(".minimum")).toHaveText("−1（x = 1）");
  await expect(page.locator(".parity")).toHaveText("非奇非偶函数");
  await expect(page.locator(".mirror-values span")).toHaveText([
    "f(x) = 5.25",
    "f(−x) = −0.75",
  ]);
  await expect(page.locator(".parity-proof")).toContainText("差为 4x");
  await press("|x|");
  await action(page.locator(".link-probes"), info);
  await press("限定两点间");
  await expect(page.locator(".plot .symmetry-guide")).toHaveCount(1);
  await expect(page.locator(".maximum")).toHaveText("1.5（x = −1.5、1.5）");
  await expect(page.locator(".minimum")).toHaveText("0（x = 0）");
  await expect(page.locator(".plot .extreme")).toHaveCount(3);
  await expect(page.locator(".comparison")).toContainText("f(x₁) = f(x₂)");
  await expect(page.locator(".comparison-note")).toContainText("顶点两侧");
  await press("x³");
  await expect(page.locator(".parity")).toHaveText("奇函数");
  await expect(page.locator(".mirror-values span")).toHaveText([
    "f(x) = −3.375",
    "f(−x) = 3.375",
  ]);
  await expect(page.locator(".plot .increasing")).toHaveAttribute("d", / C/);
  await expect(page.locator(".deduction")).toContainText("严格大于 0");
  await press("1/x");
  await expect(page.locator(".probe-y")).toHaveText([
    "f(x₁) = −2/3",
    "f(x₂) = 2/3",
  ]);
  await fit(page);
});

test("函数性质 · 拖动图上两点越过彼此，双向联动、重合和重置", async ({
  page,
}, info) => {
  await page.goto("./#properties");
  const x1 = page.getByRole("slider", { name: "x₁" }),
    x2 = page.getByRole("slider", { name: "x₂" });
  await page
    .locator(".experiment")
    .evaluate((el) => el.scrollIntoView({ block: "start" }));
  async function move(i, units) {
    const point = await page.locator(".plot [data-probe]").nth(i).boundingBox();
    // Read the four-unit span from the rendered x ticks. The y ticks with
    // the same numbers sit near the center, inside these two outer marks.
    const scale = await page.locator(".plot svg").evaluate((svg) => {
      const ticks = [...svg.querySelectorAll(".ticks text")];
      const centers = (value) =>
        ticks
          .filter((t) => t.textContent === value)
          .map((t) => {
            const r = t.getBoundingClientRect();
            return r.left + r.width / 2;
          });
      return (Math.max(...centers("2")) - Math.min(...centers("-2"))) / 4;
    });
    expect(Number.isFinite(scale)).toBe(true);
    expect(scale).toBeGreaterThan(0);
    const x = point.x + point.width / 2,
      y = point.y + point.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + units * scale, y, { steps: 12 });
    await page.mouse.up();
  }
  await move(0, 3);
  await expect(x1).toHaveValue("1.5");
  await expect(x2).toHaveValue("-0.5");
  await expect(page.locator(".comparison")).toHaveText(
    "x₁ > x₂，f(x₁) > f(x₂)",
  );
  await move(1, -1);
  await expect(x2).toHaveValue("-1.5");
  await expect(page.locator(".comparison")).toContainText("f(x₁) = f(x₂)");
  await action(page.locator(".scope button").last(), info);
  await action(page.locator(".link-probes"), info);
  await x2.fill("1.9");
  await expect(x1).toHaveValue("-1.9");
  await expect(page.locator(".maximum")).toHaveText("3.61（x = −1.9、1.9）");
  await x1.fill("0");
  await expect(x2).toHaveValue("0");
  await expect(page.locator(".domain")).toHaveText("{0}");
  await expect(page.locator(".parity")).toHaveText("既是奇函数又是偶函数");
  await expect(page.locator(".comparison-note")).toContainText("重合");
  await expect(page.locator(".plot .extreme")).toHaveCount(1);
  await action(page.locator(".reset"), info);
  await expect(x1).toHaveValue("-1.5");
  await expect(x2).toHaveValue("-0.5");
  await expect(page.locator(".domain")).toHaveText("ℝ");
  await expect(page.locator(".link-probes")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

test("函数性质 · 定义域不对称的反例、反比例断点、空集和单侧最值", async ({
  page,
}, info) => {
  await page.goto("./#properties");
  const x1 = page.getByRole("slider", { name: "x₁" }),
    x2 = page.getByRole("slider", { name: "x₂" });
  await action(page.getByText("限定两点间", { exact: true }), info);
  await x2.fill("2");
  await expect(page.locator(".mirror-values span")).toHaveText([
    "f(x) = 2.25",
    "f(−x) = 2.25",
  ]);
  await expect(page.locator(".parity")).toHaveText("非奇非偶函数");
  await expect(page.locator(".parity-proof")).toContainText("−2 ∉ D");
  await x2.fill("0.5");
  await expect(page.locator(".negative-x")).toHaveText("f(−x) 无定义");
  await action(page.getByRole("button", { name: "1/x", exact: true }), info);
  await expect(page.locator(".decreasing-set")).toHaveText(
    "[−1.5, 0)、(0, 0.5]",
  );
  await expect(page.locator(".plot .decreasing")).toHaveCount(2);
  await expect(page.locator(".comparison-note")).toContainText("不能合并");
  await expect(page.locator(".comparison")).toContainText("f(x₁) < f(x₂)");
  await expect(page.locator(".plot .extreme")).toHaveCount(0);
  await x1.fill("0");
  await expect(page.locator(".property-values dd")).toHaveText([
    "(0, 0.5]",
    "无",
    "(0, 0.5]",
    "不存在",
    "2（x = 0.5）",
  ]);
  await expect(page.locator(".comparison-note")).toContainText("无定义");
  await expect(page.locator(".plot .trend-curve")).toHaveCount(1);
  await x2.fill("0");
  await expect(page.locator(".domain")).toHaveText("∅");
  await expect(page.locator(".parity")).toHaveText("无法判断");
  await expect(page.locator(".plot .trend-curve")).toHaveCount(0);
  await expect(page.locator(".plot")).toContainText("定义域为空");
  await x1.fill("-1.9");
  await expect(page.locator(".maximum")).toHaveText("−10/19（x = −1.9）");
  await action(page.getByText("自然定义域", { exact: true }), info);
  await expect(page.locator(".domain")).toHaveText("(−∞, 0) ∪ (0, +∞)");
  await expect(page.locator(".parity")).toHaveText("奇函数");
  await expect(page.locator(".plot .decreasing")).toHaveCount(2);
  await fit(page);
});

test("函数性质 · 第二章、定义推导、易错点、方法库与自由实验室转屏", async ({
  page,
}, info) => {
  await page.goto("./#catalog");
  await action(
    page.locator("summary.chapter").filter({ hasText: "第二章" }),
    info,
  );
  await action(page.locator('.links a[href="#properties"]'), info);
  await expect(page.locator("h1")).toHaveText("函数性质实验室");
  await expect(page.locator(".deduction")).toContainText("(v − u)(v + u)");
  for (const [title, line] of [
    ["怎样用定义", "任意 x₁、x₂"],
    ["最值一定", "存在 x₀"],
    ["怎样用相反数", "−x ∈ D"],
    ["高考易错点", "间断点 0"],
  ]) {
    const detail = page
      .locator(".set-guide details")
      .filter({ hasText: title });
    await action(detail.locator("summary"), info);
    await expect(detail.locator("p").filter({ hasText: line })).toBeVisible();
  }
  await page.goto("./#methods");
  const method = page
    .locator(".lesson")
    .filter({ hasText: "用作差法证明函数的单调性" });
  await action(method.locator("summary"), info);
  await expect(method.locator("li").last()).toContainText("反例");
  await action(method.locator("a"), info);
  await expect(page.locator(".property-board")).toBeVisible();
  await page.goto("./#lab");
  const tab = page.getByRole("button", { name: "函数性质实验室" });
  await action(tab, info);
  await action(page.getByRole("button", { name: "x³", exact: true }), info);
  await action(page.locator(".link-probes"), info);
  await page.getByRole("slider", { name: "x₁" }).fill("1.9");
  await page.emulateMedia({ colorScheme: "dark" });
  const { width, height } = page.viewportSize();
  for (const size of [
    { width: height, height: width },
    { width, height },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(() =>
        page
          .locator(".plot")
          .evaluate(
            (el) =>
              el.querySelector("svg").viewBox.baseVal.width ===
              Math.max(260, el.clientWidth),
          ),
      )
      .toBe(true);
    await expect(page.locator(".plot .symmetry-guide")).toHaveCount(1);
    await expect(page.locator(".probe-y")).toHaveText([
      "f(x₁) = 6.859",
      "f(x₂) = −6.859",
    ]);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await fit(page);
  }
  await action(page.getByRole("button", { name: "二次函数与零点" }), info);
  await expect(page.locator(".property-board")).toHaveCount(0);
  await action(tab, info);
  await expect(page.locator(".property-formula")).toHaveText("f(x) = x²");
  await expect(page.locator(".link-probes")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

test("单位圆 · 首页入口、特殊角、变号和整周移动联动坐标与曲线", async ({
  page,
}, info) => {
  await action(page.locator('.card[href="#trig"]'), info);
  await expect(page.locator("footer span")).toHaveText(version);
  await expect(page.locator("h1")).toHaveText("三角函数与动态单位圆实验室");
  await checkPanelAccess(page, info);
  const angle = page.getByRole("textbox"),
    slider = page.getByRole("slider");
  const values = page.locator(".ratio b");
  const ticks = page.locator(".waves text");
  await expect(angle).toHaveValue("30");
  await expect(slider).toHaveValue("30");
  await expect(page.locator(".trig-other")).toHaveText("π/6 弧度");
  await expect(values).toHaveText(["1/2", "√3/2", "√3/3"]);
  await expect(page.locator("output")).toHaveText("P = (√3/2, 1/2)");
  await expect(page.locator(".sin-wave,.cos-wave")).toHaveCount(2);
  await shot(page, info, "trig");
  const press = (name) =>
    action(page.getByRole("button", { name, exact: true }), info);
  await press("45°");
  await expect(values).toHaveText(["√2/2", "√2/2", "1"]);
  const point = page.locator(".unit-point circle").last();
  const pos = await point.getAttribute("cy");
  const sin = page.locator(".sin-point circle"),
    cos = page.locator(".cos-point circle");
  await expect(sin).toHaveAttribute("cy", await cos.getAttribute("cy"));
  await expect(sin).toHaveAttribute("cx", await cos.getAttribute("cx"));
  await press("加一周");
  await expect(angle).toHaveValue("405");
  await expect(slider).toHaveValue("405");
  await expect(ticks.first()).toHaveText("−1");
  await expect(ticks.last()).toHaveText("720°");
  await expect(point).toHaveAttribute("cy", pos);
  await expect(page.locator(".coterminal")).toHaveText("45°");
  await press("θ 变号");
  await expect(angle).toHaveValue("-405");
  await expect(page.locator(".location")).toHaveText("第四象限");
  await expect(page.locator(".rotation")).toContainText("顺时针");
  await expect(values).toHaveText(["−√2/2", "√2/2", "−1"]);
  await expect(point).not.toHaveAttribute("cy", pos);
  await press("减一周");
  await expect(slider).toHaveAttribute("min", "-1080");
  await expect(slider).toHaveValue("-765");
  await press("90°");
  await expect(values).toHaveText(["1", "0", "无定义"]);
  await expect(page.locator(".quotient")).toContainText("不能用它作分母");
  await slider.fill("180");
  await expect(page.locator(".location")).toHaveText("x 轴负半轴");
  await expect(values).toHaveText(["0", "−1", "0"]);
  await expect(angle).toHaveValue("180");
  await fit(page);
});

test("单位圆 · 弧度精确输入、正切无定义点两侧、非法输入和恢复", async ({
  page,
}, info) => {
  await page.goto("./#trig");
  const field = page.getByRole("textbox"),
    slider = page.getByRole("slider");
  const tap = (name) =>
    action(page.getByRole("button", { name, exact: true }), info);
  await tap("弧度制");
  await expect(field).toHaveValue("π/6");
  await expect(page.locator(".waves text").last()).toHaveText("2π");
  await field.fill("-3pi/4");
  await expect(page.locator(".trig-angle")).toHaveText("θ = −3π/4");
  await expect(page.locator(".trig-other")).toHaveText("−135°");
  await expect(page.locator(".location")).toHaveText("第三象限");
  await expect(page.locator(".ratio b")).toHaveText(["−√2/2", "−√2/2", "1"]);
  expect(Number(await slider.inputValue())).toBeCloseTo((-3 * Math.PI) / 4, 10);
  await field.fill("π/2");
  await expect(page.locator(".tan b")).toHaveText("无定义");
  await expect(page.locator(".location")).toHaveText("y 轴正半轴");
  await slider.press("ArrowRight");
  await expect(page.locator(".trig-other")).toHaveText("91°");
  await slider.press("ArrowLeft");
  await expect(field).toHaveValue("π/2");
  await field.fill("1.570796");
  await expect(page.locator(".signs")).toContainText("正切为正");
  await field.fill("1.570797");
  await expect(page.locator(".signs")).toContainText("正切为负");
  await expect(page.locator(".tan b")).not.toContainText("无定义");
  const previous = await page.locator(".unit-circle").innerHTML();
  for (const bad of ["π/0", "3π/", "21π"]) {
    await field.fill(bad);
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("alert")).toContainText("保留上次有效角");
    expect(await page.locator(".unit-circle").innerHTML()).toEqual(previous);
  }
  await field.press("Escape");
  await expect(field).toHaveValue("1.570797");
  await field.fill("-20π");
  await expect(page.getByRole("button", { name: "减一周" })).toBeDisabled();
  await expect(page.locator(".ratio b")).toHaveText(["0", "1", "0"]);
  await tap("角度制");
  await expect(field).toHaveValue("-3600");
  await field.fill("89.999999999");
  const before = await page.locator(".tan b").innerText();
  await tap("弧度制");
  await expect(field).toHaveValue("89.999999999π/180");
  await expect(page.locator(".signs")).toContainText("正切为正");
  await tap("角度制");
  await expect(field).toHaveValue("89.999999999");
  await expect(page.locator(".tan b")).toHaveText(before);
  await field.fill("3601");
  await expect(page.getByRole("alert")).toContainText("3600°");
  await tap("重置");
  await expect(page.getByRole("alert")).toBeEmpty();
  await expect(field).toHaveValue("30");
  await expect(slider).toHaveAttribute("max", "720");
  await fit(page);
});

test("单位圆 · 在圆周上跨过正负半周和整周拖动，标记及滑块保持同步", async ({
  page,
}, info) => {
  await page.goto("./#trig");
  await page
    .locator(".experiment")
    .evaluate((el) => el.scrollIntoView({ block: "start" }));
  const slider = page.getByRole("slider");
  const rim = await page.locator(".unit-rim").boundingBox();
  const at = (deg) => [
    rim.x + (rim.width * (1 + Math.cos((deg * Math.PI) / 180))) / 2,
    rim.y + (rim.height * (1 - Math.sin((deg * Math.PI) / 180))) / 2,
  ];
  const go = async (d) => {
    await page.mouse.move(...at(d));
    expect(Math.abs(Number(await slider.inputValue()) - d)).toBeLessThanOrEqual(
      2,
    );
  };
  await page.mouse.move(...at(30));
  await page.mouse.down();
  try {
    for (let d = 60; d <= 390; d += 30) await go(d);
    await expect(page.locator(".location")).toHaveText("第一象限");
    await expect(page.locator(".waves text").last()).toHaveText("720°");
    for (let d = 330; d >= -390; d -= 60) await go(d);
  } finally {
    await page.mouse.up();
  }
  await expect(page.locator(".location")).toHaveText("第四象限");
  await expect(page.locator(".rotation")).toContainText("顺时针");
  await expect(page.locator(".waves text").last()).toHaveText("−360°");
  if (info.project.use.hasTouch) await page.touchscreen.tap(...at(-135));
  else await page.mouse.click(...at(-135));
  await expect(page.locator(".location")).toHaveText("第三象限");
  expect(Math.abs(Number(await slider.inputValue()) + 495)).toBeLessThanOrEqual(
    2,
  );
  await expect(page.getByRole("textbox")).toHaveValue(
    await slider.inputValue(),
  );
  const y = Number(
    await page.locator(".unit-point circle").first().getAttribute("cy"),
  );
  expect(y).toBeGreaterThan(128);
  await fit(page);
});

test("单位圆 · 第四章、特殊角速记、同角关系、易错点与方法验证", async ({
  page,
}, info) => {
  await page.goto("./#catalog");
  await action(
    page.locator("summary.chapter").filter({ hasText: "第四章" }),
    info,
  );
  await action(page.locator('.links a[href="#trig"]'), info);
  await expect(page.locator("h1")).toHaveText("三角函数与动态单位圆实验室");
  await expect(page.locator(".trig-panel tbody tr")).toHaveCount(5);
  await expect(
    page.locator(".trig-panel tbody tr").last().locator("td"),
  ).toHaveText(["π/2", "1", "0", "无定义"]);
  for (const [title, line] of [
    ["弧度制与旋转方向", "180° = π"],
    ["怎样从单位圆", "最小正周期都是"],
    ["同角三角函数", "sin²θ + cos²θ = 1"],
    ["高考易错点", "不属于任何象限"],
  ]) {
    const group = page.locator(".set-guide details").filter({ hasText: title });
    await action(group.locator("summary"), info);
    await expect(group.locator("p").filter({ hasText: line })).toBeVisible();
  }
  await page.goto("./#methods");
  const lesson = page
    .locator(".lesson")
    .filter({ hasText: "用单位圆求任意角的三角函数值" });
  await action(lesson.locator("summary"), info);
  await action(lesson.locator("a"), info);
  await page.getByRole("textbox").fill("-510");
  await expect(page.locator(".coterminal")).toHaveText("210°");
  await expect(page.locator(".ratio b")).toHaveText(["−1/2", "−√3/2", "√3/3"]);
});

test("单位圆 · 自由实验室切换、暗色转屏、刻度更新和重置", async ({
  page,
}, info) => {
  await page.goto("./#lab");
  const tab = page.getByRole("button", { name: "三角函数与动态单位圆实验室" });
  await action(tab, info);
  await action(page.getByRole("button", { name: "弧度制" }), info);
  await page.getByRole("textbox").fill("5π/2");
  await page.emulateMedia({ colorScheme: "dark" });
  const { width, height } = page.viewportSize();
  for (const size of [
    { width: height, height: width },
    { width, height },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(() =>
        page
          .locator(".waves")
          .evaluate(
            (el) =>
              el.querySelector("svg").viewBox.baseVal.width ===
              Math.max(260, el.clientWidth),
          ),
      )
      .toBe(true);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator(".trig-angle")).toHaveText("θ = 5π/2");
    await expect(page.locator(".waves text").last()).toHaveText("4π");
    const rim = await page.locator(".unit-rim").boundingBox();
    expect(Math.abs(rim.width - rim.height)).toBeLessThan(0.5);
    await expect(page.locator(".tan b")).toHaveText("无定义");
    await fit(page);
  }
  await action(page.getByRole("button", { name: "二次函数与零点" }), info);
  await expect(page.locator(".unit-circle")).toHaveCount(0);
  await action(tab, info);
  await expect(page.getByRole("textbox")).toHaveValue("30");
  await expect(page.locator(".units button").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("正弦型 · 首页入口、双曲线开关、五点定位与重置", async ({
  page,
}, info) => {
  await action(page.locator('.card[href="#sine"]'), info);
  await expect(page.locator("h1")).toHaveText("正弦型函数图像变换实验室");
  await checkPanelAccess(
    page,
    info,
    ".coeffs input,.coeffs button,.phase-options button",
  );
  await expect(page.getByRole("slider")).toHaveCount(4);
  await expect(page.locator(".sine-panel dd")).toHaveText([
    "2",
    "π",
    "−π/4（左移 π/4）",
    "x = n·π/2",
    "3",
    "−1",
    "[−1, 3]",
  ]);
  await expect(page.locator(".coordinate")).toHaveText([
    "(−π/4, 1)",
    "(0, 3)",
    "(π/4, 1)",
    "(π/2, −1)",
    "(3π/4, 1)",
  ]);
  const rows = page.locator(".five-points button");
  const base = page.locator(".curve-options .original"),
    image = page.locator(".curve-options .transformed");
  const marks = page.locator(".plot .sine-point");
  await expect(marks).toHaveCount(5);
  await action(rows.nth(3), info);
  await expect(marks.nth(3)).toHaveClass(/selected/);
  await expect(rows.nth(3)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".plot svg")).toHaveAccessibleName(/第4点/);
  await action(base, info);
  await expect(page.locator(".base-curve")).toHaveCount(0);
  await expect(page.locator(".image-curve")).toBeVisible();
  await action(image, info);
  await expect(page.locator(".plot path")).toHaveCount(0);
  await expect(marks).toHaveCount(0);
  await expect(page.locator("output")).toContainText("两条曲线均已隐藏");
  await action(base, info);
  await expect(page.locator(".base-curve")).toBeVisible();
  await expect(page.locator(".image-curve")).toHaveCount(0);
  await action(rows.nth(1), info);
  await expect(image).toHaveAttribute("aria-pressed", "true");
  await expect(marks.nth(1)).toHaveClass(/selected/);
  await action(page.locator(".reset"), info);
  await expect(page.locator(".plot path")).toHaveCount(2);
  await expect(marks.first()).toHaveClass(/selected/);
  await shot(page, info, "sine");
  await fit(page);
});

test("正弦型 · 四项滑块、精确输入、π 分数和变号同步，错误时保留有效图像", async ({
  page,
}, info) => {
  await page.goto("./#sine");
  const sliders = page.getByRole("slider"),
    fields = page.getByRole("textbox");
  const path = page.locator(".image-curve"),
    phase = fields.nth(2);
  for (const [i, n] of ["-3", "-2", "0.5", "-4"].entries()) {
    const old = await path.getAttribute("d");
    await sliders.nth(i).fill(n);
    await expect(fields.nth(i)).toHaveValue(n);
    await expect(path).not.toHaveAttribute("d", old);
  }
  await phase.fill("pi/2");
  expect(await sliders.nth(2).evaluate((el) => el.valueAsNumber)).toBeCloseTo(
    Math.PI / 2,
    6,
  );
  await expect(page.locator(".formula")).toHaveText("y = −3sin(−2x + π/2) − 4");
  await expect(page.locator(".sine-now")).toHaveText("初相 π/2 · 右移 π/4");
  await expect(page.locator(".direction")).toContainText("从右向左");
  await expect(page.locator(".coordinate")).toHaveText([
    "(π/4, −4)",
    "(0, −7)",
    "(−π/4, −4)",
    "(−π/2, −1)",
    "(−3π/4, −4)",
  ]);
  const xs = await page
    .locator(".sine-point")
    .evaluateAll((nodes) =>
      nodes.map((el) => +el.querySelector("circle").getAttribute("cx")),
    );
  expect(xs.every((x, i) => !i || x < xs[i - 1])).toBe(true);
  await action(page.getByRole("button", { name: "φ 变号" }), info);
  await expect(phase).toHaveValue("-π/2");
  await expect(page.locator(".shift")).toHaveText("−π/4（左移 π/4）");
  await action(page.locator(".phase-options button").nth(2), info);
  await expect(phase).toHaveValue("π/4");
  const previous = await path.getAttribute("d");
  await phase.fill("π/0");
  await expect(phase).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("alert")).toContainText("上次有效值");
  await expect(path).toHaveAttribute("d", previous);
  await phase.press("Escape");
  await expect(phase).toHaveValue("π/4");
  await fields.nth(0).fill("100.000001");
  await expect(path).toHaveAttribute("d", previous);
  await fields.nth(0).fill("-99.123456");
  await expect(page.locator(".amplitude")).toHaveText("99.123456");
  await expect(sliders.first()).toHaveValue("-99.123456");
  await expect(page.getByRole("alert")).toBeEmpty();
  await action(page.locator(".reset"), info);
  expect(await fields.evaluateAll((els) => els.map((e) => e.value))).toEqual([
    "2",
    "2",
    "π/2",
    "1",
  ]);
});

test("正弦型 · 常函数没有最小正周期，恢复极小非零频率后可单看原函数", async ({
  page,
}, info) => {
  await page.goto("./#sine");
  const a = page.locator("#num-A"),
    omega = page.locator("#num-ω");
  await omega.fill("0");
  await expect(page.locator(".bounds")).toHaveText("{3}");
  await expect(page.locator(".sine-panel dd")).toHaveText([
    "0",
    "不存在（任意正数都是周期）",
    "常函数，无需平移",
    "任意竖直直线",
    "3",
    "3",
    "{3}",
  ]);
  await expect(page.locator(".image-curve")).toHaveAttribute(
    "d",
    /^M[\d.]+ [\d.]+ H[\d.]+$/,
  );
  await expect(page.locator(".plot .sine-point")).toHaveCount(0);
  await expect(page.locator(".five-points button:disabled")).toHaveCount(5);
  await expect(page.locator(".horizontal")).toContainText("不能除以 ω");
  await page.locator("#num-φ").fill("-π/6");
  await expect(page.locator(".bounds")).toHaveText("{0}");
  await a.fill("0");
  await omega.fill("-5");
  await expect(page.locator(".bounds")).toHaveText("{1}");
  await expect(page.locator(".period")).toContainText("不存在");
  await expect(page.locator(".formula")).toHaveText("y = 1");
  await a.fill("0.000001");
  await omega.fill("-0.000001");
  await expect(page.locator(".period")).toHaveText("2000000π");
  await expect(page.locator(".bounds")).toHaveText("[0.999999, 1.000001]");
  await expect(page.locator(".plot .base-band")).toBeVisible();
  await expect(page.locator(".sine-now")).toContainText("原函数过密");
  await expect(page.locator(".plot .sine-point")).toHaveCount(5);
  await action(page.locator(".curve-options .transformed"), info);
  await expect(page.locator(".base-curve")).toBeVisible();
  await expect(page.locator(".base-band,.image-curve")).toHaveCount(0);
  await action(page.locator(".reset"), info);
  await expect(page.locator(".period")).toHaveText("π");
  await expect(page.locator(".five-points button:enabled")).toHaveCount(5);
  await fit(page);
});

test("正弦型 · 第四章第五节、典型例题、易错点与方法库验证", async ({
  page,
}, info) => {
  await page.goto("./#catalog");
  await action(
    page.locator("summary.chapter").filter({ hasText: "第四章" }),
    info,
  );
  const entry = page.locator('.links a[href="#sine"]');
  await expect(entry).toHaveText("第五节 · 正弦型函数图像变换实验室");
  await action(entry, info);
  await expect(page.locator(".crumb")).toContainText("第四章 · 第五节");
  await expect(page.locator(".sine-data .mapping")).toContainText("h = −φ/ω");
  for (const [title, term] of [
    ["初相 φ 怎样", "左移 π/4"],
    ["高考典型例题", "相邻峰谷"],
    ["高考易错点", "没有最小正周期"],
  ]) {
    const section = page
      .locator(".set-guide details")
      .filter({ hasText: title });
    await action(section.locator("summary"), info);
    await expect(section.locator("p").filter({ hasText: term })).toBeVisible();
  }
  await page.goto("./#methods");
  const lesson = page
    .locator(".lesson")
    .filter({ hasText: "用五点法画正弦型函数图像" });
  await action(lesson.locator("summary"), info);
  await action(lesson.locator("a"), info);
  await expect(page.locator(".formula")).toHaveText("y = 2sin(2x + π/2) + 1");
  await expect(page.locator(".sine-now")).toHaveText("初相 π/2 · 左移 π/4");
});

test("正弦型 · 长小数和 π 分数在窄屏与紧凑横屏完整可读", async ({ page }) => {
  await page.goto("./#sine");
  const fields = page.getByRole("textbox");
  for (const [i, value] of [
    "-99.123456",
    "-99.123456",
    "-11459π/360",
    "-99.123456",
  ].entries())
    await fields.nth(i).fill(value);
  await expect(page.locator(".formula")).toHaveText(
    "y = −99.123456sin(−99.123456x − 11459π/360) − 99.123456",
  );
  for (const [width, height] of [
    [320, 640],
    [667, 375],
  ]) {
    await page.setViewportSize({ width, height });
    const stats = await page.locator(".experiment").evaluate(async (root) => {
      await document.fonts.ready;
      root.scrollIntoView({ block: "start" });
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const board = root.querySelector(".sine-board").getBoundingClientRect();
      return {
        top: board.top,
        bottom: board.bottom,
        right: root.querySelector(".sine-panel").getBoundingClientRect().right,
        overflow: [...root.querySelectorAll(".readout, input[type=text]")]
          .filter(
            (el) =>
              el.scrollWidth > el.clientWidth + 1 ||
              el.scrollHeight > el.clientHeight + 1,
          )
          .map((el) => el.value || el.textContent),
        narrow: [...root.querySelectorAll("input, button")]
          .filter((el) => el.getBoundingClientRect().width < 44)
          .map((el) => el.id || el.ariaLabel || el.textContent),
      };
    });
    expect(stats.overflow).toEqual([]);
    expect(stats.narrow).toEqual([]);
    expect(stats.top).toBeGreaterThanOrEqual(-0.5);
    expect(stats.bottom).toBeLessThanOrEqual(height);
    expect(stats.right).toBeLessThanOrEqual(width);
    await fit(page);
  }
});

test("正弦型 · 自由实验室、深浅主题和转屏保留参数、曲线开关与选点", async ({
  page,
}, info) => {
  await page.goto("./#lab");
  const tab = page.getByRole("button", {
    name: "正弦型函数图像变换实验室",
    exact: true,
  });
  await action(tab, info);
  await page.locator("#num-φ").fill("π/3");
  await action(page.locator(".five-points button").last(), info);
  await action(page.locator(".curve-options .original"), info);
  const { width, height } = page.viewportSize();
  for (const [w, h, colorScheme] of [
    [height, width, "dark"],
    [width, height, "light"],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      colorScheme,
    );
    await expect
      .poll(() =>
        page
          .locator(".plot")
          .evaluate(
            (el) =>
              el.querySelector("svg").viewBox.baseVal.width ===
              Math.max(260, el.clientWidth),
          ),
      )
      .toBe(true);
    await expect(page.locator(".base-curve")).toHaveCount(0);
    await expect(page.locator(".shift")).toHaveText("−π/6（左移 π/6）");
    await expect(page.locator(".sine-point").last()).toHaveClass(/selected/);
    await expect(page.locator(".coordinate").last()).toHaveText("(5π/6, 1)");
    await fit(page);
  }
  await action(
    page.getByRole("button", { name: "三角函数与动态单位圆实验室" }),
    info,
  );
  await expect(page.locator(".sine-board")).toHaveCount(0);
  await action(tab, info);
  await expect(page.locator("#num-φ")).toHaveValue("π/2");
  await expect(page.locator(".plot path")).toHaveCount(2);
});

test("解三角形 · SSA 两解叠图、切换、外接圆与几何量对照", async ({
  page,
}, info) => {
  await action(page.locator('.card[href="#triangle"]'), info);
  await expect(page.locator("h1")).toHaveText("正弦定理与余弦定理实验室");
  await checkPanelAccess(
    page,
    info,
    ".tri-modes button, .coeff input, .solutions button",
  );
  const press = (s) => action(page.locator(s), info);
  await expect(page.locator(".tri-modes small")).toHaveText([
    "三边",
    "边角边",
    "角边角",
    "角角边",
    "边边角",
  ]);
  await expect(page.locator(".solutions .count")).toHaveText("两个解");
  await expect(page.locator(".condition")).toContainText("h < a < b");
  await expect(page.locator(".other-triangle")).toHaveCount(1);
  await expect(page.locator(".tri-table tbody tr")).toHaveCount(12);
  const row = (n) =>
    page.locator(".tri-table tr").filter({ hasText: n }).locator("td");
  await expect(row("半径 R")).toHaveText(["7", "7"]);
  await expect(row("底 c 的高")).toHaveText(["5", "5"]);
  const sides = (await row("边 c").allTextContents()).map(Number);
  for (const [i, sign] of [1, -1].entries()) {
    expect(sides[i]).toBeCloseTo(5 * Math.sqrt(3) + sign * 2 * Math.sqrt(6), 7);
    expect(Number(await row("面积 S").nth(i).textContent())).toBeCloseTo(
      sides[i] * 2.5,
      7,
    );
  }
  const [b1, b2] = (await row("角 B").allTextContents()).map(parseFloat);
  expect(b1).toBeLessThan(90);
  expect(b1 + b2).toBeCloseTo(180, 6);
  await positionBoard(page);
  const before = await vertices(page);
  await press(".solutions button:last-child");
  await positionBoard(page);
  const after = await vertices(page);
  expect(after[0]).toEqual(before[0]);
  expect(after[2]).toEqual(before[2]);
  expect(after[1].x).toBeLessThan(before[1].x);
  await expect(page.locator(".tri-table thead .current")).toHaveText("解二");
  await expect(page.locator(".tri-proof li").nth(1)).toContainText("134.415");
  await expect(page.locator(".tri-quick b").first()).toHaveText("9.4032");
  await press(".show-circle");
  await expect(page.locator(".altitude")).toHaveCount(0);
  await expect(page.locator(".circumcircle, .other-circumcircle")).toHaveCount(
    2,
  );
  await expect(page.locator(".circle-note")).toContainText("半径相等");
  await press(".overlay");
  await expect(
    page.locator(".other-triangle, .other-circumcircle"),
  ).toHaveCount(0);
  await expect(page.locator(".circumcircle")).toHaveCount(1);
  await press(".overlay");
  await press(".solutions button:first-child");
  await expect(page.locator(".tri-table thead .current")).toHaveText("解一");
  await press(".reset");
  await expect(page.locator(".altitude")).toHaveCount(1);
  await expect(page.locator(".circumcircle")).toHaveCount(0);
  await shot(page, info, "triangle");
  await fit(page);
});

test("解三角形 · SSA 无解、相切、双解、直钝角与临界精度", async ({
  page,
}, info) => {
  await page.goto("./#triangle");
  const count = page.locator(".solutions .count");
  const condition = page.locator(".condition");
  const fields = page.getByRole("textbox");
  const second = page.locator(".solutions button:last-child");
  await action(second, info);
  for (const [a, result, hint] of [
    ["4.999999", "无解", "a < h"],
    ["5", "唯一解", "相切"],
    ["5.000001", "两个解", "两个交点"],
    ["9.999999", "两个解", "两个交点"],
    ["10", "唯一解", "a ≥ b"],
  ]) {
    await fields.first().fill(a);
    await expect(count).toHaveText(result);
    await expect(condition).toContainText(hint);
    await expect(second).toBeEnabled({ enabled: result === "两个解" });
    if (result === "无解") {
      await expect(page.locator(".search-circle")).toHaveCount(1);
      await expect(
        page.locator(".triangle-face, .vertex, .tri-table .current"),
      ).toHaveCount(0);
      await expect(page.locator(".tri-pairs b")).toHaveText(Array(6).fill("—"));
    }
    if (a === "5") {
      await expect(
        page.locator('.angle[data-angle="B"] .right-angle'),
      ).toHaveCount(1);
      await expect(page.locator(".tri-pairs b").nth(3)).toHaveText("90°");
    }
  }
  await fields.last().fill("90");
  await expect(count).toHaveText("无解");
  await expect(condition).toContainText("必须有 a > b");
  await fields.last().fill("120");
  await expect(count).toHaveText("无解");
  await fields.first().fill("10.000001");
  await expect(count).toHaveText("唯一解");
  for (const [params, n] of [
    [[38.613965, 54.608393, 45], "两个解"],
    [[44.031786, 50.843527, 60], "无解"],
  ]) {
    for (const [i, v] of params.entries()) await fields.nth(i).fill(String(v));
    await expect(count).toHaveText(n);
  }
  for (const [i, n] of ["无解", "唯一解", "两个解", "唯一解"].entries()) {
    await action(page.locator(".tri-samples button").nth(i), info);
    await expect(count).toHaveText(n);
  }
  await fit(page);
});

test("解三角形 · 五类条件、精确输入与滑块双向联动，拒绝非法值并可恢复", async ({
  page,
}, info) => {
  await page.goto("./#triangle");
  const fields = page.getByRole("textbox");
  const sliders = page.getByRole("slider");
  const count = page.locator(".count");
  const mode = (key) =>
    action(page.locator(".tri-modes button").filter({ hasText: key }), info);
  const fill = (i, n) => fields.nth(i).fill(String(n));
  await mode("SSS");
  await expect(page.locator(".tri-quick b")).toHaveText(["6", "12", "2.4"]);
  await expect(page.locator(".tri-proof")).toContainText("余弦定理");
  await fill(0, 0.1);
  await fill(1, 0.2);
  await fill(2, 0.3);
  await expect(count).toHaveText("无解");
  await expect(page.locator(".condition")).toContainText("两短边之和");
  await fill(0, 0.100001);
  await expect(count).toHaveText("唯一解");
  await expect(sliders.first()).toHaveValue("0.100001");
  await mode("SAS");
  await expect(fields.last()).toHaveAccessibleName("角 A 精确输入");
  await sliders.last().fill("90");
  await expect(fields.last()).toHaveValue("90");
  await expect(page.locator(".tri-quick b")).toHaveText(["24", "24", "4.8"]);
  await fill(0, "9,123456");
  await expect(sliders.first()).toHaveValue("9.123456");
  await fill(0, 99.123456);
  await expect(sliders.first()).toHaveValue("99.123456");
  await sliders.first().fill("7");
  await expect(fields.first()).toHaveValue("7");
  for (const [i, value] of [
    [0, 0],
    [0, -3],
    [0, 100.000001],
    [0, "0.0000001"],
    [0, ""],
    [0, "非数字"],
    [2, 0],
    [2, 180],
  ]) {
    await fill(i, value);
    await expect(count).toHaveText("输入无效");
    await expect(fields.nth(i)).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator(".triangle-face")).toHaveCount(0);
    await fields.nth(i).press("Escape");
    await expect(count).toHaveText("唯一解");
  }
  await mode("ASA");
  await expect(fields.nth(1)).toHaveAccessibleName("边 c 精确输入");
  await expect(page.locator(".tri-proof")).toContainText("c / sin C");
  await fill(0, 89.999999);
  await fill(2, 90.000001);
  await expect(page.locator(".condition")).toContainText("两内角之和");
  await fill(2, 90);
  await expect(count).toHaveText("唯一解");
  await mode("AAS");
  await expect(fields.last()).toHaveAccessibleName("边 a 精确输入");
  await expect(page.locator(".tri-proof")).toContainText("a / sin A");
  await expect(page.locator(".tri-pairs b").last()).toHaveText("90°");
  await fill(1, 151);
  await expect(count).toHaveText("无解");
  await action(page.locator(".reset"), info);
  await expect(count).toHaveText("两个解");
  await expect(page.locator(".tri-modes [aria-pressed=true]")).toContainText(
    "SSA",
  );
  expect(await fields.evaluateAll((els) => els.map((e) => e.value))).toEqual([
    "7",
    "10",
    "30",
  ]);
  await fit(page);
});

test("解三角形 · 点选对边与角、三条高、面积和勾股定理联动", async ({
  page,
}, info) => {
  await page.goto("./#triangle");
  await action(page.locator(".tri-samples button").last(), info);
  const law = (key) => page.locator('[data-law="' + key + '"]');
  await expect(law("reason")).toContainText("勾股定理");
  await expect(law("comparison")).toHaveText("a² = b² + c²");
  await expect(law("radius")).toHaveText("外接圆半径 R ≈ 5");
  await expect(law("correction")).toHaveText("2bc cos A ≈ 0");
  const paths = new Set();
  for (const [i, side] of [..."abc"].entries()) {
    const angle = side.toUpperCase();
    await action(page.locator(".tri-pairs button").nth(i), info);
    await expect(page.locator(".edge.highlighted")).toHaveAttribute(
      "data-side",
      side,
    );
    await expect(page.locator(".angle.highlighted")).toHaveAttribute(
      "data-angle",
      angle,
    );
    await expect(page.locator(".tri-sine .matching")).toHaveText(
      side + " / sin " + angle,
    );
    await expect(page.locator(".tri-cosine span")).toHaveText([
      side + "²",
      angle,
    ]);
    await expect(page.locator(".base-label")).toContainText(side);
    await expect(page.locator(".tri-quick b")).toHaveText([
      "24",
      "24",
      ["4.8", "8", "6"][i],
    ]);
    await expect(law("area")).toContainText("sin " + angle);
    await expect(law("height")).toContainText("S ≈ 24");
    paths.add(
      await page.locator(".altitude line").evaluate((el) => el.outerHTML),
    );
  }
  expect(paths.size).toBe(3);
  await action(page.locator(".show-height"), info);
  await expect(page.locator(".altitude")).toHaveCount(0);
  await action(page.locator(".tri-pairs button").first(), info);
  const a = page.getByRole("slider", { name: "角 A" });
  for (const [v, sign] of [
    [60, "<"],
    [90, "="],
    [120, ">"],
  ]) {
    await a.fill(String(v));
    await expect(law("comparison")).toHaveText("a² " + sign + " b² + c²");
    await expect(page.locator(".right-angle")).toHaveCount(v === 90 ? 1 : 0);
  }
  await expect(law("reason")).toContainText("钝角");
  await action(page.locator(".show-circle"), info);
  await page.getByRole("textbox", { name: "角 A 精确输入" }).fill("179.999999");
  await expect(page.locator(".outer-arc")).toHaveCount(1);
  await expect(page.locator(".circle-note")).toContainText("局部圆弧");
});

test("解三角形 · 拖动三个顶点独立测量，三点共线后可以继续拖出三角形", async ({
  page,
}, info) => {
  await page.goto("./#triangle");
  await positionBoard(page);
  const touch = info.project.name === "android";
  const [a] = await vertices(page);
  if (info.project.use.hasTouch) await page.touchscreen.tap(a.x + 10, a.y - 6);
  else await page.mouse.click(a.x + 10, a.y - 6);
  await expect(page.locator(".edge.highlighted")).toHaveAttribute(
    "data-side",
    "a",
  );
  await expect(page.locator(".solutions .count")).toHaveText("两个解");
  await action(page.locator(".reset"), info);
  await positionBoard(page);
  for (const [i, [dx, dy]] of [
    [18, -14],
    [-20, -12],
    [10, 25],
  ].entries()) {
    const before = await vertices(page);
    const area = await page.locator(".tri-quick b").first().textContent();
    await moveVertex(page, before[i], dx, dy, touch);
    await expect(page.locator(".tri-modes [aria-pressed=true]")).toContainText(
      "SSS",
    );
    await expect(page.locator(".tri-quick b").first()).not.toHaveText(area);
    const after = await vertices(page);
    for (let j = 0; j < 3; j++) {
      const distance = Math.hypot(
        after[j].x - before[j].x,
        after[j].y - before[j].y,
      );
      if (i === j) expect(distance).toBeGreaterThan(10);
      else expect(distance).toBeLessThan(0.5);
    }
    await expect(page.locator(".count")).toHaveText("唯一解");
    await expect(page.locator(".other-triangle")).toHaveCount(0);
  }
  await action(page.locator(".reset"), info);
  await expect(page.locator(".count")).toHaveText("两个解");
  await expect(page.locator(".tri-modes [aria-pressed=true]")).toContainText(
    "SSA",
  );
  await positionBoard(page);
  const [left, right, top] = await vertices(page);
  expect(right.y).toBeCloseTo(left.y, 5);
  await moveVertex(page, top, 0, left.y - top.y);
  await expect(page.locator(".count")).toHaveText("已退化");
  await expect(page.locator(".condition")).toContainText("共线");
  await expect(page.locator(".vertex")).toHaveCount(3);
  await expect(page.locator(".triangle-face")).toHaveCount(0);
  await moveVertex(page, (await vertices(page))[2], 0, 22);
  await expect(page.locator(".count")).toHaveText("唯一解");
  await expect(page.locator(".triangle-face")).toHaveCount(1);
  expect((await vertices(page))[2].y).toBeGreaterThan(left.y);
  await expect(page.locator(".tri-table .current")).not.toHaveCount(0);
  if (touch) {
    // Send an actual release with a final coordinate that differs from
    // the last pointermove, as can happen with coalesced events.
    const c = (await vertices(page))[2];
    const cdp = await page.context().newCDPSession(page);
    try {
      await page.mouse.move(c.x, c.y);
      await page.mouse.down();
      await page.mouse.move(c.x, left.y + 12);
      await expect(page.locator(".count")).toHaveText("唯一解");
      await cdp.send("Input.dispatchMouseEvent", {
        type: "mouseReleased",
        x: c.x,
        y: left.y,
        button: "left",
        buttons: 0,
        clickCount: 1,
      });
      await expect(page.locator(".count")).toHaveText("已退化");
    } finally {
      await page.mouse.up();
      await cdp.detach();
    }
  }
  await fit(page);
});

test("解三角形 · 超长和极短测量边不溢出，编辑另一边时保留未舍入值", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./#triangle");
  const fields = page.getByRole("textbox");
  const count = page.locator(".count");
  async function measureSides(mode, params, vertex) {
    await action(
      page.locator(".tri-modes button").filter({ hasText: mode }),
      info,
    );
    for (const [i, n] of params.entries()) await fields.nth(i).fill(String(n));
    await positionBoard(page);
    await moveVertex(page, (await vertices(page))[vertex], -21, 9);
    await expect(count).toHaveText("唯一解");
    await expect(page.locator(".condition")).toContainText(
      "测量值超出输入范围",
    );
    expect(
      await fields.evaluateAll((els) =>
        els
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.value),
      ),
    ).toEqual([]);
  }
  await measureSides("ASA", [89.999999, 99.123456, 90], 2);
  await expect(fields.first()).toHaveValue(/×10⁹/);
  await page.getByRole("slider", { name: "边 c", exact: true }).fill("100");
  await expect(count).toHaveText("唯一解");
  // The two large displayed values round to the same text, but the
  // underlying lengths differ by more than 7 for this drag.
  await fields.last().fill("7");
  await expect(count).toHaveText("无解");
  await expect(page.locator(".condition")).toContainText("两短边之和");
  await fields.last().fill("100.000001");
  await expect(count).toHaveText("输入无效");
  await measureSides("SAS", [0.000001, 0.000001, 1], 1);
  await expect(fields.first()).toHaveValue(/×10⁻⁷/);
  await fields.last().fill("0.000001");
  await expect(count).toHaveText("唯一解");
  await action(page.locator(".reset"), info);
  await expect(count).toHaveText("两个解");
  await expect(page.locator(".triangle-panel [aria-valuetext]")).toHaveCount(0);
});

test("解三角形 · 横竖屏切换保持选择、边角可读和图板可操作", async ({
  page,
}, info) => {
  await page.goto("./#triangle");
  await action(page.locator(".solutions button").last(), info);
  const { width, height } = page.viewportSize();
  const sizes =
    width < height
      ? [
          [height, width],
          [667, 375],
          [320, 640],
          [width, height],
        ]
      : [
          [844, 390],
          [width, height],
        ];
  await page.emulateMedia({ colorScheme: "dark" });
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h });
    await positionBoard(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator(".solutions [aria-pressed=true]")).toHaveText(
      "解二",
    );
    await expect(page.locator(".tri-table thead .current")).toHaveText("解二");
    const report = await page.locator(".experiment").evaluate((root) => {
      const svg = root.querySelector(".plot svg");
      const viewport = svg.getBoundingClientRect();
      const box = root.querySelector(".board").getBoundingClientRect();
      return {
        cut: [...svg.querySelectorAll("text")]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.left < viewport.left - 1 ||
              r.right > viewport.right + 1 ||
              r.top < viewport.top - 1 ||
              r.bottom > viewport.bottom + 1 ||
              r.height < 10
            );
          })
          .map((n) => n.textContent),
        overflow: [
          ...root.querySelectorAll(".readout, input[type=text], button"),
        ]
          .filter(
            (el) =>
              el.scrollWidth > el.clientWidth + 1 ||
              el.scrollHeight > el.clientHeight + 1,
          )
          .map((el) => el.value || el.textContent),
        top: box.top,
        bottom: box.bottom,
      };
    });
    expect(report.cut, w + "×" + h).toEqual([]);
    expect(report.overflow).toEqual([]);
    expect(report.top).toBeGreaterThanOrEqual(-0.5);
    expect(report.bottom).toBeLessThanOrEqual(h);
    await action(page.locator(".tri-pairs button").first(), info);
    await expect(page.locator(".angle.highlighted")).toHaveAttribute(
      "data-angle",
      "A",
    );
    await action(page.locator(".tri-pairs button").last(), info);
    await fit(page);
  }
  await positionBoard(page);
  const p = (await vertices(page))[2];
  await moveVertex(page, p, 10, 20);
  await expect(page.locator(".tri-known")).toContainText("拖动测量");
});

test("解三角形 · 第四章第六节、例题、易错点、方法库和自由实验室", async ({
  page,
}, info) => {
  await page.goto("./#catalog");
  await action(
    page.locator("summary.chapter").filter({ hasText: "第四章" }),
    info,
  );
  const entry = page.locator('.links a[href="#triangle"]');
  await expect(entry).toHaveText("第六节 · 正弦定理与余弦定理实验室");
  await action(entry, info);
  await expect(page.locator(".crumb")).toContainText("第四章 · 第六节");
  await expect(page.locator(".lesson")).toHaveCount(2);
  for (const [title, term] of [
    ["方法选择指南", "夹边"],
    ["为什么 SSA", "反向延长线"],
    ["高考例题一", "5√3 − 2√6"],
    ["高考例题二", "12√3"],
    ["高考易错点", "外接圆直径"],
  ]) {
    const section = page
      .locator(".set-guide details")
      .filter({ hasText: title });
    await action(section.locator("summary"), info);
    await expect(section.locator("p").filter({ hasText: term })).toBeVisible();
  }
  await page.goto("./#models");
  await expect(page.locator('.card[href="#triangle"] small')).toHaveText(
    "第四章 · 第六节",
  );
  await page.goto("./#methods");
  const lessons = page
    .locator(".lesson")
    .filter({ has: page.locator('a[href="#triangle"]') });
  await expect(lessons).toHaveCount(2);
  for (const [i, term] of ["补角", "12√3"].entries()) {
    await action(lessons.nth(i).locator("summary"), info);
    await expect(
      lessons.nth(i).locator("li").filter({ hasText: term }),
    ).toBeVisible();
  }
  await action(lessons.first().locator("a"), info);
  await expect(page.locator(".tri-table")).toBeVisible();
  await page.goto("./#lab");
  const tab = page.getByRole("button", { name: "正弦定理与余弦定理实验室" });
  await action(tab, info);
  await action(page.locator(".tri-samples button").first(), info);
  await expect(page.locator(".count")).toHaveText("无解");
  await action(page.locator(".tabs button").first(), info);
  await expect(page.locator(".triangle-board")).toHaveCount(0);
  await action(tab, info);
  await expect(page.locator(".count")).toHaveText("两个解");
  await fit(page);
});
function vectorActions(page, info) {
  const fields = page.getByRole("textbox");
  const sliders = page.getByRole("slider");
  const press = (name) =>
    action(page.getByRole("button", { name, exact: true }), info);
  const fill = async (...numbers) => {
    for (const [i, n] of numbers.entries()) await fields.nth(i).fill(String(n));
  };
  const values = () => fields.evaluateAll((els) => els.map((e) => e.value));
  return {
    fields,
    sliders,
    press,
    fill,
    values,
    result: page.locator(".v-result p").first(),
  };
}

test("平面向量 · 等比例坐标、分量高亮和两种加减作图法", async ({
  page,
}, info) => {
  await action(page.locator('.card[href="#vectors"]'), info);
  const { press, result } = vectorActions(page, info);
  await expect(page.locator(".crumb")).toContainText("第五章");
  await expect(result).toHaveText("c = a + b = (2, 3)");
  await checkPanelAccess(
    page,
    info,
    ".v-ops button,.v-coords button,.v-coords input",
  );
  await expect(page.locator(".v-pick small")).toHaveText([
    "模 3.162 · 18.4°",
    "模 2.236 · 116.6°",
  ]);
  await expect(page.locator(".v-brief")).toHaveText("模 3.606 · 56.3°");
  await expect(page.locator(".v-detail small")).toHaveText([
    "横正向右 · 纵正向上",
    "横负向左 · 纵正向上",
    "横正向右 · 纵正向上",
  ]);
  const arrow = async (id, from, to) => {
    const segment = await page
      .locator('[data-vector="' + id + '"]')
      .evaluate((el) => {
        const svg = el.ownerSVGElement;
        const { width, height } = svg.viewBox.baseVal;
        const anchor = svg.querySelector("[data-handle=a] circle");
        const scale = (anchor.cx.baseVal.value - width / 2) / 3;
        const line = el.querySelector("line");
        const tip = el.querySelector(".arrow-head").points[0];
        return [
          [line.x1.baseVal.value, line.y1.baseVal.value],
          [tip.x, tip.y],
        ].map(([x, y]) => [(x - width / 2) / scale, (height / 2 - y) / scale]);
      });
    for (const [i, p] of [from, to].entries()) {
      expect(segment[i][0]).toBeCloseTo(p[0], 6);
      expect(segment[i][1]).toBeCloseTo(p[1], 6);
    }
  };
  await arrow("a", [0, 0], [3, 1]);
  await arrow("b", [0, 0], [-1, 2]);
  await arrow("c", [0, 0], [2, 3]);
  await arrow("shift-b", [3, 1], [2, 3]);
  await expect(page.locator('[data-vector="shift-a"]')).toHaveCount(0);
  await press("选择向量 b 的端点和分量");
  await expect(page.locator(".v-pick .v-b")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".component-lines")).toHaveAttribute(
    "stroke",
    "var(--green)",
  );
  await press("平行四边形");
  await arrow("shift-a", [-1, 2], [2, 3]);
  await expect(page.locator(".vector-parallelogram")).toHaveCount(1);
  await expect(result).toHaveText("c = a + b = (2, 3)");
  await press("减法");
  await expect(result).toHaveText("c = a − b = (4, −1)");
  await arrow("second", [0, 0], [1, -2]);
  await arrow("c", [0, 0], [4, -1]);
  await arrow("shift-b", [3, 1], [4, -1]);
  await press("三角形法则");
  await arrow("c", [-1, 2], [3, 1]);
  await expect(page.locator(".v-proof li").first()).toContainText(
    "从 b 的终点指向 a 的终点",
  );
  await expect(page.locator(".vector-parallelogram")).toHaveCount(0);
  await press("平移");
  await arrow("c", [-1, 2], [2, 3]);
  await arrow("connector", [3, 1], [2, 3]);
  await expect(result).toHaveText("c = a = (3, 1)");
  await expect(page.locator(".v-proof")).toContainText(
    "P = (−1, 2)，Q = (2, 3)",
  );
  await press("重置");
  await expect(page.locator(".v-pick .v-a")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await shot(page, info, "vectors");
  await fit(page);
});

test("平面向量 · 八个参数精确输入、变号、量程、无效输入保护与重置", async ({
  page,
}, info) => {
  await page.goto("./#vectors");
  const { press, fields, sliders, fill, values, result } = vectorActions(
    page,
    info,
  );
  await expect(fields).toHaveCount(8);
  await expect(sliders).toHaveCount(8);
  const precise = [
    -99.123456, 0.000001, 0, -100, -0.000001, 100, -99.999999, 0,
  ];
  await fill(...precise);
  for (const [i, n] of precise.entries()) {
    expect(await sliders.nth(i).evaluate((e) => e.valueAsNumber)).toBeCloseTo(
      n,
      8,
    );
    await action(page.locator(".coeff button").nth(i), info);
    await expect(fields.nth(i)).toHaveValue(String(-n));
    expect(await sliders.nth(i).evaluate((e) => e.valueAsNumber)).toBeCloseTo(
      -n,
      8,
    );
  }
  await expect(sliders.first()).toHaveAttribute("max", "100");
  await expect(sliders.first()).toHaveAttribute("step", "0.000001");
  await fields.first().fill("−3,125");
  await expect(sliders.first()).toHaveValue("-3.125");
  await press("加法");
  const prior = await result.textContent();
  for (const x of ["-", "0.0000001", "100.000001", "1e20", "<svg>", ""]) {
    await fields.first().fill(x);
    await expect(fields.first()).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator(".v-coords .error")).toContainText("x₁ 输入无效");
    await expect(result).toHaveText(prior);
  }
  await fields.first().press("Escape");
  await expect(fields.first()).toHaveValue("-3.125");
  await expect(page.locator(".v-coords .error")).toBeEmpty();
  await fields.nth(4).fill("∞");
  await fields.nth(7).fill("101");
  await expect(page.locator(".v-factors .error")).toContainText("λ 输入无效");
  await expect(page.locator(".v-target .error")).toContainText("t 输入无效");
  await expect(result).toHaveText(prior);
  await press("重置");
  expect(await values()).toEqual(["3", "1", "-1", "2", "2", "-1", "5", "4"]);
  await expect(page.locator("[aria-invalid=true]")).toHaveCount(0);
  await expect(result).toHaveText("c = a + b = (2, 3)");
  await expect(sliders.first()).toHaveAttribute("max", "10");
  await fit(page);
});

test("平面向量 · 相等、相反、零向量、负数数乘和单位向量", async ({
  page,
}, info) => {
  await page.goto("./#vectors");
  const { press, result, fill, fields } = vectorActions(page, info);
  const condition = page.locator(".v-condition");
  await press("相等");
  await expect(condition).toContainText("相等");
  await expect(result).toHaveText("c = a + b = (6, 2)");
  await press("减法");
  await expect(page.locator("[data-vector=c] .zero-vector")).toHaveCount(1);
  await expect(result).toHaveText("c = a − b = (0, 0)");
  await press("相反");
  await expect(condition).toContainText("互为相反向量");
  await press("加法");
  await expect(result).toHaveText("c = a + b = (0, 0)");
  await expect(page.locator(".v-brief")).toContainText("方向未定");
  await fill(-3, 4);
  await press("单位向量");
  await expect(result).toHaveText("c = a / |a| = (−0.6, 0.8)");
  await expect(page.locator(".v-brief")).toHaveText("模 1 · 126.9°");
  await press("数乘");
  await press("系数 λ变号");
  await expect(result).toHaveText("c = λa = (6, −8)");
  await expect(page.locator(".v-brief")).toHaveText("λ = −2 · 模 10 · 306.9°");
  await expect(page.locator(".v-proof")).toContainText("反向");
  await fields.nth(4).fill("0");
  await expect(result).toHaveText("c = λa = (0, 0)");
  await press("零向量");
  await expect(condition).toContainText("与任意向量共线");
  await press("单位向量");
  await expect(result).toHaveText("|a| = 0 · 无法单位化");
  await expect(page.locator("[data-vector=c]")).toHaveCount(0);
  await expect(page.locator(".v-proof")).toContainText("不能把 0 作为除数");
  await press("相等");
  await expect(condition).toContainText("既相等又互为相反向量");
  await expect(page.locator(".arrow-head")).toHaveCount(0);
  await fill(0, -0.000001);
  await expect(result).toHaveText("c = a / |a| = (0, −1)");
  await expect(page.locator(".v-brief")).toHaveText("模 1 · 270°");
  await fit(page);
});
test("平面向量 · 正向线性组合、反向分解、共线和双零基底", async ({
  page,
}, info) => {
  await page.goto("./#vectors");
  const { press, fields, fill, result } = vectorActions(page, info);
  const count = page.locator(".v-count");
  const factors = page.locator(".v-lambda,.v-mu");
  await press("线性组合");
  await expect(result).toHaveText("c = λa + μb = (7, 0)");
  await expect(page.locator(".v-term")).toHaveText([
    "λa = (6, 2)",
    "μb = (1, −2)",
    "λa + μb = (7, 0)",
  ]);
  await expect(page.locator(".v-proof")).toContainText(
    "2 × 3 + (−1) × (−1) = 7",
  );
  await fields.nth(5).fill("1");
  await expect(result).toHaveText("c = λa + μb = (5, 4)");
  await press("求分解系数");
  await expect(result).toHaveText("目标 c = (5, 4)");
  await expect(count).toContainText("唯一解");
  await expect(factors).toHaveText(["λ = 2", "μ = 1"]);
  await expect(page.locator(".v-proof")).toContainText("消去 μ");
  await expect(page.locator(".v-det")).toHaveText("D = x₁y₂ − y₁x₂ = 7");
  await press("平行四边形");
  await expect(page.locator(".vector-parallelogram")).toHaveCount(1);
  await press("共线");
  await expect(page.locator(".v-condition")).toContainText("共线、反向");
  await expect(count).toContainText("无解");
  await expect(
    page.locator(".vector-parallelogram,[data-vector=shift-b]"),
  ).toHaveCount(0);
  await fields.nth(6).fill("4");
  await fields.nth(7).fill("-2");
  await expect(count).toContainText("无穷多解");
  await expect(factors).toHaveText(["例如 λ = 2", "μ = 0"]);
  await press("零向量");
  await expect(factors).toHaveText(["例如 λ = 0", "μ = −2/3"]);
  await press("相等");
  await expect(count).toContainText("无解");
  await expect(page.locator(".v-proof")).toContainText("a、b 分别");
  await fields.nth(6).fill("0");
  await fields.nth(7).fill("0");
  await expect(count).toContainText("任意系数");
  await expect(page.locator(".zero-vector")).toHaveCount(3);
  await fill(-3, 0, 0, 6, 2, 1, 1, -2);
  await expect(factors).toHaveText(["λ = −1/3", "μ = −1/3"]);
  await expect(page.locator(".v-brief")).toHaveText("λ = −1/3 · μ = −1/3");
  await press("求合向量");
  await expect(result).toHaveText("c = λa + μb = (−6, 6)");
  await fit(page);
});

test("平面向量 · 六位小数、近共线、组合抵消与坐标极值", async ({
  page,
}, info) => {
  await page.goto("./#vectors");
  const { press, fill, result } = vectorActions(page, info);
  const count = page.locator(".v-count");
  await fill(
    100,
    99.999999,
    99.999999,
    99.999998,
    99.999998,
    -99.999999,
    100,
    -100,
  );
  await expect(page.locator(".v-det")).toHaveText(
    "D = x₁y₂ − y₁x₂ = −0.000000000001",
  );
  await expect(count).toContainText("唯一解");
  await expect(page.locator(".v-lambda")).toHaveText("λ = −19999999700000000");
  await expect(page.locator(".v-mu")).toHaveText("μ = 19999999900000000");
  await expect(page.locator(".v-explain")).toContainText("分解项远大于目标");
  await expect(
    page.locator("[data-vector=first],[data-vector=second]"),
  ).toHaveCount(0);
  await expect(result).toHaveText("目标 c = (100, −100)");
  await press("线性组合");
  await expect(page.locator(".v-detail.v-c b")).toHaveText("(−1×10⁻¹², 0)");
  await fill(-100, 100, 100, -100, -100, 100);
  await expect(page.locator(".v-detail.v-c b")).toHaveText("(20000, −20000)");
  await expect(page.locator(".v-detail.v-c small")).toHaveText(
    "横正向右 · 纵负向下",
  );
  await fill(0.1, 0.3, 0.3, 0.9);
  await expect(page.locator(".v-condition")).toContainText("共线、同向");
  await expect(page.locator(".v-det")).toHaveText("D = x₁y₂ − y₁x₂ = 0");
  await fill(0.000001, 0, 0, 0.000001);
  await press("加法");
  await expect(page.locator(".vector-plot .arrow-head")).toHaveCount(4);
  await expect(page.locator(".vector-plot svg")).not.toContainText(
    /NaN|Infinity|undefined/,
  );
  const o = await vectorPoint(page, "origin"),
    a = await vectorPoint(page, "a"),
    b = await vectorPoint(page, "b");
  expect(a.x - o.x).toBeGreaterThan(20);
  expect(a.x - o.x).toBeCloseTo(o.y - b.y, 2);
  await fit(page);
});

test("平面向量 · 连续拖动两个端点，触摸归零、重叠选取和单轴精度", async ({
  page,
}, info) => {
  await page.goto("./#vectors");
  const { press, values, fields, result } = vectorActions(page, info);
  const touch = info.project.name === "android";
  await positionBoard(page);
  const point = (key) => vectorPoint(page, key);
  const b = await point("b");
  if (info.project.use.hasTouch) await page.touchscreen.tap(b.x + 10, b.y + 7);
  else await page.mouse.click(b.x + 10, b.y + 7);
  await expect(page.locator(".v-pick .v-b")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await fields.nth(1).fill("1.123456");
  await positionBoard(page);
  const a = await point("a");
  await moveVertex(page, { x: a.x - 8, y: a.y + 6 }, -22, 0, touch);
  const after = await values();
  expect(+after[0]).toBeLessThan(3);
  expect(after.slice(1, 4)).toEqual(["1.123456", "-1", "2"]);
  await expect(page.locator(".v-pick .v-a")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const before = await result.textContent();
  await moveVertex(page, await point("b"), -14, 22, touch);
  const next = await values();
  expect(next.slice(0, 2)).toEqual(after.slice(0, 2));
  expect(+next[2]).toBeLessThan(-1);
  expect(+next[3]).toBeLessThan(2);
  await expect(result).not.toHaveText(before);
  await press("重置");
  await positionBoard(page);
  const start = await point("a"),
    o = await point("origin");
  await moveVertex(page, start, o.x - start.x, o.y - start.y, touch);
  await expect(page.locator("[data-vector=a] .zero-vector")).toHaveCount(1);
  await expect(page.locator(".v-pick .v-a b")).toHaveText("(0, 0)");
  await press("相等");
  await press("选择向量 b 的端点和分量");
  await positionBoard(page);
  await moveVertex(page, await point("b"), 20, 23, touch);
  const overlap = await values();
  expect(overlap.slice(0, 2)).toEqual(["0", "0"]);
  expect(+overlap[2]).toBeGreaterThan(0);
  expect(+overlap[3]).toBeLessThan(0);
  await press("重置");
  await expect(result).toHaveText("c = a + b = (2, 3)");
  await fit(page);
});
test("平面向量 · 横竖屏与 320 像素窄屏的双主题、箭头颜色和完整读数", async ({
  page,
}, info) => {
  test.setTimeout(60000);
  await page.goto("./#vectors");
  const { width, height } = page.viewportSize();
  const { press, fill } = vectorActions(page, info);
  await fill(-0.012345, -0.012345, -0.012345, -0.012345);
  await press("平移");
  const sizes =
    width < height
      ? [
          [width, height],
          [height, width],
          [320, 640],
          [667, 375],
          [844, 390],
        ]
      : [
          [width, height],
          [844, 1050],
          [1024, 768],
        ];
  for (const [i, [w, h]] of sizes.entries()) {
    await page.setViewportSize({ width: w, height: h });
    const theme = i % 2 ? "light" : "dark";
    await page.emulateMedia({ colorScheme: theme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await positionBoard(page);
    const report = await page.locator(".experiment").evaluate((root) => {
      const f = (s) => root.querySelector(s);
      const board = f(".board").getBoundingClientRect();
      const svg = f(".plot svg");
      const m = svg.getScreenCTM();
      const { width, height } = svg.viewBox.baseVal;
      return {
        clipped: [...svg.querySelectorAll("text")]
          .filter((el) => {
            const b = el.getBBox();
            return (
              b.x < -0.5 ||
              b.y < -0.5 ||
              b.x + b.width > width + 0.5 ||
              b.y + b.height > height + 0.5
            );
          })
          .map((el) => el.textContent),
        colors: ["a", "b", "c"].map((key) => [
          getComputedStyle(f('[data-vector="' + key + '"] line')).stroke,
          getComputedStyle(f(".v-detail.v-" + key)).color,
        ]),
        aspect: m.a / m.d,
        top: board.top,
        bottom: board.bottom,
        overflow: [
          ...root.querySelectorAll(
            ".readout,button,input[type=text],.coeff label",
          ),
        ]
          .filter(
            (el) =>
              el.scrollWidth > el.clientWidth + 1 ||
              el.scrollHeight > el.clientHeight + 1,
          )
          .map((el) => el.value || el.textContent),
      };
    });
    expect(report.clipped, w + "×" + h).toEqual([]);
    expect(report.overflow, w + "×" + h).toEqual([]);
    expect(report.aspect).toBeCloseTo(1, 6);
    for (const [stroke, label] of report.colors) expect(stroke).toBe(label);
    expect(new Set(report.colors.map(([color]) => color)).size).toBe(3);
    expect(report.top).toBeGreaterThanOrEqual(-0.5);
    expect(report.bottom).toBeLessThanOrEqual(h);
    await press("选择向量 b 的端点和分量");
    await expect(page.locator(".v-pick .v-b")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await fit(page);
  }
  await press("重置");
  await positionBoard(page);
  await moveVertex(
    page,
    await vectorPoint(page, "b"),
    -12,
    18,
    info.project.name === "android",
  );
  await expect(page.locator(".v-pick .v-b b")).not.toHaveText("(−1, 2)");
});

test("平面向量 · 第五章目录、两道高考例题、方法库和自由实验室切换", async ({
  page,
}, info) => {
  const { press, result } = vectorActions(page, info);
  const title = "平面向量基础与线性运算实验室";
  await page.goto("./#catalog");
  await action(
    page.locator("summary.chapter").filter({ hasText: "第五章" }),
    info,
  );
  const entry = page.locator('.links a[href="#vectors"]');
  await expect(entry).toHaveText(title);
  await action(entry, info);
  await expect(page.locator("h1")).toHaveText(title);
  await expect(page.locator(".lesson")).toHaveCount(2);
  for (const [title, phrase] of [
    ["平面向量基本定理与坐标消元", "有且只有一对实数"],
    ["高考例题一", "m = −6"],
    ["高考例题二", "7λ = 14"],
    ["高考易错点", "不能单位化"],
  ]) {
    const detail = page
      .locator(".set-guide details")
      .filter({ hasText: title });
    await action(detail.locator("summary"), info);
    await expect(detail.locator("p").filter({ hasText: phrase })).toBeVisible();
  }
  await page.goto("./#models");
  await expect(page.locator('.card[href="#vectors"] small')).toHaveText(
    "第五章 · 平面向量",
  );
  await page.goto("./#methods");
  const lessons = page
    .locator(".lesson")
    .filter({ has: page.locator('a[href="#vectors"]') });
  await expect(lessons).toHaveCount(2);
  for (const [i, phrase] of ["6 + m = 0", "λ − μ = 5"].entries()) {
    await action(lessons.nth(i).locator("summary"), info);
    await expect(
      lessons.nth(i).locator("li").filter({ hasText: phrase }),
    ).toBeVisible();
  }
  await action(lessons.last().locator("a"), info);
  await expect(page.locator(".v-target")).toBeVisible();
  await page.goto("./#lab");
  await press(title);
  await press("相反");
  await expect(result).toHaveText("c = a + b = (0, 0)");
  await action(page.locator(".tabs button").first(), info);
  await expect(page.locator(".vector-board")).toHaveCount(0);
  await press(title);
  await expect(result).toHaveText("c = a + b = (2, 3)");
  await fit(page);
});

function dotActions(page, info) {
  const read = key => page.locator('[data-dot="' + key + '"]');
  const press = name => action(page.getByRole("button", { name, exact: true }), info);
  const field = key => page.locator("#num-" + key);
  const set = async (symbols, values) => {
    for (const [i, key] of [...symbols].entries())
      await field(key).fill(String(values[i]));
  };
  const move = async (key, dx, dy) => {
    await positionBoard(page);
    await moveVertex(page, await vectorPoint(page, key), dx, dy, info.project.name === "android");
  };
  return { read, press, field, set, move };
}

test("数量积 · 首页入口、坐标与几何验算、负投影及交换投影方向", async ({ page }, info) => {
  await action(page.locator('.card[href="#dot-product"]'), info);
  const { read, press } = dotActions(page, info);
  await expect(page.locator("footer span")).toHaveText(version);
  await expect(page.locator(".crumb")).toContainText("第五章 · 第三节");
  await checkPanelAccess(page, info, ".dot-mode button,.dot-coords input,.dot-coords button");
  await expect(read("result")).toHaveText("= −8");
  await expect(read("relation")).toHaveText("钝角 · 负");
  await expect(read("multiply")).toHaveText("4 × (−2) + 0 × 3");
  await expect(read("coordinate")).toHaveText("坐标法 = −8");
  await expect(read("geometry")).toHaveText("几何法 ≈ −8");
  await expect(read("check")).toContainText("一致");
  await expect(read("scalar")).toContainText("≈ −2");
  await expect(read("magnitude")).toContainText("≈ 2");
  await expect(read("foot")).toContainText("(−2, 0)");
  await expect(page.locator(".dot-drop")).toHaveCount(1);
  await expect(page.locator(".dot-angle")).toHaveCount(1);
  // Read the actual SVG tip, the world origin and the two axes from the DOM.
  const tip = () => page.locator('[data-vector="projection"] .arrow-head').evaluate(el => {
    const { width, height } = el.ownerSVGElement.viewBox.baseVal;
    const get = key => el.ownerSVGElement.querySelector('[data-handle="' + key + '"] circle');
    const sx = (get("a").cx.baseVal.value - width / 2) / 4;
    const sy = (height / 2 - get("b").cy.baseVal.value) / 3;
    const p = el.points[0];
    return { x: (p.x - width / 2) / sx, y: (height / 2 - p.y) / sy, sx, sy };
  });
  const h = await tip();
  expect(h.sx).toBeCloseTo(h.sy, 4);
  expect(h.x).toBeCloseTo(-2, 5);
  expect(h.y).toBeCloseTo(0, 5);
  await press("a 投向 b");
  await expect(read("result")).toHaveText("= −8");
  await expect(read("projectionTitle")).toHaveText("a 在 b 上的投影");
  await expect(read("scalar")).toContainText("−2.2188");
  const j = await tip();
  expect(j.x).toBeCloseTo(16 / 13, 5);
  expect(j.y).toBeCloseTo(-24 / 13, 5);
  await press("重置");
  await expect(read("projectionTitle")).toHaveText("b 在 a 上的投影");
  await shot(page, info, "dot-product");
  await fit(page);
});

test("数量积 · 正负、同向、反向、垂直及运算律与模长", async ({ page }, info) => {
  await page.goto("./#dot-product");
  const { read, press, field } = dotActions(page, info);
  await press("锐角");
  await expect(read("angle")).toHaveText("θ ≈ 71.565051°");
  await expect(read("cosine")).toContainText("0.316227");
  await expect(read("result")).toHaveText("= 1");
  await expect(read("commute")).toContainText("≈ 1");
  await expect(read("scale")).toContainText("≈ −2");
  await press("垂直");
  await expect(read("angle")).toHaveText("θ = 90°");
  await expect(read("proof")).toContainText("a ⊥ b");
  await expect(read("distribute")).toContainText("≈ 5");
  await expect(read("distance")).toHaveText("|a − b| ≈ 5");
  await expect(page.locator(".dot-right")).toHaveCount(1);
  await expect(page.locator(".dot-angle")).toHaveCount(0);
  await field("u").fill("2.000001");
  await expect(read("coordinate")).toHaveText("坐标法 = 0.000002");
  await expect(read("proof")).toContainText("不垂直");
  await expect(page.locator(".dot-right")).toHaveCount(0);
  await press("同向");
  await expect(read("angle")).toHaveText("θ = 0°");
  await expect(read("relation")).toHaveText("同向 · 正");
  await expect(read("distance")).toHaveText("|a − b| = 0");
  await press("反向");
  await expect(read("angle")).toHaveText("θ = 180°");
  await expect(read("relation")).toHaveText("反向 · 负");
  await expect(read("foot")).toContainText("(−3, −1)");
  await press("钝角");
  await expect(read("coordinate")).toHaveText("坐标法 = −8");
  await fit(page);
});

test("数量积 · 六位坐标、近垂直、近共线与极小非零向量", async ({ page }, info) => {
  await page.goto("./#dot-product");
  const { read, set, press } = dotActions(page, info);
  await set("xyuv", [100,99.999999,-99.999998,99.999999]);
  await expect(read("coordinate")).toHaveText("坐标法 = 0.000000000001");
  await expect(read("angle")).toContainText("略小于 90°");
  await expect(read("proof")).toContainText("不垂直");
  await expect(page.locator(".dot-right")).toHaveCount(0);
  await press("向量 b 横分量变号");
  await press("向量 b 纵分量变号");
  await expect(read("angle")).toContainText("略大于 90°");
  await expect(read("coordinate")).toHaveText("坐标法 = −0.000000000001");
  await expect(read("check")).toContainText("一致");
  await set("uv", [99.999999,99.999998]);
  await expect(read("cosine")).toContainText("略小于 1");
  await expect(read("angle")).toContainText("略大于 0°");
  await expect(read("relation")).toContainText("锐角");
  await set("uv", [-99.999999,-99.999998]);
  await expect(read("cosine")).toContainText("略大于 −1");
  await expect(read("angle")).toContainText("略小于 180°");
  await set("xyuv", ["0.000001",0,0,"0.000001"]);
  await expect(read("relation")).toHaveText("垂直 · 零");
  await expect(read("check")).toContainText("一致");
  await expect(page.locator(".dot-right")).toHaveCount(1);
  await expect(page.locator(".vector-plot .arrow-head")).toHaveCount(2);
  await expect(page.locator(".dot-panel")).not.toContainText(/NaN|Infinity|undefined/);
});

test("数量积 · 零向量的夹角无定义，零目标与零来源的投影不同", async ({ page }, info) => {
  await page.goto("./#dot-product");
  const { read, set, press } = dotActions(page, info);
  await press("零向量");
  await expect(read("result")).toHaveText("= 0");
  await expect(read("angle")).toHaveText("夹角无定义");
  await expect(read("cosine")).toHaveText("余弦无定义");
  await expect(read("proof")).toContainText("不能判定垂直");
  await expect(read("scalar")).toHaveText("标量投影无定义");
  await expect(page.locator(".dot-right,.dot-angle,.dot-drop,[data-vector=projection]")).toHaveCount(0);
  await press("a 投向 b");
  await expect(read("foot")).toHaveText("向量 OH = (0, 0)");
  await expect(page.locator("[data-vector=projection] .zero-vector")).toHaveCount(1);
  await set("uv", [0,0]);
  await expect(read("vector")).toHaveText("投影向量无定义");
  await expect(page.locator(".zero-vector")).toHaveCount(2);
  await press("按模与夹角");
  await set("rsθ", [0,5,90]);
  await expect(read("shortAngle")).toHaveText("夹角无定义");
  await expect(read("relation")).toContainText("含零向量");
  await expect(page.locator(".dot-right")).toHaveCount(0);
  await set("r", [1]);
  await expect(read("angle")).toHaveText("θ = 90°");
  await expect(page.locator(".dot-right")).toHaveCount(1);
  await press("重置");
  await expect(read("result")).toHaveText("= −8");
});

test("数量积 · 模角反算坐标、角度滑块、常用角与差向量最值", async ({ page }, info) => {
  await page.goto("./#dot-product");
  const { read, press, field, set } = dotActions(page, info);
  await press("按模与夹角");
  await checkPanelAccess(page, info, ".dot-mode button,.dot-polar input,.dot-angles button");
  await expect(page.getByRole("slider")).toHaveCount(3);
  await expect(read("coordinate")).toHaveText("坐标法 ≈ 6");
  await expect(read("pointB")).toContainText("1.5, 2.598076");
  await expect(read("scalar")).toContainText("≈ 1.5");
  const angle = page.getByRole("slider",{ name:"夹角（度）滑块" });
  await expect(angle).toHaveAttribute("max", "180");
  await angle.fill("120");
  await expect(field("θ")).toHaveValue("120");
  await expect(read("angle")).toHaveText("θ = 120°");
  await expect(read("coordinate")).toHaveText("坐标法 ≈ −6");
  await expect(read("geometry")).toHaveText("几何法 ≈ −6");
  await expect(read("scalar")).toContainText("−1.5");
  for (const [value, relation, distance] of [[180,"反向",7],[0,"同向",1],[90,"垂直",5]]) {
    await press(value + "°");
    await expect(angle).toHaveValue(String(value));
    await expect(read("relation")).toContainText(relation);
    await expect(read("distance")).toHaveText("|a − b| ≈ " + distance);
    await expect(read("bounds")).toContainText("[−12, 12]");
  }
  await set("rsθ", [99.999999,0.000001,89.999999]);
  await expect(read("relation")).toHaveText("锐角 · 正");
  await expect(read("check")).toContainText("一致");
  await expect(angle).toHaveValue("89.999999");
  await field("θ").fill("90.000001");
  await expect(read("relation")).toHaveText("钝角 · 负");
  await expect(read("shortAngle")).toHaveText("θ > 90°");
  await expect(page.locator(".dot-right")).toHaveCount(0);
  await press("按坐标");
  await expect(read("result")).toHaveText("= −8");
  await press("按模与夹角");
  await expect(field("θ")).toHaveValue("90.000001");
  await press("重置");
  await press("按模与夹角");
  await expect(field("θ")).toHaveValue("60");
  await expect(read("result")).toHaveText("≈ 6");
  await fit(page);
});

test("数量积 · 无效输入保留图形，坐标滑块、变号、撤销和重置同步", async ({ page }, info) => {
  await page.goto("./#dot-product");
  const { read, field, press } = dotActions(page, info);
  const slider = page.getByRole("slider", { name:"向量 a 横分量滑块" });
  await slider.fill("5");
  await expect(field("x")).toHaveValue("5");
  await press("向量 a 横分量变号");
  await expect(slider).toHaveValue("-5");
  await expect(read("result")).toHaveText("= 10");
  await field("x").fill("−12,345678");
  await expect(slider).toHaveValue("-12.345678");
  await expect(slider).toHaveAttribute("max", "13");
  await expect(read("coordinate")).toHaveText("坐标法 = 24.691356");
  const svg = page.locator(".vector-plot svg");
  const original = await svg.innerHTML();
  for (const invalid of ["", "101", "-", "0.0000001", "2e3", "<b>"]) {
    await field("u").fill(invalid);
    await expect(field("u")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator(".dot-coords .error")).toContainText("保留上次有效值");
    expect(await svg.innerHTML()).toBe(original);
  }
  await field("u").press("Escape");
  await expect(field("u")).toHaveValue("-2");
  await expect(page.locator(".dot-coords .error")).toBeEmpty();
  await press("按模与夹角");
  for (const [key, bad] of [["r","-1"],["s","101"],["θ","180.000001"],["θ","-0.1"]]) {
    await field(key).fill(bad);
    await expect(field(key)).toHaveAttribute("aria-invalid","true");
    await expect(read("geometry")).toHaveText("几何法 ≈ 6");
  }
  await expect(page.locator(".dot-polar .error")).toContainText("r、s、θ 输入无效");
  await press("重置");
  await expect(page.locator(".dot-panel [aria-invalid=true]")).toHaveCount(0);
  await expect(slider).toHaveValue("4");
  await expect(read("coordinate")).toHaveText("坐标法 = −8");
  await fit(page);
});

test("数量积 · 端点拖动、重叠点选取、原点吸附及模角转坐标", async ({ page }, info) => {
  await page.goto("./#dot-product");
  const { press, field, read, move } = dotActions(page, info);
  await move("a", -25, 14);
  await expect(field("x")).not.toHaveValue("4");
  await expect(field("y")).not.toHaveValue("0");
  await expect(field("u")).toHaveValue("-2");
  await expect(read("check")).toContainText("一致");
  await press("同向");
  await press("选择向量 b 的端点");
  await move("b", -20, 18);
  await expect(field("x")).toHaveValue("3");
  await expect(field("y")).toHaveValue("1");
  await expect(field("u")).not.toHaveValue("3");
  await expect(page.locator(".v-pick .v-b")).toHaveAttribute("aria-pressed", "true");
  await positionBoard(page);
  const a = await vectorPoint(page, "a"), o = await vectorPoint(page, "origin");
  await move("a", o.x - a.x, o.y - a.y);
  await expect(read("shortAngle")).toHaveText("夹角无定义");
  await expect(read("scalar")).toHaveText("标量投影无定义");
  await move("a", 20, -15);
  await expect(read("check")).toContainText("一致");
  await press("按模与夹角");
  await move("a", -21, 12);
  await expect(field("x")).toBeVisible();
  await expect(field("u")).toHaveValue("1.5");
  await expect(field("v")).toHaveValue("2.598076");
  await expect(read("check")).toContainText("一致");
  await press("按模与夹角");
  await expect(field("θ")).toHaveValue("60");
  await expect(read("result")).toHaveText("≈ 6");
});

test("数量积 · 第五章第三节、模型工厂、三道例题、方法库及自由实验室", async ({ page }, info) => {
  const title = "平面向量数量积、夹角与投影实验室";
  const { read, press } = dotActions(page, info);
  await page.goto("./#catalog");
  const chapter = page.locator("summary.chapter").filter({ hasText: "第五章" });
  await expect(chapter).toContainText("3 个实验");
  await action(chapter, info);
  const entry = page.locator('.links a[href="#dot-product"]');
  await expect(entry).toHaveText("第三节 · " + title);
  await action(entry, info);
  await expect(page.locator("h1")).toHaveText(title);
  await expect(page.locator(".lesson")).toHaveCount(3);
  const notes = page.locator(".set-guide details");
  await expect(notes).toHaveCount(6);
  for (const [i, phrase] of ["余弦定理","投影长度","71.565°","2.000001","开方得","结合律"].entries()) {
    await action(notes.nth(i).locator("summary"), info);
    await expect(notes.nth(i).locator("p").filter({ hasText:phrase }).first()).toBeVisible();
  }
  await page.goto("./#models");
  await expect(page.locator('.card[href="#dot-product"] small')).toHaveText("第五章 · 第三节");
  await page.goto("./#methods");
  const lessons = page.locator(".lesson").filter({ has: page.locator('a[href="#dot-product"]') });
  await expect(lessons).toHaveCount(3);
  for (const [i, phrase] of ["1/√10","m = 2","≤ 49"].entries()) {
    await action(lessons.nth(i).locator("summary"), info);
    await expect(lessons.nth(i).locator("li").filter({ hasText: phrase }).first()).toBeVisible();
  }
  await action(lessons.last().locator("a"), info);
  await expect(page.locator(".dot-board")).toBeVisible();
  await page.goto("./#lab");
  await press(title);
  await press("零向量");
  await expect(read("relation")).toContainText("含零向量");
  await press("平面向量基础与线性运算实验室");
  await expect(page.locator(".dot-board")).toHaveCount(0);
  await press(title);
  await expect(read("result")).toHaveText("= −8");
  await fit(page);
});

function complexActions(page, info) {
  const press = (name) =>
    action(page.getByRole("button", { name, exact: true }), info);
  const read = (key) => page.locator('[data-cx="' + key + '"]');
  const detail = (name, key = "a") =>
    page.locator(".cx-" + key + ' [data-part="' + name + '"]');
  const field = (symbol) => page.locator("#num-" + symbol);
  const set = async (symbols, values) => {
    for (const [i, key] of [...symbols].entries())
      await field(key).fill(String(values[i]));
  };
  const move = async (key, dx, dy) => {
    await positionBoard(page);
    await moveVertex(
      page,
      await vectorPoint(page, key),
      dx,
      dy,
      info.project.name === "android",
    );
  };
  return { press, read, detail, field, set, move };
}

test("复数 · 首页入口、两轴比例、四则运算和真实箭头坐标", async ({
  page,
}, info) => {
  await action(page.locator('.card[href="#complex"]'), info);
  const { press, read, detail } = complexActions(page, info);
  await expect(page.locator(".crumb")).toContainText("第五章 · 第四节");
  await expect(page.locator("footer span")).toHaveText(version);
  await expect(page.locator(".complex-plot svg")).toHaveAccessibleName(
    /等比例复平面/,
  );
  await expect(page.locator(".complex-plot .vector-labels")).toContainText(
    "实轴虚轴",
  );
  await checkPanelAccess(
    page,
    info,
    ".cx-ops button,.cx-coords input,.cx-coords button",
  );
  await expect(detail("algebra")).toHaveText("z₁ = 3 + i");
  await expect(detail("coords", "b")).toHaveText("(−1, 2)");
  await expect(detail("components", "b")).toHaveText("实部 −1，虚部 2");
  await expect(detail("modulus")).toContainText("√(10) ≈ 3.162");
  await expect(page.locator(".vector-parallelogram")).toHaveCount(1);
  await shot(page, info, "complex");
  for (const [button, answer, x, y] of [
    ["加法", "2 + 3i", 2, 3],
    ["减法", "4 − i", 4, -1],
    ["乘法", "−5 + 5i", -5, 5],
    ["除法", "−1/5 − 7i/5", -0.2, -1.4],
  ]) {
    await press(button);
    await expect(read("answer")).toHaveText(answer);
    const tip = await page.locator(".complex-plot svg").evaluate((svg) => {
      const p = svg.querySelector('[data-handle="a"] circle');
      const q = svg.querySelector('[data-handle="b"] circle');
      const { width, height } = svg.viewBox.baseVal;
      const sx = (p.cx.baseVal.value - width / 2) / 3;
      const sy = (height / 2 - q.cy.baseVal.value) / 2;
      const end = svg.querySelector('[data-vector="c"] .arrow-head').points[0];
      return {
        sx,
        sy,
        x: (end.x - width / 2) / sx,
        y: (height / 2 - end.y) / sy,
      };
    });
    expect(tip.sx).toBeCloseTo(tip.sy, 4);
    expect(tip.x).toBeCloseTo(x, 5);
    expect(tip.y).toBeCloseTo(y, 5);
    await expect(page.locator('[data-vector="difference"]')).toHaveCount(
      button === "减法" ? 1 : 0,
    );
    if (button === "乘法" || button === "除法") {
      await expect(page.locator(".complex-arc")).toHaveCount(1);
      await expect(read("geometry")).toContainText(
        button === "乘法" ? "逆时针" : "顺时针",
      );
    }
  }
  await fit(page);
});

test("复数 · 四象限、实轴、纯虚数、零与相等的两个条件", async ({
  page,
}, info) => {
  await page.goto("./#complex");
  const { press, read, detail, set } = complexActions(page, info);
  for (const [x, y, label] of [
    [1, 1, "第一象限 · 虚数（非纯虚）"],
    [-1, 1, "第二象限 · 虚数（非纯虚）"],
    [-1, -1, "第三象限 · 虚数（非纯虚）"],
    [1, -1, "第四象限 · 虚数（非纯虚）"],
    [0, -0.000001, "负虚轴 · 纯虚数（虚数）"],
    [-2, 0, "负实轴 · 实数"],
    [0, 0, "原点 · 零（实数）"],
  ]) {
    await set("ab", [x, y]);
    await expect(detail("kind")).toHaveText(label);
  }
  await expect(detail("algebra")).toHaveText("z₁ = 0");
  await expect(page.locator("[data-vector=a] .zero-vector")).toHaveCount(1);
  await press("相等");
  await expect(read("equality")).toHaveText(
    "实部相等，虚部相等，所以 z₁ = z₂。",
  );
  await expect(read("answer")).toHaveText("0");
  await set("d", [-2.000001]);
  await expect(read("equality")).toContainText("实部相等，虚部不等");
  await expect(read("answer")).toHaveText("0.000001i");
  await set("cd", [-3, -2]);
  await expect(read("equality")).toContainText("实部不等，虚部相等");
  await press("纯虚数");
  await expect(detail("kind")).toHaveText("正虚轴 · 纯虚数（虚数）");
  await expect(detail("kind", "b")).toHaveText("正实轴 · 实数");
  await expect(read("answer")).toHaveText("−3i");
  await fit(page);
});

test("复数 · 共轭对称在真实坐标上成立，交换原数并核对自乘积", async ({
  page,
}, info) => {
  await page.goto("./#complex");
  const { press, read, detail, set } = complexActions(page, info);
  await press("共轭");
  for (const [key, label, result] of [
    ["a", "z₁", "3 − i"],
    ["b", "z₂", "−1 − 2i"],
  ]) {
    await press("选择复数 " + label);
    await expect(read("answer")).toHaveText(result);
    await expect(page.locator(".complex-mirror")).toHaveCount(1);
    const [dx, dy] = await page
      .locator(".complex-plot svg")
      .evaluate((svg, k) => {
        const u = svg.querySelector('[data-handle="' + k + '"] circle');
        const h = svg.querySelector("[data-vector=c] .arrow-head").points[0];
        return [
          u.cx.baseVal.value - h.x,
          u.cy.baseVal.value + h.y - svg.viewBox.baseVal.height,
        ];
      }, key);
    expect(dx).toBeCloseTo(0, 4);
    expect(dy).toBeCloseTo(0, 4);
  }
  await set("ab", [3, -4]);
  await expect(detail("modulus")).toHaveText("|z₁| = √(25) = 5");
  await expect(detail("conjugate")).toContainText("3 + 4i");
  await expect(detail("identity")).toContainText("|z₁|² = 25");
  await press("共轭对");
  await expect(read("answer")).toHaveText("25");
  await set("b", [0]);
  await press("共轭");
  await expect(read("geometry")).toContainText("重合");
  await expect(page.locator(".complex-mirror")).toHaveCount(0);
});

test("复数 · 除法实数化、精确分数、零除数与恢复", async ({ page }, info) => {
  await page.goto("./#complex");
  const { press, read, set } = complexActions(page, info);
  await press("除法例题");
  const steps = page.locator(".cx-proof li");
  await expect(steps.nth(0)).toContainText("同乘 1 + i");
  await expect(steps.nth(1)).toContainText("分母 1² + (−1)² = 2");
  await expect(steps.nth(2)).toContainText("分子 (3 + 2i)(1 + i) = 1 + 5i");
  await expect(read("answer")).toHaveText("1/2 + 5i/2");
  await expect(read("point")).toContainText("(0.5, 2.5)");
  await press("零除数");
  await expect(read("result")).toHaveText("商无定义");
  await expect(read("summary")).toContainText("除数为零");
  await expect(
    page.locator("[data-vector=c],.complex-arc,.complex-result-point"),
  ).toHaveCount(0);
  await set("ab", [0, 0]);
  await expect(read("answer")).toHaveText("无定义");
  await expect(page.locator(".complex-panel")).not.toContainText(
    /NaN|Infinity|undefined/,
  );
  await set("c", [3]);
  await expect(read("answer")).toHaveText("0");
  await expect(page.locator("[data-vector=c] .zero-vector")).toHaveCount(1);
  await set("b", [-1]);
  await expect(read("answer")).toHaveText("−i/3");
  await press("重置");
  await expect(read("result")).toHaveText("z₁ + z₂ = 2 + 3i");
});

test("复数 · 极小除数、原数视野、十二位小数相消与长分数", async ({
  page,
}, info) => {
  await page.goto("./#complex");
  const { press, read, set, field } = complexActions(page, info);
  await press("除法");
  await set("abcd", [100, -100, 0.000001, 0]);
  await expect(read("answer")).toHaveText("100000000 − 100000000i");
  await expect(page.locator("[data-vector=c] .arrow-head")).toHaveCount(1);
  await press("只看原数");
  await expect(read("answer")).toHaveText("100000000 − 100000000i");
  await expect(page.locator("[data-vector=c]")).toHaveCount(0);
  await expect(page.locator(".component-lines")).toHaveCount(1);
  await positionBoard(page);
  const a = await vectorPoint(page, "a"),
    o = await vectorPoint(page, "origin");
  expect(Math.hypot(a.x - o.x, a.y - o.y)).toBeGreaterThan(30);
  await press("运算图");
  await expect(page.locator("[data-vector=c]")).toHaveCount(1);
  await set("abcd", [100, 99.999999, 99.999999, 99.999998]);
  await expect(read("answer")).toHaveText(
    "19999999600000002/19999999400000005 + i/19999999400000005",
  );
  await expect(read("summary")).toContainText("第一象限");
  await set("cd", [99.999998, 99.999999]);
  await press("乘法");
  await expect(read("answer")).toHaveText(/^−0\.000000000001 \+ /);
  await expect(read("summary")).toContainText("第二象限");
  await expect(field("d")).toHaveValue("99.999999");
  await fit(page);
});

test("复数 · 乘 i、幂次循环、指数边界、连播与切换清理", async ({
  page,
}, info) => {
  await page.goto("./#complex");
  const { press, read, field } = complexActions(page, info);
  await press("乘 i");
  await expect(read("answer")).toHaveText("−1 + 3i");
  await expect(read("geometry")).toContainText("逆时针转90°");
  await press("乘 iⁿ");
  await checkPanelAccess(
    page,
    info,
    ".cx-ops button,.cx-power input,.cx-stepper button",
  );
  const slider = page.getByRole("slider", { name: "虚数单位的指数滑块" });
  await expect(page.getByRole("slider")).toHaveCount(1);
  await slider.fill("0");
  await expect(page.locator(".cx-prev")).toBeDisabled();
  for (const [index, value] of [
    "3 + i",
    "−1 + 3i",
    "−3 − i",
    "1 − 3i",
    "3 + i",
  ].entries()) {
    if (index) await press("指数加一");
    await expect(read("answer")).toHaveText(value);
    await expect(page.locator(".cycle-active")).toHaveAttribute(
      "data-residue",
      String(index % 4),
    );
  }
  await press("指数减一");
  await expect(field("n")).toHaveValue("3");
  await press("2027");
  await expect(read("powerValue")).toHaveText("i²⁰²⁷ = −i");
  await expect(read("answer")).toHaveText("1 − 3i");
  await expect(read("geometry")).toContainText("270°");
  await expect(slider).toHaveValue("2027");
  await shot(page, info, "complex-power");
  for (const invalid of ["-1", "0.5", "1000000", "4e2"]) {
    await field("n").fill(invalid);
    await expect(field("n")).toHaveAttribute("aria-invalid", "true");
    await expect(read("answer")).toHaveText("1 − 3i");
  }
  await field("n").press("Escape");
  await expect(field("n")).toHaveValue("2027");
  await field("n").fill("999999");
  await expect(page.locator(".cx-next")).toBeDisabled();
  await expect(page.locator(".cx-play")).toBeDisabled();
  await field("n").fill("0");
  await press("连播");
  await expect(field("n")).not.toHaveValue("0");
  await press("暂停");
  await expect(page.locator(".cx-play")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await press("连播");
  await press("加法");
  await expect(page.locator(".cx-play")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await press("重置");
  await press("乘 iⁿ");
  await expect(field("n")).toHaveValue("1");
  await expect(read("answer")).toHaveText("−1 + 3i");
  await fit(page);
});
test("复数 · 精确输入、滑块和变号联动，无效输入保留上次有效值", async ({
  page,
}, info) => {
  await page.goto("./#complex");
  const { press, read, detail, field } = complexActions(page, info);
  const range = page.getByRole("slider", { name: "第一个复数的虚部滑块" });
  await expect(page.getByRole("slider")).toHaveCount(4);
  await range.fill("-2.5");
  await expect(field("b")).toHaveValue("-2.5");
  await expect(read("answer")).toHaveText("2 − 0.5i");
  await press("第一个复数的虚部变号");
  await expect(range).toHaveValue("2.5");
  await field("b").fill("−12,345678");
  await expect(range).toHaveAttribute("max", "13");
  await expect(range).toHaveValue("-12.345678");
  await expect(detail("algebra")).toHaveText("z₁ = 3 − 12.345678i");
  const svg = page.locator(".complex-plot svg");
  const previous = await svg.innerHTML();
  for (const v of ["-", "101", "1.0000001", "<img>", "1e-4", ""]) {
    await field("a").fill(v);
    await expect(field("a")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator(".cx-coords .error")).toContainText(
      "图像保留上次有效值",
    );
    expect(await svg.innerHTML()).toBe(previous);
  }
  await field("a").press("Escape");
  await expect(page.locator(".cx-coords .error")).toBeEmpty();
  await expect(field("a")).toHaveValue("3");
  await press("重置");
  await expect(range).toHaveValue("1");
  await expect(range).toHaveAttribute("max", "10");
  await fit(page);
});

test("复数 · 两点触摸拖动、重合点选择及拖过零除数", async ({ page }, info) => {
  await page.goto("./#complex");
  const { press, read, field, move } = complexActions(page, info);
  await move("a", -22, 16);
  await expect(field("a")).not.toHaveValue("3");
  await expect(field("b")).not.toHaveValue("1");
  await expect(field("c")).toHaveValue("-1");
  await expect(read("answer")).not.toHaveText("2 + 3i");
  await press("相等");
  await press("选择复数 z₂");
  await move("b", -24, -17);
  await expect(field("a")).toHaveValue("3");
  await expect(field("b")).toHaveValue("-2");
  await expect(field("c")).not.toHaveValue("3");
  await expect(read("equality")).toContainText("≠");
  await press("除法");
  await positionBoard(page);
  const b = await vectorPoint(page, "b"),
    o = await vectorPoint(page, "origin");
  await move("b", o.x - b.x, o.y - b.y);
  await expect(read("answer")).toHaveText("无定义");
  await expect(field("c")).toHaveValue("0");
  await expect(field("d")).toHaveValue("0");
  await move("b", -20, -20);
  await expect(read("answer")).not.toHaveText("无定义");
  await expect(page.locator("[data-vector=c]")).toHaveCount(1);
  await press("乘 iⁿ");
  const result = await read("result").textContent();
  await move("a", -19, -16);
  await expect(read("result")).not.toHaveText(result);
  await expect(page.locator(".v-pick .v-a")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("复数 · 深浅主题与横竖屏来回切换保留输入和运算", async ({
  page,
}, info) => {
  await page.goto("./#complex");
  const { press, read, set, field } = complexActions(page, info);
  await press("除法");
  await set("abcd", [-99.123456, -99.999999, -99.987654, -98.765433]);
  const expected = await read("answer").textContent();
  const { width, height } = page.viewportSize();
  const sizes =
    width < height
      ? [
          [height, width, "dark"],
          [320, 640, "light"],
          [width, height, "dark"],
        ]
      : [
          [width, height, "dark"],
          [1024, 768, "light"],
        ];
  for (const [w, h, theme] of sizes) {
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ colorScheme: theme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await positionBoard(page);
    await expect(field("c")).toHaveValue("-99.987654");
    await expect(read("answer")).toHaveText(expected);
    const dims = await page.locator(".complex-plot").evaluate((el) => {
      const box = el.querySelector("svg").viewBox.baseVal;
      return [box.width, box.height, el.clientWidth, el.clientHeight];
    });
    expect(Math.abs(dims[0] - dims[2])).toBeLessThanOrEqual(2);
    expect(Math.abs(dims[1] - dims[3])).toBeLessThanOrEqual(1);
    await expect(page.locator(".cx-ops button[aria-pressed=true]")).toHaveText(
      "除法",
    );
    await fit(page);
  }
});

test("复数 · 第五章第四节、模型工厂、例题与方法库、自由实验室", async ({
  page,
}, info) => {
  const title = "复数与复平面实验室";
  const { press, read } = complexActions(page, info);
  await page.goto("./#catalog");
  const chapter = page.locator("summary.chapter").filter({ hasText: "第五章" });
  await expect(chapter).toContainText("3 个实验");
  await action(chapter, info);
  const link = page.locator('.links a[href="#complex"]');
  await expect(link).toHaveText("第四节 · " + title);
  await action(link, info);
  await expect(page.locator("h1")).toHaveText(title);
  await expect(page.locator(".lesson")).toHaveCount(4);
  const notes = page.locator(".set-guide details");
  await expect(notes).toHaveCount(8);
  for (const [i, phrase] of [
    "零不属于纯虚数",
    "bc − ad",
    "逆时针转 90°",
    "n ≠ −1",
    "1/2 + 5i/2",
    "√17",
    "506 + 3",
    "0 ÷ 0",
  ].entries()) {
    await action(notes.nth(i).locator("summary"), info);
    await expect(
      notes.nth(i).locator("p").filter({ hasText: phrase }).first(),
    ).toBeVisible();
  }
  await page.goto("./#models");
  await expect(page.locator('.card[href="#complex"] small')).toHaveText(
    "第五章 · 第四节",
  );
  await page.goto("./#methods");
  const methods = page
    .locator(".lesson")
    .filter({ has: page.locator('a[href="#complex"]') });
  await expect(methods).toHaveCount(4);
  for (const [i, phrase] of ["m = 5", "1 + 5i", "√17", "1 − 3i"].entries()) {
    await action(methods.nth(i).locator("summary"), info);
    await expect(
      methods.nth(i).locator("li").filter({ hasText: phrase }).first(),
    ).toBeVisible();
  }
  await action(methods.last().locator("a"), info);
  await expect(page.locator(".complex-board")).toBeVisible();
  await page.goto("./#lab");
  await press(title);
  await press("乘 iⁿ");
  await press("连播");
  await press("平面向量数量积、夹角与投影实验室");
  await expect(page.locator(".complex-board")).toHaveCount(0);
  await press(title);
  await expect(read("answer")).toHaveText("2 + 3i");
  await expect(page.locator(".cx-play")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await fit(page);
});

const derivativeTitle = "导数与动态切线实验室";
function derivativeActions(page, info) {
  const read = (key) => page.locator('[data-dt="' + key + '"]');
  const press = (name) =>
    action(page.getByRole("button", { name, exact: true }), info);
  const preset = (index) =>
    action(page.locator(".dt-presets button").nth(index), info);
  const x = page.getByLabel("横坐标 x₀", { exact: true }),
    h = page.getByLabel("增量 h", { exact: true });
  const set = async (u, d) => {
    await x.fill(String(u));
    await h.fill(String(d));
  };
  return { read, press, preset, x, h, set };
}

test("导数 · 两点、增量、割线与切线联动，直线重合和三次函数水平切线", async ({
  page,
}, info) => {
  await action(page.locator('.card[href="#derivative"]'), info);
  await expect(page.locator("footer span")).toHaveText(version);
  await expect(page.locator("h1")).toHaveText(derivativeTitle);
  await expect(page.locator(".crumb")).toContainText("第三章 · 第一节");
  await checkPanelAccess(page, info);
  const { read, preset, x } = derivativeActions(page, info);
  await expect(page.locator(".dt-presets button")).toHaveCount(8);
  await expect(page.locator(".dt-plot svg")).toHaveAccessibleName(
    /曲线.*割线.*切线/,
  );
  await expect(page.locator(".dt-data .readout")).toHaveText([
    "= 1",
    "= 1",
    "= 2",
    "= 4",
    "= 1",
    "= 3",
  ]);
  await expect(read("quotient")).toHaveText("[f(2) − f(1)] / 1");
  await expect(read("briefSecant")).toHaveText("= 3");
  await expect(read("briefDerivative")).toHaveText("= 2");
  await expect(read("equation")).toHaveText("y = 2x − 1");
  await expect(page.locator(".dt-change text")).toHaveText(["h", "Δy"]);
  await expect(page.locator(".dt-table tr").last().locator("td")).toHaveText([
    "= 1.999999",
    "= 2.000001",
  ]);
  await shot(page, info, "derivative");
  await preset(0);
  await expect(read("secant")).toHaveText("= 2");
  await expect(read("equation")).toHaveText("y = 2x + 1");
  const lines = await page
    .locator(".dt-tangent line,.dt-secant line")
    .evaluateAll((nodes) =>
      nodes.map((n) => ["x1", "y1", "x2", "y2"].map((k) => n.getAttribute(k))),
    );
  expect(lines).toHaveLength(2);
  expect(lines[0]).toEqual(lines[1]);
  await preset(2);
  await expect(read("equation")).toHaveText("y = 3x + 2");
  await x.fill("0");
  await expect(read("equation")).toHaveText("y = 0");
  const line = page.locator(".dt-tangent line");
  expect(await line.getAttribute("y1")).toBe(await line.getAttribute("y2"));
  await fit(page);
});

test("导数 · 精确小数、滑块、变号、无效输入、零增量和重置", async ({
  page,
}, info) => {
  await page.goto("./#derivative");
  const { x, h, set, read, press } = derivativeActions(page, info);
  const a = page.getByRole("slider", { name: "横坐标 x₀滑块" }),
    b = page.getByRole("slider", { name: "增量 h滑块" });
  await positionBoard(page);
  await set("0.100001", "−0.000001");
  await expect(a).toHaveValue("0.100001");
  await expect(b).toHaveValue("-0.000001");
  await expect(read("q")).toHaveText("= 0.1");
  await expect(read("delta")).toHaveText("= −0.000000200001");
  await expect(read("secant")).toHaveText("= 0.200001");
  await expect(read("at")).toHaveText("f′(0.100001) = 0.200002");
  await press("增量 h变号");
  await expect(h).toHaveValue("0.000001");
  await press("横坐标 x₀变号");
  await expect(x).toHaveValue("-0.100001");
  await a.fill("1.5");
  await b.fill("-0.5");
  await expect(x).toHaveValue("1.5");
  await expect(h).toHaveValue("-0.5");
  await expect(read("equation")).toHaveText("y = 3x − 2.25");
  for (const [field, bad] of [
    [x, "4.000001"],
    [h, "-8.1"],
    [h, "0.0000001"],
    [x, "-"],
  ]) {
    await field.fill(bad);
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("alert")).toContainText("图像保留上次有效值");
    await expect(read("secant")).toHaveText("= 2.5");
    await expect(page.locator("[data-side]:disabled")).toHaveCount(2);
    await field.press("Escape");
    await expect(page.getByRole("alert")).toBeEmpty();
  }
  await press("令 h = 0");
  await expect(h).toHaveValue("0");
  await expect(read("delta")).toHaveText("= 0");
  await expect(read("secant")).toHaveText("无定义");
  await expect(read("notice")).toContainText("分母为零");
  await expect(page.locator(".dt-secant,.dt-change")).toHaveCount(0);
  await expect(page.locator(".dt-tangent line")).toHaveCount(1);
  await expect(read("briefDerivative")).toHaveText("= 3");
  await press("重置");
  await expect(x).toHaveValue("1");
  await expect(h).toHaveValue("1");
  await expect(read("briefSecant")).toHaveText("= 3");
});

test("导数 · 反比例跨支与断点、对数边界及极小步长保护", async ({
  page,
}, info) => {
  await page.goto("./#derivative");
  await positionBoard(page);
  const { preset, set, read, h } = derivativeActions(page, info);
  const left = page.locator('[data-side="-1"]');
  await preset(3);
  await set(-1, 2);
  await expect(page.locator(".dt-curve")).toHaveCount(2);
  await expect(read("notice")).toContainText("断点两侧");
  await expect(read("secant")).toHaveText("= 1");
  await expect(read("briefDerivative")).toHaveText("= −1");
  await h.fill("1");
  await expect(page.locator('[data-probe="Q"]')).toHaveAttribute(
    "data-defined",
    "false",
  );
  await expect(read("qY")).toHaveText("无定义");
  await expect(read("secant")).toHaveText("无定义");
  await expect(read("equation")).toHaveText("y = −x − 2");
  await set(0, 1);
  await expect(read("pY")).toHaveText("无定义");
  await expect(read("qY")).toHaveText("= 1");
  await expect(page.locator(".dt-tangent,.dt-secant")).toHaveCount(0);
  await expect(page.locator("[data-side]:disabled")).toHaveCount(2);
  await set("0.000001", "0.000001");
  await expect(read("notice")).toContainText("横坐标离 0 远些");
  await expect(read("at")).toHaveText("f′(0.000001) = −1000000000000");
  await expect(read("secant")).toHaveText("= −500000000000");
  await expect(left).toBeDisabled();
  await expect(page.locator(".dt-table tbody tr td:first-of-type")).toHaveText([
    "—",
    "—",
    "—",
  ]);
  await preset(5);
  await expect(page.locator(".dt-curve")).toHaveCount(1);
  await expect(read("equation")).toHaveText("y = x − 1");
  await set(-1, -1);
  await expect(read("notice")).toContainText("x > 0");
  await expect(page.locator('[data-defined="false"]')).toHaveCount(2);
  await set("0.000001", 1);
  await expect(read("notice")).toContainText("横坐标离 0 远些");
  await set("0.000002", 0);
  await expect(left).toBeEnabled();
  await action(left, info);
  await expect(h).toHaveValue("-0.000001");
  await expect(read("notice")).toContainText("已到最小步长");
  await expect(read("at")).toHaveText("f′(0.000002) = 500000");
  await expect(read("qY")).toHaveText(/^≈ −13\.81551/);
  await fit(page);
});

test("导数 · 解析切线保留指数、对数和正弦表达式，近似读数单独标注", async ({
  page,
}, info) => {
  await page.goto("./#derivative");
  await positionBoard(page);
  const { preset, set, read } = derivativeActions(page, info);
  for (const [i, x, equation, k] of [
    [4, -2, "y = e⁻²(x + 2) + e⁻²", Math.exp(-2)],
    [5, 0.3, "y = (x − 0.3)/0.3 + ln(0.3)", 10 / 3],
    [6, -1, "y = cos(−1)(x + 1) + sin(−1)", Math.cos(-1)],
  ]) {
    await preset(i);
    await set(x, 0.000001);
    await expect(read("equation")).toHaveText(equation);
    await expect(read("line")).toHaveText(equation);
    await expect(read("secant")).toHaveText(/^≈ /);
    const d = Number((await read("secant").textContent()).slice(2));
    expect(Math.abs(d - k)).toBeLessThan(0.000006);
    if (i === 5) await expect(read("at")).toHaveText("f′(0.3) = 10/3");
    else await expect(read("at")).toContainText("≈");
  }
  await expect(read("notice")).toContainText("弧度");
  await expect(read("rule")).toHaveText("f′(x) = cos x");
});

test("导数 · 绝对值原点左右差商相反，零增量不生成伪切线", async ({
  page,
}, info) => {
  await page.goto("./#derivative");
  await positionBoard(page);
  const { preset, read, press, set } = derivativeActions(page, info);
  await preset(7);
  await expect(read("briefDerivative")).toHaveText("不可导");
  await expect(read("equation")).toContainText("没有唯一切线");
  await expect(read("limit")).toContainText("左右极限不相等");
  await expect(page.locator(".dt-table td")).toHaveText([
    "= −1",
    "= 1",
    "= −1",
    "= 1",
    "= −1",
    "= 1",
  ]);
  for (const [button, value] of [
    ["左侧趋近", "= −1"],
    ["右侧趋近", "= 1"],
  ]) {
    await press(button);
    await expect(read("secant")).toHaveText(value);
    await expect(page.locator(".dt-tangent")).toHaveCount(0);
    await expect(read("notice")).toContainText("原点不可导");
  }
  await press("令 h = 0");
  await expect(page.locator(".dt-tangent,.dt-secant")).toHaveCount(0);
  await expect(read("secant")).toHaveText("无定义");
  await expect(read("briefDerivative")).toHaveText("不可导");
  await set(-0.000001, 0.000002);
  await expect(read("secant")).toHaveText("= 0");
  await expect(read("equation")).toHaveText("y = −x");
  await expect(read("reason")).toContainText("跨过折点");
});

test("导数 · 趋近可暂停、续播和中断，两侧差商趋近相同的解析斜率", async ({
  page,
}, info) => {
  await page.goto("./#derivative");
  const { h, read } = derivativeActions(page, info);
  await positionBoard(page);
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
  const left = page.locator('[data-side="-1"]'),
    right = page.locator('[data-side="1"]');
  const tap = (button) => button.evaluate((el) => el.click());
  const tick = () => page.clock.runFor(550);
  await tap(left);
  await expect(h).toHaveValue("-1");
  await tick();
  await expect(h).toHaveValue("-0.5");
  await tap(left);
  await expect(left).toHaveText("继续左侧");
  await page.clock.runFor(1100);
  await expect(h).toHaveValue("-0.5");
  await tap(left);
  await expect(h).toHaveValue("-0.2");
  await tick();
  await expect(h).toHaveValue("-0.1");
  await tap(right);
  await expect(h).toHaveValue("1");
  await expect(left).toHaveText("左侧趋近");
  for (const [button, sign] of [
    [right, 1],
    [left, -1],
  ]) {
    if (sign < 0) await tap(left);
    const start = await page
      .locator('[data-probe="P"] .dt-hit')
      .getAttribute("cx");
    for (const step of [
      0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.001, 0.0001, 0.00001, 0.000001,
    ]) {
      await tick();
      await expect(h).toHaveValue(String(step * sign));
      await expect(read("briefDerivative")).toHaveText("= 2");
      await expect(page.locator('[data-probe="P"] .dt-hit')).toHaveAttribute(
        "cx",
        start,
      );
      await expect(page.locator(".dt-secant line")).toHaveCount(1);
    }
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(read("notice")).toContainText("已到最小步长");
    await expect(read("secant")).toHaveText(
      sign === 1 ? "= 2.000001" : "= 1.999999",
    );
  }
  await tap(right);
  await h.evaluate((el) => {
    el.value = "0.123456";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.clock.runFor(1100);
  await expect(h).toHaveValue("0.123456");
  await expect(right).toHaveAttribute("aria-pressed", "false");
  await tap(left);
  await tap(page.locator(".dt-board .reset"));
  await tick();
  await expect(h).toHaveValue("1");
  await expect(left).toHaveText("左侧趋近");
});

test("导数 · 连续拖动 P 固定 Q、拖动 Q 固定 P，重合与断点可拉开", async ({
  page,
}, info) => {
  await page.goto("./#derivative");
  const { x, h, press, read, preset } = derivativeActions(page, info);
  const touch = info.project.name === "android";
  await positionBoard(page);
  const p = await derivativePoint(page, "P"),
    q = await derivativePoint(page, "Q");
  const startY = await page.evaluate(() => scrollY);
  const unit = q.x - p.x;
  expect(unit).toBeGreaterThan(40);
  await moveVertex(page, p, -unit / 2, 12, touch);
  expect(Number(await x.inputValue())).toBeCloseTo(0.5, 1);
  await expect(read("q")).toHaveText("= 2");
  await expect(read("qY")).toHaveText("= 4");
  const fixed = await x.inputValue();
  await moveVertex(page, await derivativePoint(page, "Q"), -unit, 20, touch);
  await expect(x).toHaveValue(fixed);
  expect(Number(await h.inputValue())).toBeCloseTo(0.5, 1);
  await press("令 h = 0");
  const together = await derivativePoint(page, "P");
  expect(await derivativePoint(page, "Q")).toEqual(together);
  await moveVertex(page, together, -unit * 1.2, 5, touch);
  await expect(x).toHaveValue(fixed);
  expect(Number(await h.inputValue())).toBeLessThan(-1);
  await expect(page.locator(".dt-secant line")).toHaveCount(1);
  await preset(3);
  const pole = await derivativePoint(page, "P");
  const board = await page.locator(".dt-plot svg").boundingBox();
  const dx = board.x + board.width / 2 - pole.x;
  await moveVertex(page, pole, dx, 0, touch);
  await expect(x).toHaveValue("0");
  await expect(read("pY")).toHaveText("无定义");
  await moveVertex(page, await derivativePoint(page, "P"), dx, 0, touch);
  expect(Number(await x.inputValue())).toBeCloseTo(-1, 1);
  await expect(read("notice")).toContainText("断点两侧");
  await expect(page.locator(".dt-tangent line")).toHaveCount(1);
  expect(Math.abs((await page.evaluate(() => scrollY)) - startY)).toBeLessThan(
    0.5,
  );
});

test("导数 · 目录、模型、三道例题和方法库互通，自由实验室切换后复位", async ({
  page,
}, info) => {
  const { press, read } = derivativeActions(page, info);
  await page.goto("./#catalog");
  await action(page.locator(".chapter").nth(2), info);
  const link = page.locator('.links a[href="#derivative"]');
  await expect(link).toContainText("第一节 · " + derivativeTitle);
  await action(link, info);
  await expect(page.locator("h1")).toHaveText(derivativeTitle);
  await expect(page.locator(".lesson")).toHaveCount(3);
  const guide = page.locator(".dt-part .set-guide details");
  await expect(guide).toHaveCount(8);
  for (const [i, phrase] of [
    "瞬时速度",
    "1/(2√x)",
    "u′v − uv′",
    "水平直线",
    "2 × 2 = 4",
    "y = 3x + 2",
    "y = 2",
    "原点不可导",
  ].entries()) {
    await action(guide.nth(i).locator("summary"), info);
    await expect(
      guide.nth(i).locator("p").filter({ hasText: phrase }).first(),
    ).toBeVisible();
  }
  await fit(page);
  await page.goto("./#models");
  await expect(page.locator('.card[href="#derivative"] small')).toHaveText(
    "第三章 · 第一节",
  );
  await page.goto("./#methods");
  const lessons = page
    .locator(".lesson")
    .filter({ has: page.locator('a[href="#derivative"]') });
  await expect(lessons).toHaveCount(3);
  for (const row of await lessons.all()) {
    await action(row.locator("summary"), info);
    await expect(row.locator("li")).toHaveCount(3);
  }
  await action(lessons.last().locator("a"), info);
  await expect(page.locator(".dt-board")).toBeVisible();
  await page.goto("./#lab");
  await press(derivativeTitle);
  await positionBoard(page);
  await press("左侧趋近");
  await expect(page.locator('[data-side="-1"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await press("集合与动态数轴");
  await expect(page.locator(".dt-board")).toHaveCount(0);
  await press(derivativeTitle);
  await expect(read("briefSecant")).toHaveText("= 3");
  await expect(page.locator(".dt-approach [aria-pressed=true]")).toHaveCount(0);
  await fit(page);
});

test("导数 · 各预设的刻度、点名和增量不重叠，图板边缘不截字", async ({
  page,
}) => {
  const { width, height } = page.viewportSize();
  const sizes =
    width < height
      ? [
          [width, height],
          [height, width],
          [320, 640],
        ]
      : [[width, height]];
  await page.goto("./#derivative");
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ colorScheme: h < 700 ? "dark" : "light" });
    const issues = await page.locator(".experiment").evaluate(async (root) => {
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const problems = [];
      const fields = root.querySelectorAll("input[type=text]");
      function collides(a, b) {
        return (
          Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0.5 &&
          Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0.5
        );
      }
      for (const button of root.querySelectorAll(".dt-presets button")) {
        button.click();
        for (const pair of [
          null,
          [-1, 2],
          [1, 0],
          [4, 8],
          [-4, -8],
          [0.000001, 1],
          [3.999999, -3.999998],
        ]) {
          pair?.forEach((value, i) => {
            fields[i].value = String(value);
            fields[i].dispatchEvent(new Event("input", { bubbles: true }));
          });
          const svg = root.querySelector(".dt-plot svg");
          const key = button.textContent + " " + (pair || "默认");
          const frame = svg.viewBox.baseVal;
          const nodes = [...svg.querySelectorAll("text")];
          const names = nodes.map((n) => n.textContent);
          const boxes = nodes.map((n) => n.getBBox());
          const points = [...svg.querySelectorAll(".dt-hit")].map((n) => ({
            x: n.cx.baseVal.value - 6,
            y: n.cy.baseVal.value - 6,
            width: 12,
            height: 12,
          }));
          const need = ["P", "Q", "x", "y"];
          const dx = Math.abs(points[0].x - points[1].x),
            dy = Math.abs(points[0].y - points[1].y);
          if (svg.querySelector(".dt-secant") && dx > 8 && dy > 8) {
            if (dx > 42) need.push("h");
            if (dy > 42) need.push("Δy");
          }
          for (const name of need)
            if (!names.includes(name)) problems.push([key, "缺少", name]);
          if (!names.some((n) => /^-?[1-9]/.test(n)))
            problems.push([key, "无刻度"]);
          for (const [i, r] of boxes.entries()) {
            if (
              r.x < 0 ||
              r.y < 0 ||
              r.x + r.width > frame.width ||
              r.y + r.height > frame.height
            )
              problems.push([key, "越界", names[i]]);
            if (points.some((p) => collides(r, p)))
              problems.push([key, "盖住点", names[i]]);
            for (let j = 0; j < i; j++)
              if (collides(r, boxes[j]))
                problems.push([key, names[i], names[j]]);
          }
        }
      }
      return problems;
    });
    expect(issues, w + "×" + h).toEqual([]);
  }
});

const extremaTitle = "导数与函数的单调性、极值及最值实验室";
async function openExtrema(page, info) {
  await page.goto("./#extrema");
  await positionBoard(page);
  const read = (key) => page.locator('[data-ex="' + key + '"]');
  const field = (key) => page.locator("#num-" + key);
  const press = (name) =>
    action(page.getByRole("button", { name, exact: true }), info);
  const set = async (key, n) => field(key).fill(String(n));
  const interval = async (u, v) => {
    await set("u", u);
    await set("v", v);
  };
  const locate = () => press("定位下一个分界点");
  const active = page.locator(".ex-signs .ex-active td");
  const candidates = page.locator(".ex-comparisons tbody tr:visible");
  return { read, field, press, set, interval, locate, active, candidates };
}

test("导数应用 · 知识目录、模型工厂、方法库与自由实验室使用同一份例题和预设", async ({
  page,
}, info) => {
  await page.goto("./#catalog");
  const chapter = page
    .locator("details")
    .filter({ has: page.locator('a[href="#extrema"]') });
  await expect(chapter.locator("summary")).toContainText("3 个实验");
  await action(chapter.locator("summary"), info);
  await action(chapter.locator('a[href="#extrema"]'), info);
  await expect(page.locator("h1")).toHaveText(extremaTitle);
  await expect(page.locator(".crumb")).toContainText("第三章 · 第二节");
  await expect(page.locator(".lesson")).toHaveCount(3);
  await expect(page.locator(".ex-part .set-guide summary")).toHaveCount(4);
  await expect(page.locator("footer span")).toHaveText(version);
  await page.goto("./#models");
  const card = page.locator('.card[href="#extrema"]');
  await expect(card.locator(".ex-layer")).toHaveCount(2);
  await action(card, info);
  await expect(page.locator(".ex-presets button")).toHaveCount(8);
  await checkPanelAccess(
    page,
    info,
    ".ex-presets button,.ex-panel > .coeffs input,.ex-panel > .coeffs button,.ex-views button",
  );
  await page.goto("./#methods");
  const demos = page
    .locator(".lesson")
    .filter({ has: page.locator('a[href^="#extrema?example="]') });
  await expect(demos).toHaveCount(3);
  await action(demos.nth(1).locator("summary"), info);
  await expect(demos.nth(1).locator("li")).toHaveCount(6);
  await expect(demos.nth(1).locator("li").last()).toContainText("易错点");
  await action(demos.nth(1).locator("a"), info);
  await expect(page.locator("h1")).toHaveText(extremaTitle);
  await expect(page.locator("#num-a")).toHaveValue("2");
  await expect(page.locator('[data-ex="formula"]')).toHaveText(
    "f(x) = x⁴ − 4x²",
  );
  await expect(page.locator(".lesson[open] summary")).toHaveText(
    "比较五个候选点，写全最值取点",
  );
  await page.reload();
  await expect(page.locator('[data-ex="max"]')).toHaveText("= 0，x = −2、0、2");
  await page.goto("./#lab");
  const lab = page.getByRole("button", { name: extremaTitle });
  await action(lab, info);
  await action(page.locator("[data-demo='2']"), info);
  await expect(page.locator(".ex-solution li")).toHaveCount(6);
  await expect(page.locator(".ex-solution li").last()).toContainText("易错点");
  await expect(page.locator("#num-a")).toHaveValue("0.5");
  await action(page.getByRole("button", { name: derivativeTitle }), info);
  await expect(page.locator(".dt-plot svg")).toBeVisible();
  await action(lab, info);
  await expect(page.locator("#num-a")).toHaveValue("1");
  await expect(page.locator(".ex-solution")).toBeHidden();
  await fit(page);
});

test("导数应用 · 两图共用横坐标，拖动任一观察点或切换图层时公式和符号行联动", async ({
  page,
}, info) => {
  const { read, press, field, active } = await openExtrema(page, info);
  const probe = page.locator(".ex-plot .ex-probe");
  await expect(page.locator(".ex-plot svg")).toHaveAccessibleName(
    /上图原函数，下图导函数，共用横坐标/,
  );
  await expect(probe).toHaveCount(2);
  await expect(read("y")).toHaveText("= −1.375");
  await expect(read("slope")).toHaveText("= −2.25");
  await expect(read("signCheck")).toBeHidden();
  await expect(read("rangeCheck")).toBeHidden();
  await expect(active).toHaveText(["(−1, 1)", "−", "↘ 递减"]);
  for (const i of [0, 1]) {
    const from = await probe.nth(i).boundingBox();
    const to = await page
      .locator(
        '.ex-layer[data-layer="' +
          i +
          '"] .ex-critical[data-role="' +
          (i ? "peak" : "valley") +
          '"] circle',
      )
      .boundingBox();
    const point = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
    await moveVertex(
      page,
      point,
      to.x + to.width / 2 - point.x,
      0,
      info.project.name === "android",
    );
    await expect(field("x")).toHaveValue(i ? "-1" : "1");
    await expect(read("y")).toHaveText(i ? "= 2" : "= −2");
    await expect(read("slope")).toHaveText("= 0");
    await expect(active.last()).toHaveText(i ? "极大值 = 2" : "极小值 = −2");
    const xs = await probe.evaluateAll((nodes) =>
      nodes.map((n) => n.getBoundingClientRect().x),
    );
    expect(Math.abs(xs[0] - xs[1])).toBeLessThan(0.1);
  }
  await press("原函数");
  await expect(probe).toHaveCount(1);
  await expect(probe).toHaveAttribute("data-row", "0");
  await press("导函数");
  await expect(probe).toHaveAttribute("data-row", "1");
  await press("双图联动");
  await expect(probe).toHaveCount(2);
  await expect(read("x")).toHaveText("−1");
  await shot(page, info, "extrema");
});

test("导数应用 · 三次二重根不变号、四次三重根变号，五个候选点和并列最值完整列出", async ({
  page,
}, info) => {
  const { read, field, press, set, active, candidates } = await openExtrema(
    page,
    info,
  );
  await action(page.locator('[data-demo="0"]'), info);
  await expect(page.locator(".lesson").first()).toHaveAttribute("open", "");
  await expect(read("max")).toHaveText("= 2，x = −1、2");
  await expect(read("min")).toHaveText("= −2，x = −2、1");
  await set("x", 0);
  await page.getByRole("slider", { name: "参数 a滑块" }).fill("0");
  await expect(read("roots")).toHaveText("0（二重）");
  await expect(active).toHaveText(["0", "0", "非极值驻点"]);
  await expect(read("increasing")).toHaveText("ℝ");
  await expect(read("decreasing")).toHaveText("无");
  await set("a", -1);
  await expect(read("roots")).toHaveText("无");
  await expect(page.locator(".ex-locate")).toBeDisabled();
  await action(page.locator('[data-demo="1"]'), info);
  await expect(field("a")).toHaveValue("2");
  await expect(candidates.locator("td:nth-child(2)")).toHaveText([
    "−2",
    "−√2",
    "0",
    "√2",
    "2",
  ]);
  await expect(candidates.locator("td:last-child")).toHaveText([
    "最大",
    "最小",
    "最大",
    "最小",
    "最大",
  ]);
  await expect(read("max")).toHaveText("= 0，x = −2、0、2");
  await expect(read("min")).toHaveText("= −4，x = −√2、√2");
  await press("定位下一个分界点");
  await expect(field("x")).toHaveValue("√2");
  await expect(read("slope")).toHaveText("= 0");
  await press("观察点 x变号");
  await expect(read("x")).toHaveText("−√2");
  await set("a", 0);
  await expect(field("x")).toHaveValue("-1.414214");
  await set("x", 0);
  await expect(read("roots")).toHaveText("0（三重）");
  await expect(active).toHaveText(["0", "0", "极小值 = 0"]);
});

test("导数应用 · 精确分数与六位小数区分，二次降次、窗外零点、编辑错误和重置", async ({
  page,
}, info) => {
  const { read, field, press, locate, set } = await openExtrema(page, info);
  await set("x", 2);
  await press("二次");
  await expect(page.locator(".ex-signs .ex-active")).toHaveCount(1);
  await set("a", 3);
  await set("x", 0.333333);
  await expect(read("slope")).not.toHaveText("= 0");
  await expect(read("notice")).toContainText("递减");
  await action(page.locator(".ex-probe").first(), info);
  await expect(field("x")).toHaveValue("0.333333");
  await expect(read("slope")).not.toHaveText("= 0");
  await locate();
  await expect(field("x")).toHaveValue("1/3");
  await expect(read("slope")).toHaveText("= 0");
  await expect(read("min")).toHaveText("= −1/3，x = 1/3");
  await set("a", 0.000001);
  await expect(read("roots")).toHaveText("1000000");
  await expect(read("proof")).toContainText("窗外");
  await set("a", 0);
  await expect(read("formula")).toHaveText("f(x) = −2x");
  await expect(read("signCheck")).toBeVisible();
  await expect(read("signCheck")).toContainText("二次项消失");
  await expect(read("decreasing")).toHaveText("ℝ");
  await set("a", "4.000001");
  await set("x", "0.0000001");
  await expect(page.getByRole("alert")).toContainText("a、x 输入无效");
  await expect(read("slope")).toHaveText("= −2");
  await field("x").press("Escape");
  await expect(field("x")).toHaveValue("0.333333");
  await press("导函数");
  await press("重置");
  await expect(page.getByRole("alert")).toBeEmpty();
  await expect(field("a")).toHaveValue("1");
  await expect(field("x")).toHaveValue("0.5");
  await expect(page.locator(".ex-layer")).toHaveCount(2);
  await expect(read("formula")).toHaveText("f(x) = x³ − 3x");
});

test("导数应用 · 绝对值折点不可导但为极值，常函数与单点区间有不同的取值集合", async ({
  page,
}, info) => {
  const { read, press, active, set, interval, candidates } = await openExtrema(
    page,
    info,
  );
  await press("绝对值");
  await expect(active).toHaveText(["0", "不可导", "极小值 = 1"]);
  await expect(read("slope")).toHaveText("不可导");
  await expect(page.locator(".ex-open")).toHaveCount(2);
  await expect(page.locator(".ex-probe")).toHaveCount(1);
  await expect(candidates.nth(1).locator("td")).toHaveText([
    "折点",
    "0",
    "= 1",
    "最小",
  ]);
  await press("参数 a变号");
  await expect(read("max")).toHaveText("= 1，x = 0");
  await set("a", 0);
  await expect(page.locator(".ex-open")).toHaveCount(0);
  await expect(page.locator(".ex-probe")).toHaveCount(2);
  await expect(read("roots")).toHaveText("定义域内所有点");
  await expect(read("min")).toHaveText("= 1，所有有效点");
  await expect(read("max")).toHaveText("= 1，所有有效点");
  await expect(read("increasing")).toHaveText("无");
  await expect(read("decreasing")).toHaveText("无");
  await set("a", -2);
  await interval(2, 2);
  await expect(candidates).toHaveCount(1);
  await expect(candidates.locator("td")).toHaveText([
    "端点",
    "2",
    "= −3",
    "均取",
  ]);
  await expect(read("rangeCheck")).toBeVisible();
  await expect(read("rangeCheck")).toContainText("两个端点");
  await expect(read("min")).toHaveText("= −3，x = 2");
  await expect(read("max")).toHaveText("= −3，x = 2");
});

test("导数应用 · 对数定义域裁剪、空集、左右端点换序与指数近驻点比较", async ({
  page,
}, info) => {
  const { read, press, interval, set, candidates } = await openExtrema(
    page,
    info,
  );
  await action(page.locator('[data-demo="2"]'), info);
  await expect(read("rule")).toHaveText("f′(x) = 1/x − 0.5");
  await expect(read("max")).toHaveText(/，x = 2$/);
  await expect(read("min")).toHaveText(/，x = 4$/);
  await set("u", 4.000001);
  await expect(page.locator("#num-u")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#ex-range-help")).toContainText("u 输入无效");
  await expect(read("scope")).toHaveText("[1, 4]");
  await interval(4, -2);
  await expect(page.locator("#ex-range-help")).not.toContainText("无效");
  await expect(read("reason")).toContainText("排序");
  await expect(read("scope")).toHaveText("(0, 4]");
  await expect(read("min")).toContainText("无下界");
  await expect(candidates.locator("td:first-child")).toHaveText([
    "驻点",
    "右端",
  ]);
  await set("x", -1);
  await expect(read("slope")).toHaveText("无定义");
  await expect(page.locator(".ex-probe,.ex-active")).toHaveCount(0);
  await interval(-4, 0);
  await expect(read("scope")).toHaveText("∅");
  await expect(read("max")).toHaveText("无有效点");
  await expect(page.locator(".ex-selection")).toHaveCount(0);
  await positionBoard(page);
  await press("指数");
  await interval(-0.000001, 0.000001);
  await expect(read("min")).toHaveText("= −1，x = 0");
  await expect(read("max")).toHaveText(/，x = 0\.000001$/);
  await expect(candidates.locator("td:last-child")).toHaveText([
    "—",
    "最小",
    "最大",
  ]);
});

test("导数应用 · 反比例跨零无界，零系数仍保留缺口，约分后边界值不可取", async ({
  page,
}, info) => {
  const { read, press, interval, set, active, locate } = await openExtrema(
    page,
    info,
  );
  await press("反比例");
  await expect(read("decreasing")).toHaveText("(−∞, 0)、(0, +∞)");
  await expect(page.locator(".ex-selection")).toHaveCount(4);
  await expect(read("max")).toContainText("无上界");
  await expect(read("min")).toContainText("无下界");
  await locate();
  await expect(active).toHaveText(["0", "无定义", "无定义"]);
  await expect(page.locator(".ex-probe")).toHaveCount(0);
  await set("a", 0);
  await expect(page.locator(".ex-open")).toHaveCount(2);
  await expect(read("max")).toHaveText("= 0，所有有效点");
  await expect(read("y")).toHaveText("无定义");
  await press("约分式");
  await expect(active).toHaveText(["1", "无定义", "无定义"]);
  await expect(page.locator(".ex-open")).toHaveCount(2);
  await interval(1, 3);
  await expect(read("scope")).toHaveText("(1, 3]");
  await expect(read("min")).toContainText("趋近 2 但取不到");
  await expect(read("max")).toHaveText("= 4，x = 3");
  await interval(-2, 1);
  await expect(read("max")).toContainText("趋近 2 但取不到");
  await expect(read("min")).toHaveText("= −1，x = −2");
  await fit(page);
});
