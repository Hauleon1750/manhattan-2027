import { test, expect } from "@playwright/test";

const errors = new WeakMap();
test.beforeEach(({ page }) => {
  const list = [];
  page.on("pageerror", (e) => list.push(e.message));
  errors.set(page, list);
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));

// Actual pointer input is continuous when step="any". A thumb move must
// change the point without quantizing a radical before the gesture starts.
test("统一操作 · 精确定位 √2 后连续拖动观察点，保留同步并恢复十分位刻度", async ({
  page,
}) => {
  await page.goto("./#extrema");
  await page.locator("#num-a").fill("2");
  await page.locator(".ex-locate").click();
  const field = page.locator("#num-x"),
    range = page.getByRole("slider", { name: "观察点 x滑块" });
  await expect(field).toHaveValue("√2");
  expect(Number(await range.inputValue())).toBeCloseTo(Math.SQRT2, 12);
  await expect(page.locator('[data-ex="slope"]').first()).toHaveText("= 0");
  await range.evaluate((el) => {
    const b = el.getBoundingClientRect();
    scrollBy(
      0,
      b.top + b.height / 2 - innerHeight * (innerWidth <= 620 ? 0.72 : 0.5),
    );
  });
  const box = await range.boundingBox();
  const y = box.y + box.height / 2;
  const states = new Set();
  await page.mouse.move(box.x + box.width * 0.4, y);
  await page.mouse.down();
  try {
    for (const t of [0.3, 0.48, 0.61, 0.85]) {
      await page.mouse.move(box.x + box.width * t, y);
      const n = Number(await range.inputValue());
      expect(Number.isInteger(n * 10)).toBe(true);
      expect(await field.inputValue()).toBe(String(n));
      states.add(n);
    }
  } finally {
    await page.mouse.up();
  }
  expect(states.size).toBe(4);
  await expect(range).toHaveAttribute("step", "0.1");
  await expect(page.locator('[data-ex="slope"]').first()).not.toHaveText("= 0");
});

test("统一操作 · π 与分数可变号或撤销，移动后方向键逐格调整", async ({
  page,
}) => {
  for (const [id, selector, token] of [
    ["sine", "#num-φ", "π/3"],
    ["sequences", "#seq-first", "1/3"],
    ["sums", "#sum-x", "1/3"],
  ]) {
    await page.goto("./#" + id);
    const field = page.locator(selector);
    const row = field.locator("..");
    const range = row.locator('input[type="range"]');
    await field.fill(token);
    const exact = await range.inputValue();
    expect(Number(exact)).toBeCloseTo(id === "sine" ? Math.PI / 3 : 1 / 3, 12);
    await row.locator("button").click();
    await expect(field).toHaveValue("-" + token);
    await field.fill("1/0");
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await field.press("Escape");
    await expect(field).toHaveValue("-" + token);
    await expect(range).toHaveValue("-" + exact);
    await range.evaluate((el) => {
      el.value = "1.83456789";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(await field.inputValue()).toBe("1.8");
    expect(await range.getAttribute("step")).toBe("0.1");
    await range.press("ArrowLeft");
    await expect(field).toHaveValue("1.7");
    await range.press("ArrowRight");
    await expect(range).toHaveValue("1.8");
    await expect(field).toHaveValue("1.8");
  }
});

test("统一操作 · 指数底数用键盘双向越过禁值，六位小数的步长不丢失", async ({
  page,
}) => {
  await page.goto("./#exp-log");
  const field = page.locator("#num-a"),
    range = page.locator('.exp-log-panel input[type="range"]');
  for (const [start, end] of [
    ["0.99", "1.01"],
    ["0.999999", "1.000001"],
  ]) {
    await field.fill(start);
    await range.press("ArrowRight");
    await expect(field).toHaveValue(end);
    await expect(page.locator(".power-base")).toHaveText(end);
    await range.press("ArrowLeft");
    await expect(field).toHaveValue(start);
    await expect(range).toHaveValue(start);
    await expect(page.locator(".log-base")).toHaveText(start);
  }
});

// insertText goes through the browser's editing pipeline, including any
// native length limit. A scripted assignment would miss silent truncation.
async function insert(page, selector, raw) {
  const field = page.locator(selector);
  await field.selectText();
  await page.keyboard.insertText(raw);
  await expect(field).toHaveValue(raw);
  return field;
}

test("完整输入 · 长分数的分母必须完整，反求目标和原图都按原值计算", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./#sequences");
  const value = "−10000000 / 1000000";
  const first = await insert(page, "#seq-first", value);
  await expect(first.locator("..").getByRole("slider")).toHaveValue("-10");
  await expect(page.locator("[data-seq=term]")).toHaveText("−1");
  await expect(page.locator("[data-seq=sum]")).toHaveText("−22");
  const goal = await insert(page, "#seq-target", "−100000000000 / 1000000");
  await expect(page.locator("[data-seq=answer]")).toHaveText("d = −33330");
  await insert(page, "#seq-target", "−100000000000 / 10000001");
  await expect(goal).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("[data-seq=answer]")).toHaveText("暂不反求");
  await goal.press("Escape");
  await expect(goal).toHaveValue("−100000000000 / 1000000");
  const count = await insert(page, "#seq-count", "10.5");
  await expect(count).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("[data-seq=sum]")).toHaveText("−22");
});

test("完整输入 · 错位相减不把 10.5 项截成 10 项，错误输入不改图", async ({
  page,
}) => {
  await page.goto("./#sums");
  const answer = page.locator("[data-sum=answer]");
  const count = await insert(page, "#sum-n", "10.5");
  await expect(count).toHaveAttribute("aria-invalid", "true");
  await expect(answer).toHaveText("49");
  await count.press("Escape");
  await expect(count).toHaveValue("4");
  const x = await insert(page, "#sum-x", "−10000000 / 1000000");
  await expect(x.locator("..").getByRole("slider")).toHaveValue("-10");
  await expect(answer).toHaveText("−490");
  await insert(page, "#sum-x", "+100000000/10000001");
  await expect(x).toHaveAttribute("aria-invalid", "true");
  await expect(answer).toHaveText("−490");
});

test("完整输入 · 长小数末尾超精度时拒绝整串，禁止按合法前缀出结果", async ({
  page,
}) => {
  for (const [route, selector, text] of [
    ["curve", "#num-a", "000000000001.1234567"],
    ["triangle", "#tri-field-0", "00000001.1234567"],
  ]) {
    await page.goto("./#" + route);
    const field = await insert(page, selector, text);
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await field.press("Escape");
    await expect(field).not.toHaveAttribute("aria-invalid", "true");
  }
});

test("单位圆 · 极点两侧的弧度与角度往返，跨周回填不会变成正切无定义", async ({
  page,
}) => {
  await page.goto("./#trig");
  const tap = (name) => page.getByRole("button", { name, exact: true }).click();
  await tap("弧度制");
  for (const [raw, quadrant, sign] of [
    ["179.999999999π/360", "第一象限", "正切为正"],
    ["180.000000001π/360", "第二象限", "正切为负"],
  ]) {
    const field = await insert(page, "#num-θ", raw);
    const tan = page.locator(".tan b");
    const expected = await tan.textContent();
    expect(expected).not.toMatch(/无定义|Infinity|NaN/);
    for (const name of ["加一周", "减一周", "角度制", "弧度制"]) {
      await tap(name);
      await expect(tan).toHaveText(expected);
      await expect(page.locator(".location")).toHaveText(quadrant);
      await expect(page.locator(".signs")).toContainText(sign);
      if (name !== "角度制") {
        const written = await field.inputValue();
        await field.fill("π/2");
        await expect(tan).toHaveText("无定义");
        await field.fill(written);
        await expect(tan).toHaveText(expected);
      }
    }
  }
  const long = "-7199.999999999pi/360";
  const field = await insert(page, "#num-θ", long);
  await expect(field).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.locator(".location")).toHaveText("第一象限");
  await insert(page, "#num-θ", long + "x");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator(".location")).toHaveText("第一象限");
});

test("统一操作 · 拖动符号初值时保持量程和刻度配置，松手后方向键精确走一格", async ({
  page,
}) => {
  for (const [model, selector, token, value] of [
    ["sine", "#num-φ", "π/2", Math.PI / 2],
    ["sequences", "#seq-first", "1/3", 1 / 3],
    ["sums", "#sum-x", "-1/3", -1 / 3],
  ]) {
    await page.goto("./#" + model);
    const field = page.locator(selector);
    if (model !== "sine") await field.fill(token);
    const slider = field.locator("..").getByRole("slider");
    await expect(field).toHaveValue(token);
    await expect(slider).toHaveAttribute("step", "any");
    expect(Number(await slider.inputValue())).toBeCloseTo(value, 12);
    await slider.evaluate((el) => {
      const box = el.getBoundingClientRect();
      scrollBy(
        0,
        box.top +
          box.height / 2 -
          innerHeight * (innerWidth <= 620 ? 0.72 : 0.5),
      );
    });
    const config = () => slider.evaluate((el) => [el.min, el.max, el.step]);
    const before = await config();
    const { x, y, width, height } = await slider.boundingBox();
    const move = (fraction) =>
      page.mouse.move(x + width * fraction, y + height / 2);
    const values = new Set();
    await move(0.2);
    await page.mouse.down();
    try {
      for (const t of [0.3, 0.45, 0.67, 0.79]) {
        await move(t);
        expect(await config(), model).toEqual(before);
        const n = Number(await slider.inputValue());
        expect(Number.isInteger(n * 10)).toBe(true);
        await expect(field).toHaveValue(String(n));
        values.add(n);
      }
    } finally {
      await page.mouse.up();
    }
    expect(values.size).toBe(4);
    expect(await config()).toEqual([before[0], before[1], "0.1"]);
    const last = [...values].at(-1);
    await expect(slider).toHaveValue(String(last));
    await slider.press("ArrowRight");
    const next = String((last * 10 + 1) / 10);
    await expect(slider).toHaveValue(next);
    await expect(field).toHaveValue(next);
  }
});
