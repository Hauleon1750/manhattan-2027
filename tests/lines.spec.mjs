import { test, expect } from "@playwright/test";
import { positionBoard, moveVertex } from "./geometry-actions.mjs";

const status = (page) => page.locator('[data-lc="status"]');
const sample = (page, name) =>
  page.locator(".lc-samples").getByRole("button", { name, exact: true });
const mode = (page, name) =>
  page.locator(".lc-mode").getByRole("button", { name, exact: true });
const field = (page, id) => page.locator("#lc-" + id);
const formula = (page, n) => page.locator(".lc-formulas dd").nth(n - 1);
const circleUnit = (page, name, i) =>
  page.locator('[data-editor="' + name + '"] .lc-units button').nth(i);
const contact = (page, key) =>
  page.locator('.lc-plot [data-point="' + key + '"] circle');
const read = (page, key) => page.locator('[data-lc="' + key + '"]');
async function open(page, example = "") {
  await page.goto("./#lines" + (example ? "?example=" + example : ""));
  await expect(page.locator(".lc-plot svg")).toBeVisible();
}
async function update(page, values) {
  await page.evaluate((data) => {
    for (const [id, value] of Object.entries(data)) {
      const input = document.getElementById("lc-" + id);
      input.value = String(value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }, values);
}
async function drag(page, name, dx, dy, touch) {
  await positionBoard(page);
  const el = page.locator(
    '.lc-plot [data-handle="' + name + '"] circle:first-child',
  );
  const box = await el.boundingBox();
  const p = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const previous = await page.evaluate(() => scrollY);
  await moveVertex(page, p, dx, dy, touch);
  expect(await page.evaluate(() => scrollY)).toBe(previous);
}

test("直线与圆 · 图板、五种方程、变号、输入撤销与重置", async ({ page }) => {
  await open(page);
  await expect(status(page)).toContainText("相交");
  await expect(formula(page, 6)).toHaveText("3x − 4y − 5 = 0");
  await expect(read(page, "measure")).toContainText("7.745966692");
  await update(page, {
    Ax: 99.1,
    Ay: 99,
    Bx: 99.099999,
    By: -100,
    Cx: 99,
    Cy: 99,
    r: 0.1,
  });
  await expect(status(page)).toHaveText("相交 · 2 个交点");
  expect(await read(page, "x").textContent()).not.toEqual(
    await read(page, "y").textContent(),
  );
  await page.locator(".reset").click();
  await field(page, "Ax").fill("−6.123456");
  await expect(page.getByRole("slider", { name: "A 横坐标滑块" })).toHaveValue(
    "-6.123456",
  );
  const eq = await formula(page, 6).textContent();
  await field(page, "Ax").fill("−6.1234567");
  await expect(field(page, "Ax")).toHaveAttribute("aria-invalid", "true");
  await expect(formula(page, 6)).toHaveText(eq);
  await field(page, "Ax").press("Escape");
  await expect(field(page, "Ax")).toHaveValue("-6.123456");
  await page.getByRole("button", { name: "A 横坐标变号" }).click();
  await expect(field(page, "Ax")).toHaveValue("6.123456");
  await update(page, { Ax: -2, Ay: 4, Bx: 4, By: 1 });
  await expect(formula(page, 1)).toContainText("−1/2");
  await expect(formula(page, 2)).toHaveText("y − 4 = −(1/2)(x + 2)");
  await expect(formula(page, 3)).toHaveText("y = −(1/2)x + 3");
  await expect(formula(page, 4)).toHaveText("(y − 4)/(−3) = (x + 2)/6");
  await expect(formula(page, 5)).toHaveText("x/6 + y/3 = 1");
  await update(page, { Bx: -2, By: 4 });
  await expect(status(page)).toContainText("不唯一");
  await expect(page.locator('[data-line="AB"]')).toHaveCount(0);
  await page.locator(".reset").click();
  await expect(field(page, "Ax")).toHaveValue("-5");
  await expect(formula(page, 6)).toHaveText("3x − 4y − 5 = 0");
});

test("直线与圆 · 竖直、垂直、平行、重合和全景远交点", async ({ page }) => {
  await open(page);
  await sample(page, "竖直线").click();
  await expect(status(page)).toContainText("垂直");
  await expect(formula(page, 1)).toHaveText("斜率不存在，α = 90°");
  await expect(read(page, "metric")).toHaveText("AB 倾斜角 α = 90°");
  await expect(page.locator('[data-guide="inclination"] path')).toBeVisible();
  await expect(read(page, "distance")).toHaveText("M 到 AB ≈ 5");
  await expect(read(page, "x")).toHaveText("≈ (−2, 1)");
  await update(page, { Mx: 3, My: 1, Nx: 3, Ny: 4 });
  await expect(status(page)).toContainText("平行");
  await expect(read(page, "measure")).toContainText("5");
  await sample(page, "两线重合").click();
  await expect(status(page)).toContainText("重合");
  await expect(contact(page, "X")).toHaveCount(0);
  await update(page, {
    Ax: 0,
    Ay: 1,
    Bx: 1,
    By: 1,
    Mx: -100,
    My: 0,
    Nx: 100,
    Ny: 0.000001,
  });
  await expect(read(page, "x")).toHaveText("≈ (199999900, 1)");
  await expect(contact(page, "X")).toHaveCount(0);
  await page.getByRole("button", { name: "全景" }).click();
  await expect(contact(page, "X")).toBeVisible();
  await expect(read(page, "x")).toHaveText("≈ (199999900, 1)");
  await mode(page, "线与圆").click();
  await expect(field(page, "Ax")).toHaveValue("0");
});

test("直线与圆 · 配方右端、无实圆、退化点、相切、弦长与精确半径往返", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page, "8");
  const continuous = async (raw) => {
    const range = page.locator(
      '[data-editor="c"] .lc-radius input[type=range]',
    );
    await expect(range).toHaveAttribute("step", "any");
    await range.evaluate((el, x) => {
      el.value = x;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, raw);
  };
  await expect(status(page)).toContainText("无实圆");
  await expect(page.locator(".lc-hint")).toContainText("将右端改为正数");
  await expect(page.locator(".lc-plot [data-circle]")).toHaveCount(0);
  await expect(circleUnit(page, "c", 0)).toBeDisabled();
  const pickerGeometry = () =>
    page
      .locator(".lc-picks button")
      .evaluateAll((nodes) => nodes.map((n) => [n.offsetLeft, n.offsetWidth]));
  const noCircle = await pickerGeometry();
  await expect(page.locator('[data-lc-pick="R"]')).toBeDisabled();
  await field(page, "r").fill("0");
  await expect(status(page)).toContainText("退化为点");
  await expect(page.locator(".lc-hint")).toContainText("选 R 拖离中心");
  expect(await pickerGeometry()).toEqual(noCircle);
  await expect(page.locator('[data-lc-pick="R"]')).toBeEnabled();
  await field(page, "r").fill("9");
  await expect(status(page)).toHaveText("相切 · 1 个切点");
  await expect(read(page, "x")).toHaveText("≈ (5, −3)");
  await expect(read(page, "y")).toHaveText("—");
  await field(page, "r").fill("9.000000000001");
  await expect(status(page)).toContainText("相交");
  await expect(read(page, "measure")).toContainText("2×10⁻⁶");
  await circleUnit(page, "c", 0).click();
  await expect(field(page, "r")).toHaveValue("√9.000000000001");
  await circleUnit(page, "c", 1).click();
  await expect(field(page, "r")).toHaveValue("9.000000000001");
  await continuous("1.23456789012345");
  await expect(field(page, "r")).toHaveValue("1.2");
  await field(page, "r").fill("9.000000000001");
  await circleUnit(page, "c", 0).click();
  await continuous("5.31234567891011");
  await expect(field(page, "r")).toHaveValue("5.3");
  await circleUnit(page, "c", 1).click();
  expect(errors).toEqual([]);
  await field(page, "r").fill("8.999999999999");
  await expect(status(page)).toContainText("相离");
  await circleUnit(page, "c", 0).click();
  await field(page, "r").fill("9.999999");
  await circleUnit(page, "c", 1).click();
  await expect(field(page, "r")).toHaveValue("99.999980000001");
  await circleUnit(page, "c", 0).click();
  await field(page, "r").fill("-1");
  await expect(field(page, "r")).toHaveAttribute("aria-invalid", "true");
  await field(page, "r").press("Escape");
  await expect(field(page, "r")).toHaveValue("9.999999");
});

test("直线与圆 · 两圆的八种位置及极近外切的严格判别", async ({ page }) => {
  await open(page, "6");
  await expect(read(page, "measure")).toContainText("6");
  await expect(page.locator('.lc-plot [data-guide="chord"]')).toHaveCount(1);
  await expect(read(page, "foot")).toHaveText("≈ (4, 0)");
  await expect(page.locator(".lc-hint")).toContainText("公共弦中点");
  for (const [x, state] of [
    [0, "同心"],
    [1, "内含"],
    [2, "内切"],
    [2.000001, "相交"],
    [8, "外切"],
    [8.000001, "外离"],
  ]) {
    await update(page, { Dx: x });
    await expect(status(page)).toContainText(state);
    if (state !== "相交") {
      await expect(read(page, "foot")).toHaveText("—");
      await expect(contact(page, "H")).toHaveCount(0);
    }
    if (state.endsWith("切")) {
      await expect(page.locator(".lc-hint")).toContainText("切点 X");
      await expect(read(page, "x")).toHaveText("≈ (5, 0)");
      await expect(read(page, "y")).toHaveText("—");
      await expect(page.locator('[data-line="common"]')).toHaveCount(1);
    }
  }
  await update(page, { Dx: 0, s: 5 });
  await expect(status(page)).toContainText("重合");
  await circleUnit(page, "c", 1).click();
  await circleUnit(page, "d", 1).click();
  await update(page, { Dx: 10, r: "25.000000000001", s: "24.999999999999" });
  await expect(status(page)).toContainText("外离");
  await update(page, { r: 25, s: 25 });
  await expect(status(page)).toContainText("外切");
  await expect(page.locator('[data-line="common"]')).toHaveCount(1);
  await update(page, { r: -1 });
  await expect(status(page)).toContainText("无实圆");
  await expect(page.locator('[data-line="common"]')).toHaveCount(0);
});

test("直线与圆 · 过点切线与辅助线开关，切点数量随点的位置改变", async ({
  page,
}) => {
  await open(page, "5");
  await expect(status(page)).toContainText("2 条切线");
  await expect(page.locator(".lc-plot [data-line]")).toHaveCount(2);
  await expect(page.locator(".lc-formulas")).toContainText("x − 3 = 0");
  await expect(page.locator(".lc-formulas")).toContainText("7x − 24y + 75 = 0");
  await page.getByRole("button", { name: "辅助线", exact: true }).click();
  await expect(page.locator(".lc-plot [data-guide]")).toHaveCount(0);
  await expect(contact(page, "Y")).toBeVisible();
  await update(page, { Ay: 0 });
  await expect(status(page)).toContainText("1 条切线");
  await expect(contact(page, "Y")).toHaveCount(0);
  await update(page, { Ax: 2.999999 });
  await expect(status(page)).toContainText("无切线");
  await expect(page.locator(".lc-plot [data-line]")).toHaveCount(0);
  await expect(read(page, "x")).toHaveText("—");
});

test("直线与圆 · 拖动直线点、圆心及半径，重叠点可单独选择", async ({
  page,
}, info) => {
  test.setTimeout(60000);
  const touch = info.project.name === "android";
  await open(page);
  await drag(page, "A", 26, -19, touch);
  await expect(field(page, "Ax")).not.toHaveValue("-5");
  await expect(field(page, "Bx")).toHaveValue("7");
  await drag(page, "C", -26, 16, touch);
  await expect(field(page, "Cx")).not.toHaveValue("0");
  await expect(field(page, "r")).toHaveValue("4");
  const previous = await field(page, "Cx").inputValue();
  await drag(page, "R", 21, -12, touch);
  await expect(field(page, "r")).not.toHaveValue("4");
  await expect(field(page, "Cx")).toHaveValue(previous);
  await update(page, { Ax: 1, Ay: 1, Bx: 1, By: 1 });
  await page.getByRole("button", { name: "选择拖动点 A" }).click();
  await drag(page, "A", -21, 19, touch);
  await expect(field(page, "Ax")).not.toHaveValue("1");
  await expect(field(page, "Bx")).toHaveValue("1");
  await expect(field(page, "By")).toHaveValue("1");
  await page.locator(".reset").click();
  await expect(field(page, "r")).toHaveValue("4");
  if (touch) {
    await positionBoard(page);
    const plot = await page.locator(".lc-plot").boundingBox();
    const before = await page.evaluate(() => scrollY);
    await moveVertex(
      page,
      { x: plot.x + 12, y: plot.y + plot.height * 0.6 },
      0,
      -58,
      true,
    );
    await expect
      .poll(() => page.evaluate(() => scrollY))
      .toBeGreaterThan(before);
    await expect(field(page, "Ax")).toHaveValue("-5");
  }
});

test("直线与圆 · 例题链接、自由实验室反复进入与模式重置", async ({ page }) => {
  await page.goto("./#methods");
  const item = page
    .locator("details.lesson")
    .filter({ has: page.locator('a[href="#lines?example=4"]') });
  await item.locator("summary").click();
  await item.locator("a").click();
  await expect(read(page, "measure")).toHaveText("弦长 ≈ 8");
  await expect(page.locator(".lesson[open]")).toContainText(
    "配方后用垂径定理求弦长",
  );
  await page.locator('nav a[href="#lab"]').click();
  const tab = page
    .locator(".tabs")
    .getByRole("button", { name: "直线与圆实验室", exact: true });
  await tab.click();
  await page.locator('[data-lc-example="5"]').click();
  await expect(page.locator(".lc-solution")).toContainText("−21/25");
  await page.locator(".tabs button").first().click();
  await expect(page.locator(".lc-plot")).toHaveCount(0);
  await tab.click();
  await expect(status(page)).toContainText("相交");
  await expect(page.locator(".lc-solution")).toBeHidden();
});

test("直线与圆 · 双负分数截距、微小距离与状态切换逐帧检查", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await open(page);
  const base = page.viewportSize();
  const layouts =
    info.project.name === "desktop"
      ? [[base.width, base.height, "light"]]
      : [
          [320, 640, "dark"],
          [base.height, base.width, "light"],
        ];
  for (const [width, height, theme] of layouts) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: theme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.locator(".reset").evaluate((b) => b.click());
    await positionBoard(page);
    const stats = await page.locator(".experiment").evaluate(async (root) => {
      const frame = () => new Promise(requestAnimationFrame);
      await document.fonts.ready;
      await frame();
      await frame();
      const nodes = [
        ...root.querySelectorAll(
          ".lc-panel, .lc-board, .lc-plot, .lc-brief, .segments, .lc-stack, .lc-formulas, .lc-points, .lc-metrics, .lc-proof, .readout, input",
        ),
      ];
      const readouts = [
        ...root.querySelectorAll(
          ".readout, input[type=text], dt, label, button",
        ),
      ];
      const positions = () => [
        scrollX,
        scrollY,
        document.documentElement.scrollHeight,
        ...nodes.flatMap((n) => {
          const { x, y, width, height } = n.getBoundingClientRect();
          return [x, y, width, height];
        }),
      ];
      const start = positions(),
        errors = [],
        seen = new Set(),
        images = new Set();
      let frames = 0,
        shift = 0;
      const sample = async () => {
        await frame();
        frames++;
        seen.add(root.querySelector('[data-lc="status"]').textContent);
        images.add(root.querySelector(".lc-plot svg").innerHTML);
        shift = Math.max(
          shift,
          ...positions().map((n, i) => Math.abs(n - start[i])),
        );
        for (const n of readouts) {
          if (
            n.scrollWidth > n.clientWidth + 1 ||
            n.scrollHeight > n.clientHeight + 1
          )
            errors.push(n.value || n.textContent || n.className);
        }
        if (document.documentElement.scrollWidth > innerWidth)
          errors.push("页面横向溢出");
        if (nodes.some((n) => !n.isConnected)) errors.push("控件被替换");
        const labels = [...root.querySelectorAll(".lc-plot text")];
        const boxes = labels.map((t) => t.getBBox());
        const view = root.querySelector(".lc-plot svg").viewBox.baseVal;
        boxes.forEach((b, i) => {
          if (
            b.x < 0 ||
            b.y < 0 ||
            b.x + b.width > view.width ||
            b.y + b.height > view.height
          )
            errors.push(
              "图示标签出界 " + labels[i].textContent + " " + b.x + ", " + b.y,
            );
          if (
            boxes
              .slice(0, i)
              .some(
                (a) =>
                  a.x + a.width > b.x &&
                  b.x + b.width > a.x &&
                  a.y + a.height > b.y &&
                  b.y + b.height > a.y,
              )
          )
            errors.push("图示标签相互遮挡 " + labels[i].textContent);
        });
      };
      const apply = async (params) => {
        for (const [id, value] of Object.entries(params)) {
          const input = document.getElementById("lc-" + id);
          input.value = String(value);
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }
        await sample();
      };
      await sample();
      await apply({
        Ax: 99.888889,
        Ay: 99.999999,
        Bx: 99.123457,
        By: -99.999998,
        Cx: -99.777777,
        Cy: -99.333333,
        r: 9.876543,
      });
      await apply({
        Ax: -99.999983,
        Ay: 99.999967,
        Bx: 99.999931,
        By: 99.999979,
      });
      await apply({ Ax: 0, Ay: 0, Bx: 1, By: 0, Cx: 0, Cy: 0.000002, r: 0 });
      await apply({ Ax: "", Ay: "a", Bx: "-200", By: "1.0000001" });
      for (const button of root.querySelectorAll(".lc-samples button")) {
        button.click();
        await sample();
      }
      root.querySelector(".reset").click();
      await sample();
      return {
        frames,
        shift,
        errors: [...new Set(errors)],
        statuses: seen.size,
        images: images.size,
      };
    });
    expect(stats.errors).toEqual([]);
    expect(stats.shift).toBeLessThan(0.5);
    expect(stats.statuses).toBeGreaterThan(7);
    expect(stats.images).toBeGreaterThan(8);
    console.log(
      "lines",
      width + "×" + height,
      theme,
      stats.frames + " 帧，最大位移 " + stats.shift + " CSS px",
    );
  }
});
