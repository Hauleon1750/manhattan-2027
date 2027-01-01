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

test("手机横屏 · 转屏后复核实际刻度字号、刻度间隔和图板边界", async ({
  page,
}) => {
  test.slow();
  for (const id of ["sine", "transform", "properties", "exp-log", "trig"]) {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("./#" + id);
    await expect(page.locator(".experiment .plot svg")).toBeVisible();
    for (const [width, height] of [
      [800, 360],
      [812, 375],
      [667, 375],
      [915, 412],
    ]) {
      await page.setViewportSize({ width, height });
      // Wait for watchPlot's resize observer to replace the portrait SVG.
      // Reading earlier measures the old viewBox inside the new CSS frame.
      await page.waitForFunction(
        ([w, h]) => {
          const plot = document.querySelector(".experiment .plot");
          return (
            innerWidth === w &&
            innerHeight === h &&
            plot.querySelector("svg").viewBox.baseVal.width ===
              Math.max(260, plot.clientWidth)
          );
        },
        [width, height],
      );
      const result = await page
        .locator(".experiment .board")
        .evaluate(async (board) => {
          await document.fonts.ready;
          board.scrollIntoView({ block: "start" });
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
          const svg = board.querySelector(".plot svg");
          const marks = [...svg.querySelectorAll("text")];
          const sizes = marks.map((node) => {
            const m = node.getScreenCTM();
            return (
              parseFloat(getComputedStyle(node).fontSize) * Math.hypot(m.c, m.d)
            );
          });
          const frame = svg.getBoundingClientRect();
          const rects = marks.map((node) => node.getBoundingClientRect());
          return {
            minSize: Math.min(...sizes),
            count: marks.length,
            bottom: board.getBoundingClientRect().bottom,
            outside: rects.filter(
              (r) =>
                r.left < frame.left ||
                r.top < frame.top ||
                r.right > frame.right ||
                r.bottom > frame.bottom,
            ).length,
            overlaps: rects.filter((a, i) =>
              rects
                .slice(i + 1)
                .some(
                  (b) =>
                    a.left < b.right &&
                    a.right > b.left &&
                    a.top < b.bottom &&
                    a.bottom > b.top,
                ),
            ).length,
          };
        });
      const view = id + " " + width + "×" + height;
      expect(result.count, view).toBeGreaterThanOrEqual(5);
      expect(result.minSize, view).toBeGreaterThanOrEqual(10.5);
      expect(result.bottom, view).toBeLessThanOrEqual(height);
      expect(result.outside, view).toBe(0);
      expect(result.overlaps, view).toBe(0);
    }
  }
});

test("函数性质 · 平板转屏后完整显示带符号的边界刻度与描边", async ({
  page,
}) => {
  await page.goto("./#properties");
  const plot = page.locator(".property-board .plot");
  await expect(plot.locator("svg")).toBeVisible();
  for (const [width, height] of [
    [768, 1024],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction((w) => {
      const plot = document.querySelector(".property-board .plot");
      return (
        innerWidth === w &&
        plot.querySelector("svg").viewBox.baseVal.width === plot.clientWidth
      );
    }, width);
    for (const family of ["DejaVu Sans, sans-serif", "monospace"]) {
      const marks = await plot.evaluate(async (node, family) => {
        node.style.fontFamily = family;
        await document.fonts.ready;
        const svg = node.querySelector("svg");
        const frame = svg.getBoundingClientRect();
        return [...svg.querySelectorAll(".ticks text")]
          .filter((label) => ["-2.5", "2.5"].includes(label.textContent))
          .map((label) => {
            const rect = label.getBoundingClientRect();
            const style = getComputedStyle(label);
            const scale = label.getScreenCTM().a;
            return {
              value: label.textContent,
              width: rect.width,
              size: parseFloat(style.fontSize) * scale,
              gap:
                Math.min(rect.left - frame.left, frame.right - rect.right) -
                (parseFloat(style.strokeWidth) * scale) / 2,
            };
          });
      }, family);
      expect(marks.map((m) => m.value)).toEqual(["-2.5", "2.5"]);
      for (const mark of marks) {
        expect(mark.width).toBeGreaterThan(0);
        expect(mark.size).toBeGreaterThanOrEqual(12);
        expect(
          mark.gap,
          [family, width, mark.value].join(" "),
        ).toBeGreaterThanOrEqual(0);
      }
    }
  }
});
