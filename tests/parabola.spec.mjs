import { test, expect } from "@playwright/test";
import { positionBoard, moveVertex } from "./geometry-actions.mjs";
const read = (page, key) => page.locator('[data-pa="' + key + '"]');
const field = (page, id) => page.locator("#pa-" + id);
const row = (page, name) =>
  page
    .locator(".pa-rows > div")
    .filter({ has: page.getByText(name, { exact: true }) })
    .locator("dd");
const button = (page, name) =>
  page.locator(".experiment").getByRole("button", { name, exact: true });
const click = (page, name) => button(page, name).click();
const range = (page, id) =>
  page
    .locator(".coeff")
    .filter({ has: field(page, id) })
    .locator("input[type=range]");
const point = (page, id) =>
  page.locator('.pa-plot [data-pa-point="' + id + '"]');
const view = (page) => page.locator(".pa-plot svg");
async function open(page, id = "") {
  await page.goto("./#parabola" + (id ? "?example=" + id : ""));
  await expect(view(page)).toBeVisible();
}
async function edit(page, params) {
  await page.evaluate((data) => {
    for (const [key, n] of Object.entries(data)) {
      const el = document.getElementById("pa-" + key);
      if (!el || el.disabled) throw Error("无可用输入框 " + key);
      el.value = String(n);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }, params);
}
async function snap(page, name) {
  const el = page.locator(
    '.pa-plot [data-pa-handle="' + name + '"] circle:last-child',
  );
  const r = await el.boundingBox();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}

test("抛物线综合 · 四种开口、焦准距、动点与焦点弦", async ({ page }) => {
  await open(page);
  await expect(read(page, "summary")).toHaveText("|AB| = 8");
  await expect(read(page, "invariant")).toContainText("y₁y₂ = −4");
  await expect(read(page, "relation")).toHaveText("PF = PH ≈ 2.96");
  await click(page, "P 动点");
  await expect(read(page, "summary")).toHaveText("PF = PH ≈ 2.96");
  for (const [direction, formula, focus, guide] of [
    ["向右", "y² = 4x", "F(1, 0)", "x = −1"],
    ["向左", "y² = −4x", "F(−1, 0)", "x = 1"],
    ["向上", "x² = 4y", "F(0, 1)", "y = −1"],
    ["向下", "x² = −4y", "F(0, −1)", "y = 1"],
  ]) {
    await click(page, direction);
    await expect(read(page, "curve")).toHaveText(formula);
    await expect(read(page, "focus")).toHaveText(focus);
    await expect(read(page, "directrix")).toHaveText(guide);
    await expect(read(page, "status")).toContainText("2 个交点");
    await expect(point(page, "H")).toBeVisible();
  }
  await click(page, "竖直线");
  await expect(read(page, "linear")).toHaveText("x = 0");
  await expect(read(page, "basis")).toContainText("A = 0");
  await expect(read(page, "status")).toContainText("一次");
  await expect(read(page, "invariant")).toContainText("没有焦点弦");
  await expect(read(page, "invariant")).toContainText("重合");
  await click(page, "向右");
  await expect(read(page, "summary")).toHaveText("|AB| = 4");
  await expect(read(page, "invariant")).toContainText("最短");
  await expect(row(page, "根的积")).toHaveText("y₁y₂ = −4");
});

test("抛物线综合 · 精确小数、边界、错误恢复、角标及图层重置", async ({
  page,
}) => {
  await open(page);
  await field(page, "p").fill("99.123456");
  await expect(range(page, "p")).toHaveValue("99.123456");
  await expect(read(page, "curve")).toHaveText("y² = 198.246912x");
  await field(page, "t").fill("−3.123456");
  await expect(range(page, "t")).toHaveValue("-3.123456");
  await click(page, "动点 t变号");
  await expect(field(page, "t")).toHaveValue("3.123456");
  const before = await read(page, "relation").textContent();
  for (const invalid of ["−2", "100.1", "1.1234567", "0/0"]) {
    await field(page, "p").fill(invalid);
    await expect(field(page, "p")).toHaveAttribute("aria-invalid", "true");
    await expect(read(page, "relation")).toHaveText(before);
  }
  await field(page, "p").press("Escape");
  await expect(field(page, "p")).toHaveValue("99.123456");
  await edit(page, { p: 0 });
  await expect(read(page, "status")).toContainText("退化");
  await expect(page.locator(".pa-plot [data-pa-point]")).toHaveCount(0);
  await expect(page.locator(".pa-plot [data-pa-limit]")).toHaveCount(1);
  await edit(page, { p: 0.000001, t: 0 });
  await expect(read(page, "focus")).toHaveText("F(0.0000005, 0)");
  await expect(read(page, "status")).toContainText("2 个交点");
  await click(page, "辅助线");
  await expect(point(page, "H")).toHaveCount(0);
  await click(page, "弦中点");
  await expect(point(page, "M")).toHaveCount(0);
  await click(page, "重置");
  await expect(field(page, "p")).toHaveValue("2");
  await expect(point(page, "H")).toBeVisible();
  await expect(point(page, "M")).toBeVisible();
});

test("抛物线综合 · 交点数、判别式和竖直线取根变量同步", async ({ page }) => {
  await open(page, "6");
  await expect(page.locator(".pa-hint")).not.toContainText("拖 F");
  await expect(read(page, "status")).toContainText("相切");
  await expect(read(page, "basis")).toHaveText("Δ = 0");
  await expect(row(page, "交点 A")).toHaveText("(1, 2)");
  await expect(row(page, "交点 B")).toHaveText("无第二点");
  await expect(read(page, "range")).toContainText("n < 1");
  for (const [n, op, count] of [
    [0.999999, "> 0", 2],
    [1, "= 0", 1],
    [1.000001, "< 0", 0],
  ]) {
    await edit(page, { n });
    await expect(read(page, "basis")).toContainText(op);
    await expect(
      page.locator('.pa-plot [data-pa-point="A"],.pa-plot [data-pa-point="B"]'),
    ).toHaveCount(count);
  }
  await edit(page, { n: -1 });
  await expect(read(page, "elimination")).toHaveText("x² − 6x + 1 = 0");
  await expect(row(page, "根的和")).toHaveText("x₁ + x₂ = 6");
  await expect(row(page, "弦长")).toHaveText("= 8");
  await click(page, "竖直线");
  await expect(field(page, "k")).toBeDisabled();
  await expect(read(page, "status")).toContainText("无实交点");
  await edit(page, { n: 1 });
  await expect(read(page, "elimination")).toHaveText("y² − 4 = 0");
  await expect(row(page, "根的和")).toHaveText("y₁ + y₂ = 0");
  await expect(row(page, "中点 M")).toHaveText("≈ (1, 0)");
  await expect(row(page, "弦长")).toHaveText("= 4");
});

test("抛物线综合 · 平行渐近线时清除二次结论，微小偏转后恢复远交点", async ({
  page,
}) => {
  await open(page, "9");
  await expect(page.locator(".pa-hint")).toContainText("一次交点 A。");
  await expect(page.locator(".pa-hint")).not.toContainText("A、B");
  await expect(page.locator(".pa-plot [data-cn-branch]")).toHaveCount(2);
  await expect(
    page.locator('.pa-plot [data-pa-guide="asymptote"]'),
  ).toHaveCount(2);
  await expect(read(page, "status")).toContainText("一次");
  await expect(row(page, "交点 A")).toHaveText("(−2, 0)");
  await expect(read(page, "basis")).not.toContainText("Δ");
  await expect(row(page, "根的积")).toHaveText("不适用");
  await edit(page, { n: 0 });
  await expect(read(page, "status")).toContainText("常量");
  await expect(page.locator(".pa-hint")).toContainText("无交点");
  await expect(read(page, "elimination")).toHaveText("1 = 0");
  await expect(read(page, "basis")).not.toContainText("Δ");
  await expect(point(page, "A")).toHaveCount(0);
  await edit(page, { n: 1, k: 0.500001 });
  await expect(read(page, "status")).toContainText("2 个交点");
  await expect(read(page, "basis")).toContainText("Δ");
  await expect(page.locator(".pa-view")).toContainText("全景");
  await click(page, "全景");
  await expect(point(page, "A")).toBeVisible();
  await expect(point(page, "B")).toBeVisible();
  await click(page, "焦点在 y 轴");
  await edit(page, { k: 2 });
  await expect(read(page, "linear")).toHaveText("y = 2x + 1");
  await expect(read(page, "status")).toContainText("一次");
  await click(page, "椭圆");
  await edit(page, { a: 2, b: 3 });
  await expect(read(page, "status")).toContainText("无效");
  await expect(point(page, "A")).toHaveCount(0);
});

test("抛物线综合 · 指定中点的候选、无解、相切、中心方向与平行弦最值", async ({
  page,
}) => {
  await open(page, "7");
  await expect(page.locator(".pa-hint")).toContainText("拖 M 移中点");
  await expect(page.locator(".pa-hint")).not.toContainText("拖 K");
  await expect(field(page, "k")).toBeDisabled();
  await expect(read(page, "linear")).toHaveText("9x + 25y − 34 = 0");
  await expect(row(page, "中点 M")).toHaveText("≈ (1, 1)");
  await expect(read(page, "method")).toContainText("符合条件");
  await edit(page, { h: 6, j: 0 });
  await expect(read(page, "linear")).toHaveText("x = 6");
  await expect(read(page, "status")).toContainText("无实交点");
  await expect(read(page, "method")).toContainText("不能作为弦中点");
  await edit(page, { h: 5 });
  await expect(read(page, "status")).toContainText("相切");
  await expect(point(page, "M")).toHaveCount(0);
  await edit(page, { h: 0 });
  await expect(read(page, "method")).toContainText("方向不唯一");
  await expect(field(page, "k")).toBeEnabled();
  await edit(page, { k: 1 });
  await expect(read(page, "range")).toContainText("n² < 34");
  await expect(read(page, "extreme")).toContainText("最大");
  await expect(row(page, "弦长")).toContainText("7.276");
  await click(page, "竖直线");
  await expect(row(page, "弦长")).toHaveText("= 6");
  await click(page, "过定点");
  await edit(page, { h: 3, j: 2 });
  await expect(read(page, "linear")).toHaveText("x = 3");
  await click(page, "使用斜率");
  await expect(read(page, "linear")).toHaveText("y = x − 1");
  await expect(read(page, "method")).toContainText("T(3, 2)");
  await edit(page, { k: -0.5 });
  await expect(read(page, "linear")).toHaveText("y = (−0.5)x + 3.5");
  await expect(read(page, "status")).toContainText("2 个交点");
});

test("抛物线综合 · 极近交点与精确代入对照，移动参数后保留原始记录", async ({
  page,
}) => {
  await open(page);
  await click(page, "过定点");
  await edit(page, { p: 99.941522, k: 1.522507, h: 21.557449, j: 65.642734 });
  await expect(read(page, "status")).toContainText("2 个交点");
  await expect(read(page, "precision")).toContainText("极近");
  await expect(row(page, "交点 A")).toContainText("21.55744898");
  await expect(row(page, "交点 B")).toContainText("21.557449");
  await expect(row(page, "弦长")).toContainText("10⁻⁸");
  await click(page, "保留本次精确代入");
  const box = page.locator(".pa-exact");
  await expect(box).toContainText("点 A 为");
  await expect(box).toContainText("|AB|²");
  const snapshot = await box.textContent();
  await edit(page, { k: 0 });
  await expect(read(page, "status")).toContainText("一次");
  await expect(box).toHaveText(snapshot);
  await click(page, "保留本次精确代入");
  await expect(box).not.toHaveText(snapshot);
  await expect(box).not.toContainText("Δ");
});

test("抛物线综合 · 同一手势跨越竖直方向时保持起始截点，不交替改变直线与根数", async ({
  page,
}) => {
  await open(page, "6");
  await click(page, "K 方向");
  await positionBoard(page);
  const K = await snap(page, "K"),
    N = await snap(page, "G");
  await page.mouse.move(K.x, K.y);
  await page.mouse.down();
  for (const dx of [0, 0.75, 0, -0.75, 0]) {
    await page.mouse.move(N.x + dx, K.y);
    await expect(field(page, "k")).toBeDisabled();
    await expect(field(page, "n")).toHaveValue("0");
    await expect(read(page, "status")).toContainText("相切");
    await expect(row(page, "交点 A")).toHaveText("(0, 0)");
  }
  await page.mouse.move(K.x, K.y);
  await page.mouse.up();
  await expect(field(page, "k")).toBeEnabled();
  await expect(field(page, "n")).toHaveValue("1");
  await click(page, "竖直线");
  await edit(page, { n: 3 });
  await positionBoard(page);
  const start = await snap(page, "K");
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 28, start.y);
  await page.mouse.up();
  await expect(field(page, "k")).toBeEnabled();
  const k = Number(await field(page, "k").inputValue());
  expect(k).not.toBe(0);
  expect(Number(await field(page, "n").inputValue()) + 3 * k).toBeCloseTo(0, 8);
  await edit(page, { k: 0, n: 9 });
  await expect(page.locator(".pa-view")).not.toContainText("整条弦");
});
test("抛物线综合 · 拖动描点、焦点、直线方向、截距及指定点，保留画布外滚动", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const touch = info.project.name === "android";
  await open(page);
  const drag = async (name, dx, dy) => {
    await positionBoard(page);
    const p = await snap(page, name);
    const start = await page.evaluate(() => scrollY);
    await moveVertex(page, p, dx, dy, touch);
    expect(await page.evaluate(() => scrollY)).toBe(start);
  };
  await drag("P", -12, 23);
  await expect(field(page, "t")).not.toHaveValue("1.4");
  await expect(range(page, "t")).toHaveValue(
    await field(page, "t").inputValue(),
  );
  await expect(read(page, "summary")).toHaveText(
    await read(page, "relation").textContent(),
  );
  await drag("G", 17, 0);
  await expect(field(page, "p")).not.toHaveValue("2");
  await expect(field(page, "k")).toHaveValue("1");
  await drag("K", 0, 21);
  await expect(field(page, "k")).not.toHaveValue("1");
  await expect(range(page, "k")).toHaveValue(
    await field(page, "k").inputValue(),
  );
  await click(page, "调截距");
  await drag("G", 0, 20);
  await expect(field(page, "n")).not.toHaveValue("0");
  await click(page, "过定点");
  await drag("G", -20, 14);
  await expect(field(page, "h")).not.toHaveValue("1");
  await expect(field(page, "j")).not.toHaveValue("2");
  await click(page, "中点弦");
  await drag("G", 16, -9);
  await expect(field(page, "h")).not.toHaveValue("3");
  await expect(field(page, "k")).toBeDisabled();
  if (touch) {
    await positionBoard(page);
    const frame = await view(page).boundingBox(),
      old = await field(page, "h").inputValue();
    const pos = await page.evaluate(() => scrollY);
    await moveVertex(
      page,
      { x: frame.x + 9, y: frame.y + frame.height * 0.66 },
      0,
      -57,
      true,
    );
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(pos);
    await expect(field(page, "h")).toHaveValue(old);
  }
});
test("抛物线综合 · 十二题入口、知识关联和自由实验室卸载恢复", async ({
  page,
}) => {
  await page.goto("./#methods");
  const lesson = page
    .locator("details.lesson")
    .filter({ has: page.locator('a[href="#parabola?example=12"]') });
  await lesson.locator("summary").click();
  await lesson.locator("a").click();
  await expect(page.locator(".lesson[open]")).toContainText("中点轨迹");
  await expect(read(page, "curve")).toHaveText("x² = 4y");
  await expect(row(page, "根的积")).toHaveText("x₁x₂ = −8");
  await edit(page, { k: 2 });
  await expect(read(page, "linear")).toHaveText("y = 2x + 2");
  await expect(read(page, "method")).toContainText("n 恒为 j");
  await expect(page.locator(".pa-demos button")).toHaveCount(12);
  await page.locator('.pa-links a[href="#conics"]').click();
  await expect(page.locator(".cn-plot svg")).toBeVisible();
  await page.locator('nav a[href="#lab"]').click();
  const tab = page
    .locator(".tabs")
    .getByRole("button", { name: "抛物线与圆锥曲线综合实验室", exact: true });
  await tab.click();
  await page.locator('[data-pa-example="11"]').click();
  await expect(page.locator(".pa-solution")).toContainText("32/3");
  await expect(row(page, "弦长")).toHaveText("= 32/3");
  await page.locator(".tabs button").first().click();
  await expect(view(page)).toHaveCount(0);
  await tab.click();
  await expect(read(page, "curve")).toHaveText("y² = 4x");
  await expect(page.locator(".pa-solution")).toBeHidden();
});

test("抛物线综合 · 三种曲线、长系数与升降次切换逐帧稳定", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await open(page);
  const { width: w, height: h } = page.viewportSize();
  const sizes =
    info.project.name === "desktop"
      ? [[w, h, "light"]]
      : [
          [320, 640, "dark"],
          [h, w, "light"],
        ];
  for (const [width, height, theme] of sizes) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: theme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.locator(".pa-board .reset").evaluate((el) => el.click());
    await positionBoard(page);
    const stats = await page.locator(".experiment").evaluate(async (root) => {
      const one = (s) => root.querySelector(s);
      const all = (s) => [...root.querySelectorAll(s)];
      const nodes = all(
        ".pa-panel,.pa-board,.pa-editor,.pa-plot,.pa-brief,.pa-rows,.pa-equations,.pa-bounds,.pa-proof,.readout,.segments,input,button",
      );
      const readings = all(".readout,input[type=text],button,label,dt");
      const positions = () => [
        scrollY,
        scrollX,
        document.documentElement.scrollHeight,
        ...nodes.flatMap((n) => {
          const { x, y, width, height } = n.getBoundingClientRect();
          return [x, y, width, height];
        }),
      ];
      const initial = positions(),
        errors = new Set(),
        statuses = new Set(),
        images = new Set();
      let frames = 0,
        shift = 0;
      const frame = async () => {
        await new Promise(requestAnimationFrame);
        frames++;
        statuses.add(one('[data-pa="status"]').textContent);
        images.add(one(".pa-plot svg").innerHTML);
        const now = positions();
        shift = Math.max(shift, ...now.map((n, i) => Math.abs(n - initial[i])));
        if (nodes.some((n) => !n.isConnected)) errors.add("控件被替换");
        if (document.documentElement.scrollWidth > innerWidth)
          errors.add("页面横向溢出");
        for (const el of readings) {
          if (
            el.scrollWidth > el.clientWidth + 1 ||
            el.scrollHeight > el.clientHeight + 1
          )
            errors.add(
              "溢出 " +
                (el.value || el.textContent || el.className) +
                " " +
                (el.scrollWidth - el.clientWidth) +
                "," +
                (el.scrollHeight - el.clientHeight),
            );
        }
        for (const input of all(".coeff input[type=text]")) {
          const range = input.parentElement.querySelector("input[type=range]");
          if (
            !input.disabled &&
            input.getAttribute("aria-invalid") !== "true" &&
            Number(input.value) !== range.valueAsNumber
          )
            errors.add(
              "滑块与输入不同步 " +
                input.id +
                " " +
                input.value +
                " / " +
                range.value,
            );
        }
        const marks = all(".pa-plot text"),
          boxes = marks.map((el) => el.getBBox());
        const view = one(".pa-plot svg").viewBox.baseVal;
        boxes.forEach((b, i) => {
          if (
            b.x < 0 ||
            b.y < 0 ||
            b.x + b.width > view.width ||
            b.y + b.height > view.height
          )
            errors.add(
              "标签出界 " + marks[i].textContent + " " + b.x + "," + b.y,
            );
          boxes.slice(0, i).forEach((a, j) => {
            if (
              a.x + a.width > b.x &&
              b.x + b.width > a.x &&
              a.y + a.height > b.y &&
              b.y + b.height > a.y
            )
              errors.add(
                "标签相交 " +
                  marks[i].textContent +
                  "、" +
                  marks[j].textContent,
              );
          });
        });
      };
      const edit = (el, n) => {
        if (!el || el.disabled) throw Error("控件不可用 " + el?.id);
        el.value = String(n);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      };
      const apply = async (data) => {
        for (const [key, n] of Object.entries(data))
          edit(document.getElementById("pa-" + key), n);
        await frame();
      };
      const click = async (key, i) => {
        all(".pa-" + key + " button")[i].click();
        await frame();
      };
      await frame();
      for (let i = 0; i < 4; i++) await click("opening", i);
      for (const series of [
        [0.000001, -4],
        [98.135799, 3.123456],
        [0, 0],
        [-2, 7],
        [2, 1],
      ])
        await apply({ p: series[0], t: series[1] });
      await click("opening", 0);
      await click("mode", 0);
      const intercept =
        one("#pa-n").parentElement.querySelector("input[type=range]");
      for (let i = 0; i <= 14; i++) {
        edit(intercept, (i - 7) / 2);
        await frame();
      }
      for (const n of [0.999999, 1, 1.000001]) await apply({ n });
      await apply({ k: 0, n: 3 });
      await click("tilt", 1);
      await click("tilt", 0);
      await click("mode", 1);
      await apply({ p: 99.941522, k: 1.522507, h: 21.557449, j: 65.642734 });
      await apply({
        p: 99.999999,
        t: -3.123456,
        k: 99.123456,
        h: -98.654321,
        j: 99.999999,
      });
      await apply({ p: 0, t: "", k: "a", h: -222, j: "0.1234567" });
      one(".pa-board .reset").click();
      await frame();
      await click("kind", 1);
      await click("mode", 2);
      for (const [h, j] of [
        [1, 1],
        [5, 0],
        [6, 0],
        [0, 0],
        [41.234567, -13.876543],
      ]) {
        await apply({ h, j });
      }
      await apply({ a: 99.123456, b: 98.765431 });
      await apply({ a: 1, b: 2 });
      await click("axis", 1);
      await click("kind", 2);
      await click("axis", 0);
      await click("mode", 0);
      for (const k of [0.499999, 0.5, 0.500001]) await apply({ k, n: 1 });
      await click("layers", 2);
      await apply({ k: 0.5, n: 0 });
      await apply({ a: 3, b: 1, k: 0.333333, n: 99.987654 });
      await apply({ a: 0.000001, b: 100, k: -0.000001, n: -99.999999 });
      one(".pa-board .reset").click();
      await frame();
      return {
        frames,
        shift,
        errors: [...errors],
        statuses: statuses.size,
        images: images.size,
      };
    });
    expect(stats.errors).toEqual([]);
    expect(stats.shift).toBe(0);
    expect(stats.statuses).toBeGreaterThanOrEqual(7);
    expect(stats.images).toBeGreaterThan(35);
    console.log(
      "parabola",
      width + "×" + height,
      theme,
      stats.frames + " 帧，最大位移 " + stats.shift + " CSS px",
    );
  }
});
