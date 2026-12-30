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
