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
  await page.goto("./#sums" + (example ? "?example=" + example : ""));
  const plot = page.locator(".sum-plot");
  await expect(plot.locator("svg")).toBeVisible();
  const press = async (node) => {
    if (info.project.use.hasTouch) await node.tap();
    else await node.click();
  };
  const read = (key) => page.locator(`[data-sum="${key}"]`);
  const edit = (id, value) => page.locator("#sum-" + id).fill(String(value));
  const choose = (name) =>
    press(
      page.locator(".experiment").getByRole("button", { name, exact: true }),
    );
  const cell = (row, col) => plot.locator(`[data-cell="${row}-${col}"]`);
  const term = (index) =>
    page.locator(`.sum-list button[data-term="${index}"]`);
  return { press, read, edit, choose, cell, term, plot };
}

test("求和与递推 · 错位时整行右移一格，可在平移中暂停续播，再逐列相减", async ({
  page,
}, info) => {
  const { read, choose, cell, plot, edit } = await open(page, info);
  await expect(read("answer")).toHaveText("49");
  await expect(plot.locator('[data-row="1"]')).toHaveCount(0);
  await choose("下一步");
  await expect(cell(1, 1)).toHaveText("X₁");
  // Pause via the actual playback control as soon as the animation is mounted.
  // The browser's compositor runs independently of fake timer implementations.
  const slide = await plot.evaluate(async (el) => {
    const button = document.querySelector(".sum-player button:nth-child(2)");
    const col = (id) => el.querySelector('[data-cell="' + id + '"]');
    const x = (id) => Number(col(id).dataset.x);
    const before = x("1-1"),
      pitch = x("0-2") - x("0-1");
    const animation = await new Promise((resolve) => {
      const obs = new MutationObserver(() => {
        const lower = el.querySelector(".sum-shift");
        if (!lower) return;
        obs.disconnect();
        button.click();
        resolve(lower.getAnimations()[0]);
      });
      obs.observe(el, { childList: true });
      button.click();
    });
    if (!animation) throw Error("未运行错位动画");
    await animation.ready;
    const frames = animation.effect
      .getKeyframes()
      .map((k) => new DOMMatrix(k.transform).e);
    const paused = animation.playState,
      label = button.textContent,
      t = animation.currentTime;
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const frozen = t === animation.currentTime;
    button.click();
    await animation.finished;
    const after = x("1-2");
    button.click();
    return { paused, label, frames, pitch, before, after, frozen };
  });
  expect(slide.paused).toBe("paused");
  expect(slide.label).toBe("继续");
  expect(slide.frozen).toBe(true);
  expect(slide.frames[0]).toBeCloseTo(-slide.pitch, 3);
  expect(slide.frames[1]).toBe(0);
  expect(slide.after - slide.before).toBeCloseTo(slide.pitch, 6);
  await expect(cell(1, 2)).toHaveText("X₁");
  await edit("progress", 6);
  await expect(cell(0, 3)).toHaveText("3X₂");
  await expect(cell(1, 3)).toHaveText("2X₂");
  await expect(cell(2, 3)).toHaveText("X₂");
  await expect(cell(2, 4)).toHaveCount(0);
  await expect(read("equation")).toHaveText("3X₂ − 2X₂ = X₂");
  await edit("progress", 8);
  await expect(cell(2, 5)).toHaveText("−4X₄");
  await choose("上一步");
  await expect(cell(2, 5)).toHaveCount(0);
  await choose("回到首步");
  await expect(read("position")).toHaveText("1/11 步");
});

test("求和与递推 · 裂项先高亮再消去，原分母为零时清空推导，累乘末分子允许为零", async ({
  page,
}, info) => {
  const { read, edit, choose, cell, plot } = await open(page, info, "2");
  await expect(read("answer")).toHaveText("5");
  await edit("progress", 4);
  await expect(cell(0, 2)).toHaveText("U₂");
  await expect(cell(1, 2)).toHaveText("−U₂");
  await expect(plot.locator('[data-tone="hot"]')).toHaveCount(2);
  await expect(plot.locator(".sum-cross")).toHaveCount(0);
  await choose("下一步");
  await expect(plot.locator(".sum-cross")).toHaveCount(2);
  await expect(cell(2, 2)).toHaveText("0");
  await choose("上一步");
  await expect(plot.locator(".sum-cross")).toHaveCount(0);
  await edit("x", "0");
  await edit("y", "-3");
  await expect(read("answer")).toHaveText("无定义");
  await expect(read("detail")).toContainText("第 2 项");
  await expect(page.locator(".sum-list button:visible")).toHaveCount(0);
  await expect(plot.locator("[data-cell],.sum-point")).toHaveCount(0);
  await expect(page.locator("#sum-progress")).toBeDisabled();
  await expect(page.locator(".sum-player button").nth(1)).toBeDisabled();
  await choose("完整推导");
  await expect(page.locator(".sum-document ol li")).toHaveCount(1);
  await expect(page.locator(".sum-document")).toContainText("不能先约分");
  await choose("关闭");
  await edit("n", 1);
  await expect(read("answer")).toHaveText("0");
  await expect(page.locator("#sum-progress")).toBeEnabled();
  await choose("累乘法");
  await edit("y", "-4");
  await expect(read("detail")).toContainText("第 5 项");
  await edit("n", 4);
  await expect(read("answer")).toHaveText("0");
  await edit("progress", 3);
  await expect(cell(0, 1)).toHaveText("v₂");
  await expect(cell(1, 2)).toHaveText("v₂");
  for (const el of [cell(0, 1), cell(1, 2)])
    await expect(el).toHaveAttribute("data-tone", "hot");
  await edit("n", 1);
  await edit("y", -1);
  await expect(read("answer")).toHaveText("3");
  await expect(read("detail")).toContainText("零次递推");
});

test("求和与递推 · 倒序首尾配对、点击公式列、横拖散点与表格双向定位", async ({
  page,
}, info) => {
  const { read, edit, cell, term, plot, press } = await open(page, info, "4");
  await edit("progress", 3);
  await expect(cell(0, 1)).toHaveText("a₁");
  await expect(cell(1, 1)).toHaveText("a₅");
  await expect(plot.locator('[data-point="pair"]')).toHaveAttribute(
    "data-index",
    "5",
  );
  await expect(read("answer")).toHaveText("20");
  await press(term(2));
  await expect(read("equation")).toHaveText("a₂ + a₄ = T");
  await expect(read("selected")).toHaveText("1");
  await positionBoard(page);
  const center = (locator) =>
    locator.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
  const tap = async (p) =>
    info.project.use.hasTouch
      ? page.touchscreen.tap(p.x, p.y)
      : page.mouse.click(p.x, p.y);
  await tap(await center(cell(1, 3)));
  await expect(read("detail")).toContainText("中间项");
  await expect(term(3)).toHaveAttribute("aria-pressed", "true");
  const point = (k) => center(plot.locator(`[data-index="${k}"] .sum-point`));
  const a = await point(1),
    b = await point(5);
  await tap(a);
  await expect(read("selected")).toHaveText("−2");
  const y = await page.evaluate(() => scrollY);
  await moveVertex(page, a, b.x - a.x, 0, info.project.name === "android");
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await expect(term(5)).toHaveAttribute("aria-pressed", "true");
  await expect(read("selected")).toHaveText("10");
  await expect(plot.locator('[data-point="pair"]')).toHaveAttribute(
    "data-index",
    "1",
  );
  await plot.press("ArrowLeft");
  await expect(term(4)).toHaveAttribute("aria-pressed", "true");
  await plot.press("Home");
  await expect(read("selected")).toHaveText("−2");
  await plot.press("End");
  await expect(read("selected")).toHaveText("10");
});

test("求和与递推 · 精确分数、符号与滑块，乘数零、一、负数和全零构造", async ({
  page,
}, info) => {
  const { read, edit, choose, term } = await open(page, info);
  const slider = page.locator(".sum-fields input[type=range]").nth(1);
  await slider.fill("1");
  await expect(page.locator("#sum-y")).toHaveValue("1");
  await expect(read("answer")).toHaveText("10");
  await edit("progress", 10);
  await expect(read("detail")).toContainText("不能除以零");
  await choose("倍数 q变号");
  await expect(read("answer")).toHaveText("−2");
  await slider.fill("0");
  await expect(read("answer")).toHaveText("1");
  await expect(read("closed")).toHaveText("Sₖ = c");
  await edit("y", "1/3");
  expect(await slider.evaluate((el) => el.valueAsNumber)).toBeCloseTo(1 / 3, 6);
  await expect(read("answer")).toHaveText("58/27");
  await choose("倍数 q变号");
  await expect(page.locator("#sum-y")).toHaveValue("-1/3");
  await expect(read("answer")).toHaveText("14/27");
  await edit("y", "1/0");
  await expect(page.locator(".sum-panel .error")).toContainText("输入无效");
  await expect(read("answer")).toHaveText("14/27");
  await page.locator("#sum-y").press("Escape");
  await expect(page.locator("#sum-y")).toHaveValue("-1/3");
  await edit("n", 17);
  await expect(page.locator("#sum-n")).toHaveAttribute("aria-invalid", "true");
  await choose("构造新数列法");
  await expect(page.locator(".sum-panel .error")).toBeEmpty();
  await expect(read("answer")).toHaveText("33/8");
  await expect(term(5).locator("span")).toHaveText(["5", "33/8", "33/8"]);
  await edit("x", 4);
  await edit("progress", 4);
  await expect(read("detail")).toContainText("全零列");
  await expect(read("answer")).toHaveText("4");
  await edit("y", 0);
  await expect(read("answer")).toHaveText("2");
  await expect(read("closed")).toContainText("k ≥ 2");
  await edit("y", 1);
  await expect(read("answer")).toHaveText("12");
  await expect(read("closed")).toContainText("2(k − 1)");
  await choose("重置");
  await expect(read("answer")).toHaveText("49");
  await expect(read("position")).toHaveText("1/11 步");
  for (const sign of ["-", "+"]) {
    await edit("x", sign + "100000000/1000000");
    await expect(page.locator("#sum-x")).toHaveValue(
      sign + "100000000/1000000",
    );
    await expect(read("answer")).toHaveText(sign === "-" ? "−4900" : "4900");
    await checkLayout(page);
  }
});

test("求和与递推 · 首项与后续差分分开，完整推导列出全部下标且能跳回步骤", async ({
  page,
}, info) => {
  const { read, edit, choose, term, press } = await open(page, info, "8");
  await expect(term(1).locator("span")).toHaveText(["1", "7", "7"]);
  await expect(term(2).locator("span")).toHaveText(["2", "6", "6"]);
  await expect(read("answer")).toHaveText("14");
  await edit("n", 16);
  await expect(read("answer")).toHaveText("62");
  await choose("完整推导");
  const dialog = page.locator(".sum-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("ol li")).toHaveCount(20);
  await expect(dialog.locator("tbody tr")).toHaveCount(16);
  await expect(dialog.locator("tbody tr").first().locator("td")).toHaveText([
    "S₁",
    "0",
    "a₁",
  ]);
  await expect(dialog.locator("tbody tr").last().locator("td")).toHaveText([
    "S₁₆",
    "S₁₅",
    "a₁₆",
  ]);
  await expect(dialog).toContainText("所求 a₁₆ = 62");
  await expect(dialog).toContainText("n ≥ 2");
  await expect(dialog).toContainText("n = 1");
  await press(dialog.getByRole("button", { name: "相减取第 15 项" }));
  await expect(dialog).toBeHidden();
  await expect(page.locator("#sum-progress")).toHaveValue("17");
  await expect(term(15)).toHaveAttribute("aria-pressed", "true");
  await expect(read("selected")).toHaveText("58");
  await edit("n", 1);
  await expect(read("answer")).toHaveText("7");
  await edit("y", 0);
  await expect(read("answer")).toHaveText("2");
  await expect(read("closed")).toHaveText("aₖ = p(2k − 1)");
  await choose("完整推导");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("求和与递推 · 暂停保留剩余时间，修改题设或退出停止，结尾可以重播", async ({
  page,
}, info) => {
  const { read } = await open(page, info, "5");
  await page.clock.install({ time: new Date("2027-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2027-01-01T00:01:00Z"));
  const controls = page.locator(".sum-player button");
  const click = (i) => controls.nth(i).evaluate((b) => b.click());
  const play = () => click(1);
  await play();
  await page.clock.runFor(600);
  await play();
  await expect(controls.nth(1)).toHaveText("继续");
  await page.clock.runFor(3600);
  await expect(read("position")).toHaveText("1/10 步");
  await play();
  await page.clock.runFor(1199);
  await expect(read("position")).toHaveText("1/10 步");
  await page.clock.runFor(1);
  await expect(read("position")).toHaveText("2/10 步");
  await page.clock.runFor(1800);
  await expect(read("equation")).toHaveText("a₂ 与 −a₂");
  await page.clock.runFor(1800);
  await expect(page.locator(".sum-plot .sum-cross")).toHaveCount(2);
  await click(3);
  await page.clock.runFor(3600);
  await expect(read("position")).toHaveText("4/10 步");
  await page.locator(".sum-dialog-bar button").evaluate((el) => el.click());
  await play();
  await page.locator("#sum-n").evaluate((el) => {
    el.value = "2";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.clock.runFor(3600);
  await expect(read("position")).toHaveText("1/4 步");
  await play();
  await page.clock.runFor(5400);
  await expect(controls.nth(1)).toHaveText("重播");
  await expect(read("equation")).toHaveText("a₂ = 5");
  await play();
  await expect(read("position")).toHaveText("1/4 步");
  const old = await read("position").elementHandle();
  await page.evaluate(() => {
    location.hash = "models";
  });
  await expect(page.locator(".sum-board")).toHaveCount(0);
  await page.clock.runFor(4000);
  expect(await old.textContent()).toBe("1/4 步");
  await old.dispose();
  await page.evaluate(() => {
    location.hash = "sums";
  });
  await expect(read("answer")).toHaveText("49");
});

test("求和与递推 · 八道题与八项选法可载入，方法库和自由实验室互通", async ({
  page,
}, info) => {
  await page.goto("./#methods");
  const link = page
    .locator(".lesson")
    .filter({ has: page.locator('a[href="#sums?example=7"]') });
  await link.locator("summary").click();
  await link.locator("a").click();
  const answer = page.locator('[data-sum="answer"]');
  await expect(answer).toHaveText("33/8");
  await expect(page.locator(".lesson[open] summary")).toContainText(
    "找不变的数",
  );
  const answers = ["140", "5", "49", "20", "26", "8", "33/8", "14"];
  for (const [i, want] of answers.entries()) {
    await page
      .locator(".sum-demos button")
      .nth(i)
      .evaluate((b) => b.click());
    await expect(answer).toHaveText(want);
    await expect(page.locator(".lesson").nth(i)).toHaveAttribute("open", "");
    await expect(page.locator(".sum-methods button").nth(i)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const table = await page
      .locator(".sum-list button:visible")
      .evaluateAll((rows) =>
        rows.map((row) => [
          row.children[1].textContent,
          row.children[2].textContent,
        ]),
      );
    expect(table.length).toBeGreaterThan(1);
    for (const [direct, formula] of table) expect(direct).toEqual(formula);
    expect(table.at(-1)[0]).toBe(want);
  }
  await expect(page.locator(".sum-guide details")).toHaveCount(8);
  const note = page.locator(".sum-guide details").first();
  await note.locator("summary").click();
  await note.locator("button").click();
  await expect(answer).toHaveText("140");
  await page.locator(".sum-panel .seq-related").click();
  await expect(page.locator(".seq-plot svg")).toBeVisible();
  await page.goto("./#lab");
  const tab = page.getByRole("button", { name: "数列求和与递推实验室" });
  await tab.click();
  await expect(answer).toHaveText("49");
  const demo = page.locator(".sum-demos button").last();
  if (info.project.use.hasTouch) await demo.tap();
  else await demo.click();
  await expect(answer).toHaveText("14");
  await expect(page.locator(".sum-solution")).toContainText("空和 S₀");
  await page.locator(".tabs button").first().click();
  await tab.click();
  await expect(answer).toHaveText("49");
  await expect(page.locator(".sum-solution")).toBeHidden();
});

async function checkLayout(page) {
  const issues = await page.locator(".experiment").evaluate(async (root) => {
    await document.fonts.ready;
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const errors = [];
    if (document.documentElement.scrollWidth > innerWidth)
      errors.push("页面横向溢出");
    const boxes = root.querySelectorAll(
      ".readout,input[type=text],button,.coeff label,.sum-list span",
    );
    for (const el of boxes) {
      if (
        el.clientWidth > 0 &&
        (el.scrollWidth > el.clientWidth + 1 ||
          el.scrollHeight > el.clientHeight + 1)
      )
        errors.push(el.value || el.textContent);
    }
    const svg = root.querySelector(".sum-plot svg"),
      view = svg.viewBox.baseVal;
    const labels = [...svg.querySelectorAll("text")].map((el) => ({
      s: el.textContent,
      r: el.getBBox(),
      tile: el.closest("[data-cell]")?.querySelector("rect")?.getBBox(),
    }));
    for (const [i, { s, r, tile }] of labels.entries()) {
      if (
        r.x < 0 ||
        r.y < 0 ||
        r.x + r.width > view.width ||
        r.y + r.height > view.height
      )
        errors.push("超出图板 " + s);
      if (
        tile &&
        (r.x < tile.x ||
          r.y < tile.y ||
          r.x + r.width > tile.x + tile.width ||
          r.y + r.height > tile.y + tile.height)
      )
        errors.push("超出公式格 " + s);
      for (const b of labels.slice(i + 1))
        if (
          Math.min(r.x + r.width, b.r.x + b.r.width) > Math.max(r.x, b.r.x) &&
          Math.min(r.y + r.height, b.r.y + b.r.height) > Math.max(r.y, b.r.y)
        )
          errors.push("标注重叠 " + s + " / " + b.s);
    }
    return errors;
  });
  expect(issues).toEqual([]);
}

test("求和与递推 · 320 像素、横竖屏与深浅主题下长分数、双位列号和完整推导", async ({
  page,
}, info) => {
  const { edit, read, plot, choose } = await open(page, info);
  const { width: w, height: h } = page.viewportSize();
  await edit("x", "-99999999/1000000");
  await edit("y", "-99999999/1000000");
  await edit("n", 16);
  await expect(read("answer")).toHaveText(/^≈/);
  const last = "a₁₆ = " + 99999999n ** 16n + "/" + 1000000n ** 16n / 16n;
  for (const [width, height] of [
    [w, h],
    [320, 640],
    [Math.max(h, w), Math.min(h, w)],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator("#theme").evaluate((el) => el.click());
    await edit("progress", 14);
    await checkLayout(page);
    if (width === 320) await expect(read("window")).toHaveText(/10–12\/17/);
    await plot.press("End");
    await expect(read("exactTerm")).toHaveText(last);
    await checkLayout(page);
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await choose("完整推导");
  const modal = page.locator(".sum-dialog");
  await expect(modal.locator("tbody tr")).toHaveCount(17);
  await expect(modal).toContainText(await read("exactAnswer").textContent());
  expect(await modal.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await choose("关闭");
  await edit("y", "-1/1000000");
  await edit("progress", 19);
  await checkLayout(page);
  await edit("n", 1);
  await expect(plot.locator(".sum-point")).toHaveCount(1);
  await checkLayout(page);
});

test("求和与递推 · 宽数字字体下两位步数、八字标题和列号同屏可读", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const { read, edit } = await open(page, info);
  const strip = page.locator(".sum-position");
  const widths = async () =>
    strip.evaluate(async (node) => {
      await document.fonts.ready;
      return [...node.children].map((box) => ({
        text: box.textContent,
        width: box.clientWidth,
        height: box.clientHeight,
        overflow: Math.max(
          box.scrollWidth - box.clientWidth,
          box.scrollHeight - box.clientHeight,
        ),
      }));
    });
  for (const family of ['"DejaVu Serif", serif', "monospace"]) {
    await strip.evaluate(
      (el, font) => el.style.setProperty("--serif", font),
      family,
    );
    await edit("n", 16);
    await edit("progress", 14);
    await expect(read("position")).toHaveText("14/23 步");
    await expect(read("window")).toHaveText("列10–12/17");
    const first = await widths();
    await edit("progress", 3);
    await expect(read("title")).toHaveText("将第二行右移一列");
    const second = await widths();
    expect(
      [first, second].flat().filter((r) => r.overflow > 1),
      family,
    ).toEqual([]);
    const sizes = (list) => list.map(({ width, height }) => [width, height]);
    expect(sizes(second)).toEqual(sizes(first));
  }
});
