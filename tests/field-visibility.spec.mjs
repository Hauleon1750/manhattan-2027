import { test, expect } from "@playwright/test";

// Resize the viewport while the field has focus. This checks responsiveness
// to lost space, not the native keyboard of a particular phone.
async function visibleField(input) {
  return input.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = viewport.offsetTop;
    const x = rect.left + rect.width / 2,
      y = rect.top + rect.height / 2;
    return (
      document.activeElement === el &&
      rect.top >= top &&
      rect.bottom <= top + viewport.height &&
      document.elementFromPoint(x, y) === el &&
      document.documentElement.scrollWidth <= innerWidth
    );
  });
}

test("手机编辑 · 输入时可视区域变矮再还原，输入框始终可见并且可继续编辑", async ({
  page,
}, info) => {
  const width = info.project.name === "android" ? 360 : 375;
  const height = width === 360 ? 800 : 812;
  for (const [id, selector] of [
    ["curve", "#num-a"],
    ["sequences", "#seq-first"],
    ["spatial", ".sv-fields input[type=text]"],
    ["methods", "input[type=search]"],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("./#" + id);
    const field = page.locator(selector).first();
    await field.evaluate((el) => {
      const r = el.getBoundingClientRect();
      scrollBy(0, r.top + r.height / 2 - innerHeight * 0.735);
    });
    if (info.project.use.hasTouch) await field.tap();
    else await field.click();
    await expect
      .poll(() => visibleField(field), { message: id + " · 初次定位" })
      .toBe(true);
    await page.setViewportSize({ width, height: Math.floor(height * 0.55) });
    await expect
      .poll(() => visibleField(field), { message: id + " · 高度缩小" })
      .toBe(true);
    const y = await page.evaluate(() => scrollY);
    const text = id === "methods" ? "导数" : "-0.125";
    await field.selectText();
    await page.keyboard.insertText(text);
    await expect(field).toHaveValue(text);
    await expect(field).not.toHaveAttribute("aria-invalid", "true");
    await expect
      .poll(() => visibleField(field), { message: id + " · 输入后" })
      .toBe(true);
    expect(await page.evaluate(() => scrollY)).toBe(y);
    await page.setViewportSize({ width, height });
    await expect
      .poll(() => visibleField(field), { message: id + " · 恢复高度" })
      .toBe(true);
    await field.blur();
  }
});
