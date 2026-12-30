import { test, expect } from "@playwright/test";
import { positionBoard, moveVertex } from "./geometry-actions.mjs";

const errors = new WeakMap();
test.beforeEach(async ({ page }) => {
  const list = [];
  errors.set(page, list);
  page.on("pageerror", (e) => list.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) list.push(r.url());
  });
});
test.afterEach(async ({ page }) => expect(errors.get(page)).toEqual([]));

async function open(page, info, example = "") {
  await page.goto("./#sequences" + (example ? "?example=" + example : ""));
  await expect(page.locator(".seq-plot svg")).toBeVisible();
  const press = async (node) => {
    if (info.project.use.hasTouch) await node.tap();
    else await node.click();
  };
  const read = (key) => page.locator(`[data-seq="${key}"]`);
  const edit = (id, value) => page.locator("#seq-" + id).fill(value);
  const choose = (name) =>
    press(
      page.locator(".experiment").getByRole("button", { name, exact: true }),
    );
  const values = async (a, total) => {
    await expect(read("term")).toHaveText(a);
    await expect(read("sum")).toHaveText(total);
  };
  return { press, read, edit, choose, values };
}

async function checkLayout(page) {
  const failure = await page.locator(".experiment").evaluate(async (root) => {
    await document.fonts.ready;
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const errors = [];
    if (document.documentElement.scrollWidth > innerWidth)
      errors.push("页面横向溢出");
    const boxes = root.querySelectorAll(
      ".readout, input[type=text], button, .coeff label, .seq-list span",
    );
    for (const el of boxes) {
      if (
        el.clientWidth > 0 &&
        (el.scrollWidth > el.clientWidth + 1 ||
          el.scrollHeight > el.clientHeight + 1)
      )
        errors.push(el.value || el.textContent);
    }
    const svg = root.querySelector(".seq-plot svg"),
      frame = svg.viewBox.baseVal;
    const labels = [...svg.querySelectorAll("text")].map((el) => ({
      text: el.textContent,
      r: el.getBBox(),
    }));
    for (const [i, { r, text }] of labels.entries()) {
      if (
        r.x < 0 ||
        r.y < 0 ||
        r.x + r.width > frame.width ||
        r.y + r.height > frame.height
      )
        errors.push("刻度越界 " + text);
      for (const b of labels.slice(i + 1)) {
        if (
          Math.min(r.x + r.width, b.r.x + b.r.width) > Math.max(r.x, b.r.x) &&
          Math.min(r.y + r.height, b.r.y + b.r.height) > Math.max(r.y, b.r.y)
        )
          errors.push("刻度重叠 " + text + " / " + b.text);
      }
    }
    return errors;
  });
  expect(failure).toEqual([]);
}

test("数列基础 · 等差、等比、精确分数与递推退化", async ({ page }, info) => {
  const { values, choose, read, edit } = await open(page, info);
  await values("11", "26");
  await expect(page.locator(".seq-plot .seq-mark")).toHaveCount(4);
  await expect(page.locator(".seq-plot path,.seq-plot polyline")).toHaveCount(
    0,
  );
  await choose("等比与递推");
  await values("24", "45");
  const q = page.getByRole("slider", { name: "公比 q滑块" });
  await q.fill("1");
  await values("3", "12");
  await expect(page.locator("#seq-step")).toHaveValue("1");
  await choose("公比 q变号");
  await values("−3", "0");
  await q.fill("0");
  await values("0", "3");
  await expect(page.locator("#seq-step")).toHaveAttribute(
    "aria-label",
    "乘数 q",
  );
  await expect(read("classification")).toContainText("不是等比数列");
  await edit("step", "1/3");
  expect(await q.evaluate((el) => el.valueAsNumber)).toBeCloseTo(1 / 3, 6);
  await values("1/9", "40/9");
  await expect(page.locator("#seq-step")).toHaveAttribute(
    "aria-label",
    "公比 q",
  );
  await choose("公比 q变号");
  await values("−1/9", "20/9");
  await edit("step", "1/0");
  await values("−1/9", "20/9");
  await expect(page.locator(".seq-panel .error")).toContainText("输入无效");
  await page.locator("#seq-step").press("Escape");
  await expect(page.locator("#seq-step")).toHaveValue("-1/3");
  await edit("first", "0");
  await values("0", "0");
  await expect(read("classification")).toContainText("首项为零");
  await expect(page.locator("#seq-step")).toHaveAttribute(
    "aria-label",
    "乘数 q",
  );
  await edit("count", "1");
  await expect(page.locator(".seq-player button:nth-child(2)")).toBeDisabled();
  await edit("count", "2.5");
  await expect(page.locator("#seq-count")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await choose("重置");
  await values("11", "26");
  await expect(page.locator(".seq-panel .error")).toBeEmpty();
});

test("数列基础 · 带正负号的分数上限完整输入，窄屏宽值不截断，越界仍拒绝", async ({
  page,
}, info) => {
  const { edit, values, read, choose } = await open(page, info);
  const { width, height } = page.viewportSize();
  const controls = page.locator(
    ".seq-fields input, .seq-fields button, .seq-target input, .seq-target button",
  );
  const sizes = () =>
    controls.evaluateAll((nodes) =>
      nodes.map((el) => {
        const { width, height } = el.getBoundingClientRect();
        return [width, height];
      }),
    );
  const field = (name) => page.locator("#seq-" + name);
  for (const viewport of [
    { width, height },
    { width: 320, height: 640 },
  ]) {
    await page.setViewportSize(viewport);
    await checkLayout(page);
    const before = await sizes();
    for (const sign of ["+", "-", "−"]) {
      const displayed = sign === "+" ? "" : "−";
      const bound = sign + "100000000/1000000",
        goal = sign + "1000000000000/1000000";
      await edit("first", bound);
      await edit("step", bound);
      await edit("target", goal);
      await expect(field("first")).toHaveValue(bound);
      await expect(field("step")).toHaveValue(bound);
      await expect(field("target")).toHaveValue(goal);
      await values(displayed + "400", displayed + "1000");
      await expect(read("answer")).toHaveText("d = " + displayed + "333300");
      await expect(
        page.getByRole("button", { name: "代入解一" }),
      ).toBeDisabled();
      await checkLayout(page);
      expect(await sizes()).toEqual(before);
    }
    await edit("target", "-1000000000001/1000000");
    await expect(field("target")).toHaveAttribute("aria-invalid", "true");
    await expect(read("answer")).toHaveText("暂不反求");
    await field("target").press("Escape");
    await expect(field("target")).toHaveValue("−1000000000000/1000000");
    await edit("first", "+100000001/1000000");
    await expect(field("first")).toHaveAttribute("aria-invalid", "true");
    await values("−400", "−1000");
    await field("first").press("Escape");
    await choose("首项 a₁变号");
    await expect(field("first")).toHaveValue("100");
    await choose("目标值变号");
    await expect(field("target")).toHaveValue("1000000");
    await choose("重置");
    await values("11", "26");
    expect(await sizes()).toEqual(before);
  }
});

test("数列基础 · 真正横拖选点、触摸点按、键盘切换与列表高亮双向联动", async ({
  page,
}, info) => {
  const { values, press, choose } = await open(page, info);
  const listScroll = () =>
    page.locator(".seq-list").evaluate((el) => el.scrollTop);
  expect(await listScroll()).toBe(0);
  await press(page.locator('[data-row="2"]'));
  await values("5", "7");
  await expect(page.locator('[data-index="2"]')).toHaveAttribute(
    "data-current",
    "true",
  );
  await positionBoard(page);
  const point = (i) =>
    page.locator(`.seq-plot [data-index="${i}"] .seq-mark`).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
  const a = await point(1),
    b = await point(4);
  if (info.project.use.hasTouch) await page.touchscreen.tap(a.x, a.y);
  else await page.mouse.click(a.x, a.y);
  await values("2", "2");
  expect(await listScroll()).toBe(0);
  const y = await page.evaluate(() => scrollY);
  await moveVertex(page, a, b.x - a.x, 0, info.project.name === "android");
  await values("11", "26");
  expect(await page.evaluate(() => scrollY)).toBe(y);
  expect(await listScroll()).toBe(0);
  await expect(page.locator('[data-row="4"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator(".seq-plot").press("ArrowLeft");
  await values("8", "15");
  await choose("柱状图");
  await expect(page.locator(".seq-plot .seq-bar")).toHaveCount(4);
  await values("8", "15");
  await expect(page.locator('[data-index="3"]')).toHaveAttribute(
    "data-current",
    "true",
  );
  await checkLayout(page);
});

test("数列基础 · 逐项生成、浮动累加、暂停续播、前后回看及退出清理", async ({
  page,
}, info) => {
  const { values, choose } = await open(page, info);
  await choose("累加图");
  await page.clock.install({ time: new Date("2027-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2027-01-01T00:01:00Z"));
  const control = (i) =>
    page
      .locator(".seq-player button")
      .nth(i)
      .evaluate((el) => el.click());
  const bars = page.locator(".seq-plot .seq-bar");
  await control(1);
  await values("2", "2");
  await expect(bars).toHaveCount(1);
  await page.clock.runFor(900);
  await values("5", "7");
  await expect(bars).toHaveCount(2);
  await control(1);
  await page.clock.runFor(2000);
  await values("5", "7");
  await expect(page.locator(".seq-player button").nth(1)).toHaveText("继续");
  await control(1);
  await page.clock.runFor(900);
  await values("8", "15");
  await control(0);
  await values("5", "7");
  await control(2);
  await values("8", "15");
  await control(3);
  await expect(bars).toHaveCount(4);
  await values("8", "15");
  await control(1);
  await page.clock.runFor(900);
  await values("11", "26");
  await expect(page.locator(".seq-player button").nth(1)).toHaveText("播放");
  await control(1);
  const old = await page.locator(".seq-board").elementHandle();
  await page.evaluate(() => {
    location.hash = "models";
  });
  await expect(page.locator(".seq-board")).toHaveCount(0);
  await page.clock.runFor(4000);
  expect(
    await old.evaluate((el) => el.querySelector("[data-seq=term]").textContent),
  ).toBe("2");
  await old.dispose();
  await page.evaluate(() => {
    location.hash = "sequences";
  });
  await values("11", "26");
});

test("数列基础 · 公比双解、根式、无解和求和系数为零时禁止误代入", async ({
  page,
}, info) => {
  const { values, choose, read, edit } = await open(page, info, "3");
  await expect(read("answer")).toHaveText("q = 3、−3");
  await choose("代入解二");
  await values("18", "14");
  await expect(page.locator("#seq-step")).toHaveValue("-3");
  await choose("代入解一");
  await values("18", "26");
  await edit("target", "4");
  await expect(read("answer")).toHaveText("q = √2、−√2");
  await expect(page.getByRole("button", { name: "代入解一" })).toBeDisabled();
  await edit("target", "-18");
  await expect(read("answer")).toHaveText("无解");
  await edit("target", "2");
  await edit("count", "1");
  await expect(read("answer")).toHaveText("无穷多解");
  await edit("count", "4");
  await edit("step", "-1");
  await choose("和求首项");
  await expect(read("answer")).toHaveText("无解");
  await edit("target", "0");
  await expect(read("answer")).toHaveText("无穷多解");
  await edit("step", "0");
  await expect(read("answer")).toHaveText("无解");
  await edit("target", "1/0");
  await expect(read("answer")).toHaveText("暂不反求");
  await expect(page.getByRole("button", { name: "代入解一" })).toBeDisabled();
  await page.locator("#seq-target").press("Escape");
  await expect(page.locator("#seq-target")).toHaveValue("0");
  await choose("重置");
  await edit("target", "26");
  await choose("和求首项");
  await expect(read("answer")).toHaveText("a₁ = 2");
});

test("数列基础 · 方法库、七道例题与自由实验室重复挂载", async ({
  page,
}, info) => {
  await page.goto("./#methods");
  const entry = page
    .locator(".lesson")
    .filter({ has: page.locator('a[href="#sequences?example=5"]') });
  await entry.locator("summary").click();
  await entry.locator("a").click();
  await expect(page.locator(".seq-plot svg")).toBeVisible();
  const total = page.locator('[data-seq="sum"]');
  await expect(total).toHaveText("11/48");
  await expect(page.locator(".lesson[open]")).toHaveCount(1);
  await expect(page.locator(".lesson[open] summary")).toContainText(
    "负分数公比",
  );
  for (const [i, expected] of [
    "245",
    "189",
    "26",
    "0",
    "11/48",
    "30",
    "3",
  ].entries()) {
    await page
      .locator(".seq-demos button")
      .nth(i)
      .evaluate((b) => b.click());
    await expect(total).toHaveText(expected);
    await expect(page.locator(".lesson").nth(i)).toHaveAttribute("open", "");
  }
  await page.goto("./#lab");
  const tab = page.getByRole("button", { name: "数列基础与动态数列实验室" });
  await tab.click();
  await expect(total).toHaveText("26");
  const load = page.locator(".seq-demos button").nth(6);
  if (info.project.use.hasTouch) await load.tap();
  else await load.click();
  await expect(page.locator(".seq-solution")).toContainText("每个分母不为零");
  await expect(total).toHaveText("3");
  await page.locator(".tabs button").first().click();
  await tab.click();
  await expect(total).toHaveText("26");
  await expect(page.locator(".seq-solution")).toBeHidden();
});

test("数列基础 · 320 像素、横竖屏与深浅主题下长分数和极端纵轴可读", async ({
  page,
}, info) => {
  const { edit, read } = await open(page, info, "5");
  const { width: w, height: h } = page.viewportSize();
  await edit("first", "-99999999/1000000");
  await edit("step", "-99999999/1000000");
  await edit("count", "32");
  await edit("target", "-999999999999/1000000");
  await expect(read("sum")).toHaveText(/^≈/);
  const exact = await read("exactTerm").textContent();
  expect(exact).toBe("a₃₂ = " + 99999999n ** 32n + "/" + 1000000n ** 32n);
  for (const [width, height] of [
    [w, h],
    [320, 640],
    [Math.max(h, w), Math.min(h, w)],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator("#theme").evaluate((el) => el.click());
    await checkLayout(page);
    await expect(read("exactTerm")).toHaveText(exact);
  }
  await edit("step", "-1/1000000");
  await checkLayout(page);
  await edit("count", "1");
  await expect(page.locator(".seq-plot .seq-mark")).toHaveCount(1);
  await checkLayout(page);
});
