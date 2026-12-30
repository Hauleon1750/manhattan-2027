import { test, expect } from "@playwright/test";

test("图板刻度 · 函数探针、原点、正弦五点与横纵轴文字保持可读", async ({
  page,
}) => {
  test.slow();
  for (const id of ["inequality", "properties", "sine"]) {
    await page.goto("./#" + id);
    const graph = page.locator(".experiment .plot svg");
    await expect(graph).toBeVisible();
    for (const [width, height] of [
      [320, 640],
      [360, 800],
      [375, 812],
      [390, 844],
      [412, 915],
      [430, 932],
      [768, 1024],
      [1024, 768],
      [1440, 900],
      [812, 375],
      [800, 360],
    ]) {
      await page.setViewportSize({ width, height });
      const issues = await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        );
        // The resize observer may replace the SVG between frames.
        const current = document.querySelector(".experiment .plot svg");
        const frame = current.getBoundingClientRect();
        const boxes = Array.from(current.querySelectorAll("text"), (t) => ({
          label: t.textContent,
          rect: t.getBoundingClientRect(),
        }));
        const errors = [];
        if (boxes.length < 3) errors.push("缺少坐标标记");
        for (const [i, { label, rect }] of boxes.entries()) {
          if (
            !rect.height ||
            !rect.width ||
            rect.left < frame.left ||
            rect.top < frame.top ||
            rect.bottom > frame.bottom ||
            rect.right > frame.right
          )
            errors.push(label + " 离开图框");
          for (const { label: other, rect: b } of boxes.slice(i + 1)) {
            if (
              rect.left < b.right &&
              rect.right > b.left &&
              rect.top < b.bottom &&
              rect.bottom > b.top
            )
              errors.push([label, other]);
          }
        }
        return errors;
      });
      expect(issues, id + " " + width + "×" + height).toEqual([]);
    }
  }
});
