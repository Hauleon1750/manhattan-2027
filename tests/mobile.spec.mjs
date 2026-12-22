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
  ]) {
    await page.goto("./#" + id);
    await expect(page.locator("h1")).toBeVisible();
    await fit(page);
    if (["sets", "curve", "inequality"].includes(id)) {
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
  await expect(page.locator("dd").first()).toHaveText("0");
  await expect(page.locator("dd").last()).toHaveText("x = -3");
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
