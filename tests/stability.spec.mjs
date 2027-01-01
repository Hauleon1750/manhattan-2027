import { test, expect } from "@playwright/test";
import {
  vertices,
  positionBoard,
  moveVertex,
  vectorPoint,
  derivativePoint,
} from "./geometry-actions.mjs";

// Follow every animation frame, including frames between Playwright actions.
// Page extent and scroll offsets expose shifts hidden by scroll anchoring.
async function measure(page, interact) {
  const stop = await page
    .locator(".experiment")
    .evaluateHandle(async (root) => {
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
      const boxes = [
        ...root.querySelectorAll(
          ".board, .plot, .sign-line, .segments, output, .panel, input[type=range], .interval-header, .infinity, .endpoint button, .transform-panel button, .transform-panel input[type=text], .transform-rules, .exp-log-panel button, .exp-log-panel input[type=text], .base-properties, .base-properties table, .base-formulas, .property-panel button, .property-values, .parity-test, .property-formula, .probe-row, .trig-heading, .circle-section, .unit-circle, .trig-values, .trig-panel button, .trig-panel input[type=text], .trig-panel .coeff-note, .terminal, .trig-panel table, .sine-board button, .curve-options, .phase-options, .five-points, .sine-panel .coeff-note, .sine-panel dd, .triangle-board button, .triangle-panel button, .triangle-panel input[type=text], .triangle-panel .readout, .triangle-board .readout, .tri-quick span, .tri-pairs, .tri-guides, .tri-section, .tri-table, .tri-equations, .vector-board button, .vector-panel button, .vector-panel input[type=text], .vector-panel .readout, .vector-board .readout, .v-pick, .v-relation, .v-section, .vector-panel .coeff-note, .v-result, .v-detail, .cx-editors, .cx-power, .cx-dial, .cx-cycle, .cx-stepper, .cx-detail, .cx-ops, .cx-samples, .dt-board .toolbar, .dt-board button, .dt-panel button, .dt-panel input, .dt-part, .dt-table, .dt-slopes, .dt-approach, .dt-board .readout, .dt-panel .readout, .dt-data > div, .ex-board .toolbar, .ex-board button, .ex-panel button, .ex-panel input[type=text], .ex-board .readout, .ex-panel .readout, .ex-legend, .ex-values, .ex-facts, .ex-part, .ex-table, .ex-panel .coeff-note",
        ),
      ];
      const readouts = root.querySelectorAll(
        ".readout, .endpoint b, input[type=text], .transform-panel .coeff-note, .transform-result span, .exp-log-panel .coeff-note, .inverse-result span, .property-result span, .trig-panel .coeff-note, .sine-board .formula, .sine-board .sine-now, .sine-board .sine-period, .sine-panel .coeff label, .tri-pairs button, .tri-modes button, .triangle-panel .coeff label, .tri-quick span, .tri-table td, .vector-board button, .vector-panel button, .vector-panel .coeff label, .v-solution, .v-detail, .dt-panel button, .dt-board button, .dt-panel .coeff label, .ex-panel button, .ex-board button, .ex-table th, .ex-table td, .ex-panel .coeff label",
      );
      const positions = () => [
        scrollX,
        scrollY,
        document.documentElement.scrollHeight,
        ...boxes.flatMap((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return [x, y, width, height];
        }),
      ];
      const initial = positions();
      const result = { frames: 0, shift: 0, overflow: "", replaced: false };
      let frame;
      function sample() {
        result.frames++;
        const changes = positions().map((v, i) => Math.abs(v - initial[i]));
        result.shift = Math.max(result.shift, ...changes);
        result.replaced ||= boxes.some((el) => !el.isConnected);
        for (const el of readouts) {
          if (
            el.scrollWidth > el.clientWidth + 1 ||
            el.scrollHeight > el.clientHeight + 1
          ) {
            result.overflow ||= el.value || el.textContent || el.className;
          }
        }
        frame = requestAnimationFrame(sample);
      }
      sample();
      return async () => {
        await new Promise(requestAnimationFrame);
        cancelAnimationFrame(frame);
        return result;
      };
    });
  await interact();
  const stats = await stop.evaluate((finish) => finish());
  await stop.dispose();
  expect(stats.replaced).toBe(false);
  expect(stats.overflow).toBe("");
  expect(stats.frames).toBeGreaterThan(2);
  expect(stats.shift, JSON.stringify(stats)).toBeLessThan(0.5);
  return stats;
}

// Dispatch exact boundaries that a pointer can skip without focusing fields
// or asking the browser to scroll them into view during a measurement.
async function input(page, selector, values) {
  await page.locator(selector).evaluateAll(async (els, values) => {
    els.forEach((el, i) => {
      el.value = String(values[i]);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await new Promise(requestAnimationFrame);
  }, values);
}

async function drag(page, slider, extraStops = []) {
  await slider.evaluate((el) => {
    const top = el.getBoundingClientRect().top;
    scrollBy(0, top - innerHeight * (innerWidth < innerHeight ? 0.72 : 0.5));
  });
  const { x, y, width, height } = await slider.boundingBox();
  const point = (fraction) => [x + width * fraction, y + height / 2];
  const bounds = await slider.evaluate((el) => [el.min, el.max, el.step]);
  const states = new Set();
  const paths = new Set();
  const stats = await measure(page, async () => {
    await page.mouse.move(...point(0.08));
    await page.mouse.down();
    try {
      for (const fraction of [
        0.15, 0.24, 0.32, 0.42, 0.5, 0.64, 0.78, 0.92, 0.8, 0.65, 0.5, 0.35,
        0.2, 0.08, ...extraStops,
      ]) {
        await page.mouse.move(...point(fraction));
        const step = await slider.evaluate(async (el) => {
          await new Promise(requestAnimationFrame);
          return {
            bounds: [el.min, el.max, el.step],
            value: el.value,
            svg: document.querySelector(".plot svg").innerHTML,
          };
        });
        expect(step.bounds).toEqual(bounds);
        states.add(step.value);
        paths.add(step.svg);
      }
    } finally {
      await page.mouse.up();
    }
    expect(states.size).toBeGreaterThan(6);
    expect(paths.size).toBeGreaterThan(3);
  });
  return { ...stats, values: Array.from(states, Number), plots: paths.size };
}

async function layouts(page, route, run) {
  test.setTimeout(120000);
  const { width, height } = page.viewportSize();
  const sizes = [[width, height, "light"]];
  if (width < height) sizes.push([height, width, "dark"], [320, 640, "dark"]);
  await page.goto("./#" + route);
  await expect(page.locator(".plot svg")).toBeVisible();
  for (const [w, h, theme] of sizes) {
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ colorScheme: theme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.locator(".reset").evaluate((btn) => btn.click());
    const results = await run();
    const frames = results.reduce((sum, r) => sum + r.frames, 0);
    const shift = Math.max(...results.map((r) => r.shift));
    console.log(
      route,
      w + "×" + h,
      theme,
      frames + " 帧，最大位移 " + shift + " CSS px",
    );
  }
}

test("函数连续拖动、变号、长小数和零点换行时滑块与面板位置稳定", async ({
  page,
}) => {
  await layouts(page, "curve", async () => {
    const sliders = page.getByRole("slider");
    await expect(sliders).toHaveCount(3);
    const fields = ".coeff input[type=text]";
    const results = [];
    for (const i of [2, 1, 0]) {
      if (i === 0) await input(page, fields, [-99.123456, -2, -3]);
      results.push(await drag(page, sliders.nth(i)));
    }
    results.push(
      await measure(page, async () => {
        for (const [coeffs, result] of [
          [[1, -2, -3], "-1，3"],
          [[1, -2, 1], "重根"],
          [[1, -2, 2], "无实零点"],
          [[-0.1, -2, -3], "-18.3666002653，-1.63339973466"],
          [[-99.123456, -99.123456, -99.123456], "无实零点"],
          [[0.000001, 99.999999, -99.999999], "-100000000"],
          [[99.999999, 99.999999, -0.0001], "9.99999010002e-7"],
          [[99.999999, 0.000231, 0], "-0.0000023100000231，0"],
          [[0, 1, -3], "3"],
          [[0, 0, 1], "无实零点"],
          [[0, 0, 0], "全体实数"],
          [[300, "-", "0.0000001"], "全体实数"],
        ]) {
          await input(page, fields, coeffs);
          await expect(page.locator("output")).toContainText(result);
        }
        await expect(page.getByRole("alert")).toContainText("a、b、c 输入无效");
        await page.locator(".reset").evaluate((btn) => btn.click());
        await expect(page.locator("output")).toContainText("-1，3");
      }),
    );
    return results;
  });
});

for (const [family, indices] of [
  ["二次函数", [0, 1]],
  ["绝对值函数", [2, 3]],
]) {
  test(
    "图像变换 · " + family + "连续拖动、翻转和退化时的逐帧布局",
    async ({ page }) => {
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await layouts(page, "transform", async () => {
        const fields = ".coeff input[type=text]";
        const sliders = page.getByRole("slider");
        const formula = page.locator(".formula");
        const press = (name) =>
          page
            .getByRole("button", { name, exact: true })
            .evaluate(async (el) => {
              el.click();
              await new Promise(requestAnimationFrame);
            });
        await expect(sliders).toHaveCount(4);
        await press(family);
        const results = [];
        for (const i of indices) {
          await input(
            page,
            fields,
            [2, -1, 1, 1].map((value, j) => (i === j ? -99.123456 : value)),
          );
          results.push(await drag(page, sliders.nth(i)));
        }
        results.push(
          await measure(page, async () => {
            await input(page, fields, Array(4).fill(-99.123456));
            await expect(formula).toHaveText(
              family === "二次函数"
                ? "g(x) = −99.123456[−99.123456(x + 99.123456)]² − 99.123456"
                : "g(x) = −99.123456|−99.123456(x + 99.123456)| − 99.123456",
            );
            for (const name of [
              "关于 x 轴对称",
              "关于 y 轴对称",
              "b 变号",
              "h 变号",
              "a 变号",
              "k 变号",
            ])
              await press(name);
            for (const [values, text] of [
              [[-0.333333, 99.123456, 3, 99.123456], "顶点"],
              [[-100, -100, -0.000001, 100], "向左平移"],
              [[0, 0, -1, 1], "两图重合"],
              [[2, -1, -2, 0], "a = 0"],
              [[-1, 0, 0, 5], "b = 0"],
              [[101, "−", 0.0000001, "abc"], "b = 0"],
            ]) {
              await input(page, fields, values);
              await expect(page.locator("output")).toContainText(text);
            }
            await expect(page.getByRole("alert")).toContainText(
              "h、k、b、a 输入无效",
            );
            await press("重置");
            await expect(formula).toHaveText("g(x) = (x − 2)² − 1");
          }),
        );
        return results;
      });
      expect(errors).toEqual([]);
    },
  );
}

test("不等式连续拖动、切换关系、长端点和解集换行时保持布局稳定", async ({
  page,
}) => {
  await layouts(page, "inequality", async () => {
    const fields = ".coeff input[type=text]";
    const sliders = page.getByRole("slider");
    const buttons = page.locator(".segments button");
    const results = [];
    for (const i of [2, 1, 0]) {
      if (i === 0) await input(page, fields, [-99.123456, -2, -3]);
      results.push(await drag(page, sliders.nth(i)));
    }
    results.push(
      await measure(page, async () => {
        for (const [coeffs, op, answer] of [
          [[1, -2, -3], 0, "(-∞, -1) ∪ (3, +∞)"],
          [[99.999999, 0.000231, 0], 0, "(-∞, -0.0000023100000231) ∪ (0, +∞)"],
          [
            [0.000003, 99.993333, 0.000103],
            1,
            "(-∞, -33331111] ∪ [-0.00000103006867468, +∞)",
          ],
          [
            [99.999999, 99.999999, -0.0001],
            1,
            "(-∞, -1.000001] ∪ [9.99999010002e-7, +∞)",
          ],
          [[-99.123456, -99.123456, -99.123456], 1, "∅（空集）"],
          [[0.000001, 100, 0.000001], 2, "(-100000000, -1e-8)"],
          [[-0.1, -2, -3], 3, "(-∞, -18.3666002653] ∪ [-1.63339973466, +∞)"],
          [[0.1, 0.6, 0.9], 3, "{-3}"],
          [[1, -2, 1], 0, "(-∞, 1) ∪ (1, +∞)"],
          [[1, -2, 2], 0, "ℝ（全体实数）"],
          [[0, -2, 1], 3, "[0.5, +∞)"],
          [[0, 0, 0], 2, "∅（空集）"],
          [[300, "-", "0.0000001"], 1, "ℝ（全体实数）"],
        ]) {
          await input(page, fields, coeffs);
          await buttons.nth(op).evaluate(async (el) => {
            el.click();
            await new Promise(requestAnimationFrame);
          });
          await expect(page.locator(".answer")).toHaveText(answer);
        }
        await expect(page.getByRole("alert")).toContainText("a、b、c 输入无效");
        await page.locator(".reset").evaluate((btn) => btn.click());
        await expect(page.locator(".answer")).toHaveText("(-∞, -1) ∪ (3, +∞)");
      }),
    );
    return results;
  });
});

test("不等式双栏画板在公式换行临界宽度完整显示三项和关系符", async ({
  page,
}) => {
  await page.goto("./#inequality");
  for (const width of [954, 980, 1021]) {
    await page.setViewportSize({ width, height: 1100 });
    await page.locator(".reset").evaluate((btn) => btn.click());
    await measure(page, async () => {
      await input(
        page,
        ".coeff input[type=text]",
        [-99.999999, -99.999999, -99.999999],
      );
      await page.getByLabel("小于等于零").evaluate((el) => el.click());
      await expect(page.locator(".formula")).toHaveText(
        "−99.999999x² − 99.999999x − 99.999999 ≤ 0",
      );
      await expect(page.locator(".answer")).toHaveText("ℝ（全体实数）");
      await input(
        page,
        ".coeff input[type=text]",
        [99.999999, 0.020003, 0.000001],
      );
      await expect(page.locator(".answer")).toContainText("[-0.");
    });
  }
});

test("集合无界开关、两段补集、全轴和射线拖动保持布局稳定", async ({ page }) => {
  await layouts(page, "sets", async () => {
    const press = async (name) =>
      page.getByRole("button", { name, exact: true }).evaluate(async (el) => {
        el.click();
        await new Promise(requestAnimationFrame);
      });
    const changes = await measure(page, async () => {
      await input(page, ".endpoint input", [-10, 10, -10, 10]);
      for (const [button, expected] of [
        ["A 的补集", "ℝ ∖ A = (-∞, -10) ∪ [10, +∞)"],
        ["A 左端负无穷", "ℝ ∖ A = [10, +∞)"],
        ["A 右端点闭合", "ℝ ∖ A = (10, +∞)"],
        ["A 右端正无穷", "ℝ ∖ A = ∅（空集）"],
        ["B 的补集", "ℝ ∖ B = (-∞, -10] ∪ (10, +∞)"],
        ["B 右端正无穷", "ℝ ∖ B = (-∞, -10]"],
        ["B 左端负无穷", "ℝ ∖ B = ∅（空集）"],
        ["交集", "A ∩ B = ℝ"],
        ["A 右端正无穷", "A ∩ B = (-∞, 10]"],
        ["A 的补集", "ℝ ∖ A = (10, +∞)"],
      ]) {
        await press(button);
        await expect(page.locator("output")).toHaveText(expected);
      }
    });
    const motion = await drag(
      page,
      page.getByRole("slider", { name: "A 右端" }),
    );
    await expect(page.locator(".plot .ray")).toHaveCount(4);
    return [changes, motion];
  });
});

test("集合端点跨零、空集和分段差集保持滑块位置", async ({ page }) => {
  await layouts(page, "sets", async () => {
    const sliders = page.getByRole("slider");
    await expect(sliders).toHaveCount(4);
    const results = [];
    const fields = ".endpoint input";
    for (const slider of await sliders.all()) {
      await input(page, fields, [-10, 10, -8, 9]);
      results.push(await drag(page, slider));
    }
    results.push(
      await measure(page, async () => {
        await page
          .getByText("A 差 B", { exact: true })
          .evaluate((btn) => btn.click());
        for (const [endpoints, result] of [
          [[-10, 10, -8, 9], "∪"],
          [[-10, -9, 0, 10], "[-10, -9)"],
          [[10, -10, -1, 3], "空集"],
          [[-1, 10, 1, 2], "∪"],
          [[1, 1, 0, 10], "空集"],
        ]) {
          await input(page, fields, endpoints);
          await expect(page.locator("output")).toContainText(result);
        }
        for (const btn of await page
          .locator(".endpoint button, .segments button, .reset")
          .all()) {
          await btn.evaluate(async (el) => {
            el.click();
            await new Promise(requestAnimationFrame);
          });
        }
      }),
    );
    return results;
  });
});

test("指数与对数 · 连续拖动底数、切换视图和接近 1 时保持画板及滑块稳定", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await layouts(page, "exp-log", async () => {
    const field = ".coeff input[type=text]";
    const slider = page.getByRole("slider", { name: "底数 a" });
    const press = (name) =>
      page.getByRole("button", { name, exact: true }).evaluate(async (el) => {
        el.click();
        await new Promise(requestAnimationFrame);
      });
    const results = [await drag(page, slider)];
    await input(page, field, [99.123456]);
    results.push(await drag(page, slider));
    results.push(
      await measure(page, async () => {
        for (const mode of ["指数函数", "对数函数", "同屏对照"]) {
          await press(mode);
          for (const a of [
            99.999999, 0.000001, 0.999999, 1.000001, 0.5, 2, 4, 4.000001, 100,
          ]) {
            await input(page, field, [a]);
            await expect(page.locator(".pair")).toContainText(String(a));
            await expect(slider).toHaveValue(String(a));
          }
          await input(page, field, [1]);
          await expect(page.getByRole("alert")).toContainText("输入无效");
          await expect(page.locator(".pair")).toContainText("100");
        }
        for (const preset of ["0.5", "0.99", "1.01", "2"]) await press(preset);
        await press("重置");
        await expect(page.locator(".pair")).toHaveText("(1, 2) ↔ (2, 1)");
      }),
    );
    return results;
  });
  expect(errors).toEqual([]);
});

test("函数性质 · 双点拖动、分支变化、并列最值和奇偶性切换时布局稳定", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await layouts(page, "properties", async () => {
    const sliders = page.getByRole("slider");
    const press = (selector) =>
      page.locator(selector).evaluate(async (el) => {
        el.click();
        await new Promise(requestAnimationFrame);
      });
    const results = [await drag(page, sliders.first())];
    await press(".scope button:last-child");
    await press(".presets button:last-child");
    results.push(await drag(page, sliders.last()));
    results.push(
      await measure(page, async () => {
        for (let i = 1; i <= 6; i++) {
          await press(".presets button:nth-child(" + i + ")");
          for (const pair of [
            [-1.9, 1.9],
            [0, 0],
            [-1.9, -1.9],
            [1.7, -1.9],
            [0, 1.9],
          ]) {
            await input(page, ".probe-row input", pair);
          }
        }
        await expect(page.locator(".domain")).toHaveText("(0, 1.9]");
        await press(".link-probes");
        await input(page, ".probe-row input", [-0.1, 0.1]);
        await expect(page.locator(".plot .symmetry-guide")).toHaveCount(1);
        await press(".scope button:first-child");
        await press(".reset");
        await expect(page.locator(".property-formula")).toHaveText("f(x) = x²");
      }),
    );
    return results;
  });
  expect(errors).toEqual([]);
});

test("单位圆 · 连续转动、切换单位和接近正切无定义点时的逐帧布局", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await layouts(page, "trig", async () => {
    const slider = page.getByRole("slider");
    const press = (selector) =>
      page.locator(selector).evaluate(async (el) => {
        el.click();
        await new Promise(requestAnimationFrame);
      });
    const values = ".trig-panel input[type=text]";
    const results = [await drag(page, slider)];
    results.push(
      await measure(page, async () => {
        for (const v of [
          -3599.999999999, -720, -510, -360, -90, -0.000001, 0, 45,
          89.999999999, 90, 90.000001, 270, 360, 3600, 3601,
        ]) {
          await input(page, values, [v]);
        }
        await expect(page.getByRole("alert")).toContainText("3600°");
        await press(".units button:last-child");
        for (const v of [
          "-3599.999999999π/180",
          "−7199.999999999 PI / 360",
          "−00000000000001.00000001",
          "−00000000000000000000021",
          "−20π",
          "-3π/4",
          "0",
          "π/2",
          "π/0",
          "1.570796327",
          "-62.831853071",
          "5π/2",
        ]) {
          await input(page, values, [v]);
        }
        await expect(page.locator(".tan b")).toHaveText("无定义");
        await press(".full-turns button:first-child");
        await press(".coeff button");
        await press(".common-angles button:nth-child(3)");
        await expect(page.locator(".trig-angle")).toHaveText("θ = π/4");
      }),
    );
    results.push(await drag(page, slider));
    return results;
  });
  expect(errors).toEqual([]);
});

for (const [pair, offset] of [
  ["振幅系数和角频率", 0],
  ["初相和竖直平移", 2],
]) {
  test(
    "正弦型 · 连续拖动" + pair + "及切换边界值时的逐帧布局",
    async ({ page }) => {
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await layouts(page, "sine", async () => {
        const sliders = page.getByRole("slider");
        const fields = ".sine-panel input[type=text]";
        const press = (selector) =>
          page.locator(selector).evaluate(async (el) => {
            el.click();
            await new Promise(requestAnimationFrame);
          });
        const results = [
          await drag(page, sliders.nth(offset)),
          await drag(page, sliders.nth(offset + 1)),
        ];
        results.push(
          await measure(page, async () => {
            if (offset === 0) {
              for (const params of [
                [-99.123456, -99.123456, -99.123456, -99.123456],
                [-0.000001, 0.000001, -100, 99.999999],
                [100, -100, 100, -100],
                [1, 1, 0, 0],
                [0, 3, "π/2", -100],
                [2, 0, "π/6", 1],
              ])
                await input(page, fields, params);
              await expect(page.locator(".bounds")).toHaveText("{2}");
              await expect(page.locator(".period")).toContainText("不存在");
              await expect(page.locator(".sine-point")).toHaveCount(0);
            } else {
              for (const params of [
                [-99.123456, -3.333333, "-11459π/360", -99.123456],
                [-99.123456, -99.123456, "-11459π/360", -99.123456],
                [-99.123456, 0.000001, "-11459π/360", -99.123456],
                [-99.123456, 0, -99.123456, -99.123456],
                [2, 100, 1.570796, 0.000001],
                [2, -0.000001, "-3π/7", 2],
                [2, -3, "π/0", -1],
              ])
                await input(page, fields, params);
              await expect(page.getByRole("alert")).toContainText("输入无效");
              await press(".phase-options button:nth-child(3)");
              await press(".sine-panel .coeff:nth-child(3) button");
              await expect(page.locator("#num-φ")).toHaveValue("-π/4");
              await press(".curve-options .original");
              await press(".curve-options .transformed");
              await expect(page.locator(".plot path")).toHaveCount(0);
              await press(".five-points button:last-child");
              await expect(page.locator(".sine-point").last()).toHaveClass(
                /selected/,
              );
            }
            await press(".reset");
            await expect(page.locator(".formula")).toHaveText(
              "y = 2sin(2x + π/2) + 1",
            );
          }),
        );
        return results;
      });
      expect(errors).toEqual([]);
    },
  );
}

async function triangleLayouts(page, run) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const press = (selector) =>
    page.locator(selector).evaluate(async (el) => {
      el.click();
      await new Promise(requestAnimationFrame);
    });
  const set = (values) =>
    input(page, ".triangle-panel input[type=text]", values);
  await layouts(page, "triangle", async () => {
    // Let the responsive drawing settle before the first measured frame.
    await positionBoard(page);
    return run({ press, set, sliders: page.getByRole("slider") });
  });
  expect(errors).toEqual([]);
}

test("解三角形 · 连续拖动两条已知边，跨越相切、无解、单解和双解时逐帧稳定", async ({
  page,
}) => {
  await triangleLayouts(page, async ({ press, set, sliders }) => {
    const results = [];
    for (const i of [0, 1]) {
      await press(".reset");
      results.push(await drag(page, sliders.nth(i)));
    }
    results.push(
      await measure(page, async () => {
        for (const [a, status] of [
          [4.999999, "无解"],
          [5, "唯一解"],
          [5.000001, "两个解"],
          [9.999999, "两个解"],
          [10, "唯一解"],
          [100, "唯一解"],
        ]) {
          await set([a, 10, 30]);
          await expect(page.locator(".count")).toHaveText(status);
        }
        await set([7, 10, 30]);
        await press(".solutions button:last-child");
        await press(".show-circle");
        await press(".overlay");
        await press(".overlay");
        await press(".solutions button:first-child");
        await press(".show-height");
        for (const i of [1, 2, 3])
          await press(".tri-pairs button:nth-child(" + i + ")");
        await set([38.613965, 54.608393, 45]);
        await expect(page.locator(".count")).toHaveText("两个解");
        await set([44.031786, 50.843527, 60]);
        await expect(page.locator(".count")).toHaveText("无解");
        await press(".reset");
      }),
    );
    return results;
  });
});

test("解三角形 · 连续调整角度、切换五种条件、极小角和长小数读数的逐帧稳定性", async ({
  page,
}) => {
  await triangleLayouts(page, async ({ press, set, sliders }) => {
    const results = [await drag(page, sliders.last())];
    results.push(
      await measure(page, async () => {
        const cases = [
          [
            [12.123456, 12.123456, 0.000173],
            [0.1, 0.2, 0.3],
            [99.999999, 100, 0.000002],
          ],
          [
            [0.000107, 0.000168, 179.999123],
            [0.000109, 0.000109, 0.000138],
            [0.000001, 0.000001, 0.000001],
            [99.999999, 100, 179.999999],
          ],
          [
            [89.999999, 99.123456, 90],
            [89.999999, 100, 90.000001],
            [0.000117, 0.000133, 0.000178],
          ],
          [
            [0.000001, 89.999999, 99.999999],
            [5, 175, 7],
            [0.000117, 0.000123, 0.000138],
          ],
          [
            [99.999999, 100, 0.000001],
            [0.000002, 100, 0.000001],
            [10, 10, 89.999999],
            [10, 10, 90],
            [10.000001, 10, 120],
            [0, 10, 30],
            ["", 12, 179.999999],
            [-1, 7, 90],
            [7, 10, 180],
          ],
        ];
        for (const [i, group] of cases.entries()) {
          await press(".tri-modes button:nth-child(" + (i + 1) + ")");
          for (const params of group) await set(params);
        }
        await expect(page.locator(".count")).toHaveText("输入无效");
        for (const i of [1, 2, 3, 4])
          await press(".tri-samples button:nth-child(" + i + ")");
        await expect(page.locator('[data-law="reason"]')).toContainText(
          "勾股定理",
        );
        await press(".reset");
      }),
    );
    return results;
  });
});

test("解三角形 · 三个顶点连续拖动及共线恢复时图板、数据表和控件逐帧稳定", async ({
  page,
}, info) => {
  await triangleLayouts(page, async ({ press, set }) => [
    await measure(page, async () => {
      const area = page.locator(".tri-quick b").first();
      for (const [i, [dx, dy]] of [
        [20, -8],
        [-21, -6],
        [9, 20],
      ].entries()) {
        const value = await area.textContent();
        const p = (await vertices(page))[i];
        await moveVertex(page, p, dx, dy, info.project.name === "android");
        await expect(area).not.toHaveText(value);
      }
      await press(".reset");
      const [a, , c] = await vertices(page);
      await moveVertex(page, c, 0, a.y - c.y);
      await expect(page.locator(".count")).toHaveText("已退化");
      await moveVertex(page, (await vertices(page))[2], -12, -25);
      await expect(page.locator(".count")).toHaveText("唯一解");
      await press(".tri-modes button:nth-child(3)");
      await set([89.999999, 99.123456, 90]);
      await moveVertex(page, (await vertices(page))[2], -21, 9);
      await expect(page.locator(".count")).toHaveText("唯一解");
      await press(".reset");
    }),
  ]);
});
async function vectorLayouts(page, run) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const press = (selector) =>
    page.locator(selector).evaluate(async (el) => {
      el.click();
      await new Promise(requestAnimationFrame);
    });
  const mode = (i) => press(".v-ops button:nth-child(" + i + ")");
  const set = (values, group = ".vector-panel") =>
    input(page, group + " input[type=text]", values);
  await layouts(page, "vectors", async () => {
    await positionBoard(page);
    const sliders = page.getByRole("slider");
    await expect(sliders).toHaveCount(8);
    return run({ press, mode, set, sliders });
  });
  expect(errors).toEqual([]);
}

test("平面向量 · 四个坐标滑块连续往返、变号和特殊向量的逐帧布局", async ({
  page,
}) => {
  await vectorLayouts(page, async ({ press, mode, set, sliders }) => {
    const results = [];
    for (const i of [0, 1, 2, 3]) {
      await press(".reset");
      if (i === 2) {
        await set([-99.123456, 0.000001, -99.999999, 100], ".v-coords");
        await expect(page.locator(".v-lambda")).toHaveText(
          "λ = −899999996000000/9912345500000001",
        );
      }
      results.push(await drag(page, sliders.nth(i)));
    }
    results.push(
      await measure(page, async () => {
        await press(".reset");
        for (const i of [1, 2, 3, 4])
          await press(".v-samples button:nth-child(" + i + ")");
        for (const i of [1, 2, 3, 4])
          await press(".v-coords .coeff:nth-child(" + i + ") button");
        for (const coords of [
          [-0.012345, -0.012345, -0.012345, -0.012345],
          [-0.000012, -0.000012, -0.000012, -0.000012],
          [-99.123456, -99.123456, -99.123456, -99.123456],
          [-100, -100, 100, 100],
          [0, 0, 0, 0],
        ]) {
          await set(coords, ".v-coords");
          for (const i of [1, 2, 3, 4, 5, 6]) await mode(i);
        }
        await mode(5);
        await expect(page.locator(".v-result")).toContainText("无法单位化");
        await set(["-", 101, "x", "0.0000001", "-", 101, "+", 200]);
        await expect(page.locator(".v-coords .error")).toContainText(
          "x₁、y₁、x₂、y₂ 输入无效",
        );
        await press(".reset");
        await expect(page.locator(".v-result")).toContainText(
          "c = a + b = (2, 3)",
        );
      }),
    );
    return results;
  });
});

test("平面向量 · 数乘与分解四滑块、十二位小数差、长分数和解数变化逐帧稳定", async ({
  page,
}) => {
  await vectorLayouts(page, async ({ press, mode, set, sliders }) => {
    const results = [];
    for (const i of [4, 5, 6, 7]) {
      await press(".reset");
      results.push(await drag(page, sliders.nth(i)));
    }
    results.push(
      await measure(page, async () => {
        await press(".reset");
        for (const [params, word] of [
          [
            [
              100, 99.999999, 99.999999, 99.999998, 99.999998, -99.999999, 100,
              -100,
            ],
            "唯一解",
          ],
          [
            [
              -99.999999, -99.123456, -99.123456, -99.123456, -99.123456,
              -99.123456, -99.123456, -99.999999,
            ],
            "唯一解",
          ],
          [
            [
              98.765431, -99.999989, -99.999983, -99.123457, -99.999973,
              -99.999979, 99.999971, 99.999937,
            ],
            "唯一解",
          ],
          [
            [
              -0.000012, -0.000012, -0.000012, -0.000012, 0.000012, 0.000012,
              -0.000012, -0.000012,
            ],
            "无穷多解",
          ],
          [
            [
              0.000001, -0.000001, 0.000001, -0.000001, -0.000001, -0.000001,
              -100, 100,
            ],
            "无穷多解",
          ],
          [[2, -1, -6, 3, -100, -100, 0.000001, 0], "无解"],
          [[0, 0, 0, 0, 0, 0, 0, 0], "无穷多解"],
          [
            [0, 0, 0, 0, -99.999999, -99.999999, -99.999999, -99.999999],
            "无解",
          ],
          [[-100, 100, 100, -100, -100, 100, 100, -100], "无穷多解"],
        ]) {
          await set(params);
          await expect(page.locator(".v-count")).toContainText(word);
          await mode(3);
          await mode(6);
          await press(".v-law button:last-child");
          await press(".v-law button:first-child");
        }
        await expect(page.locator(".v-detail.v-c b")).toHaveText(
          "(20000, −20000)",
        );
        await press(".reset");
      }),
    );
    return results;
  });
});

test("平面向量 · 手机端点触摸拖动、重叠分离、原点吸附与恢复的逐帧布局", async ({
  page,
}, info) => {
  await vectorLayouts(page, async ({ press, mode }) => [
    await measure(page, async () => {
      const point = (key) => vectorPoint(page, key);
      const move = async (key, dx, dy) =>
        moveVertex(
          page,
          await point(key),
          dx,
          dy,
          info.project.name === "android",
        );
      for (const [key, dx, dy] of [
        ["a", -26, 16],
        ["b", 18, 20],
        ["a", 33, -7],
      ]) {
        const readout = page.locator(".v-pick .v-" + key + " b");
        const value = await readout.textContent();
        await move(key, dx, dy);
        await expect(readout).not.toHaveText(value);
      }
      await press(".reset");
      await press(".v-samples button:first-child");
      await press(".v-pick .v-a");
      await move("a", -15, 14);
      await expect(page.locator(".v-pick .v-b b")).toHaveText("(3, 1)");
      await expect(page.locator(".v-pick .v-a b")).not.toHaveText("(3, 1)");
      const a = await point("a"),
        o = await point("origin");
      await move("a", o.x - a.x, o.y - a.y);
      await mode(5);
      await expect(page.locator(".v-result")).toContainText("无法单位化");
      await move("a", 18, -20);
      await expect(page.locator(".v-brief")).toContainText("模 1 ·");
      await press(".reset");
    }),
  ]);
});

async function dotLayouts(page, run) {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const press = selector => page.locator(selector).evaluate(async el => {
    el.click();
    await new Promise(requestAnimationFrame);
  });
  const set = (values, group = ".dot-coords") =>
    input(page, group + " input[type=text]", values);
  const mode = i => press(".dot-mode button:nth-child(" + i + ")");
  const read = key => page.locator('[data-dot="' + key + '"]');
  await layouts(page, "dot-product", async () => {
    await positionBoard(page);
    return run({ press, set, mode, read });
  });
  expect(errors).toEqual([]);
}

test("数量积 · 四个坐标滑块、负投影、消去误差和极值的逐帧布局", async ({ page }) => {
  await dotLayouts(page, async ({ press, set, read }) => {
    const results = [];
    const sliders = page.getByRole("slider");
    await expect(sliders).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      await press(".reset");
      if (i === 2) await set([-99.123456,0.000001,-99.999999,100]);
      results.push(await drag(page, sliders.nth(i)));
    }
    results.push(await measure(page, async () => {
      for (const i of [1,2,3,4,5,6]) await press(".dot-examples button:nth-child(" + i + ")");
      await expect(read("shortAngle")).toHaveText("夹角无定义");
      for (const coords of [
        [0,0,0,0],
        [-100,-100,100,100],
        [-99.123456,-99.123456,-99.123456,-99.123456],
        [-0.000012,-0.000012,-0.000012,-0.000012],
        [0.000001,0,0,0.000001],
        [99.999999,99.999998,99.999998,99.999997],
        [100,99.999999,-99.999998,99.999999],
      ]) {
        await set(coords);
        await press(".v-law button:last-child");
        await press(".v-law button:first-child");
      }
      await expect(read("coordinate")).toHaveText("坐标法 = 0.000000000001");
      for (const i of [3,4]) await press(".dot-coords .coeff:nth-child(" + i + ") button");
      await expect(read("coordinate")).toHaveText("坐标法 = −0.000000000001");
      await expect(read("angle")).toContainText("略大于 90°");
      await set(["-",101,"x","0.0000001"]);
      await expect(page.locator(".dot-coords .error")).toContainText("x₁、y₁、x₂、y₂ 输入无效");
      await press(".reset");
      await expect(read("result")).toHaveText("= −8");
    }));
    return results;
  });
});

test("数量积 · 三个模角滑块、变更已知条件、零向量和临界角的逐帧布局", async ({ page }) => {
  await dotLayouts(page, async ({ press, set, mode, read }) => {
    const results = [];
    const sliders = page.getByRole("slider");
    for (let i = 0; i < 3; i++) {
      await press(".reset");
      await mode(2);
      await expect(sliders).toHaveCount(3);
      results.push(await drag(page, sliders.nth(i)));
    }
    results.push(await measure(page, async () => {
      await mode(1);
      await mode(2);
      for (const i of [1,2,3,4,5]) await press(".dot-angles button:nth-child(" + i + ")");
      await expect(read("distance")).toHaveText("|a − b| ≈ 7");
      for (const values of [
        [0,0,90],[0,4,90],[3,0,90],[0.000001,0.000001,0.000001],
        [99.999999,0.000001,89.999999],[99.999999,100,90],
        [0.000001,99.999999,90.000001],[100,99.999999,179.999999],
      ]) {
        await set(values, ".dot-polar");
        await press(".v-law button:last-child");
        await press(".v-law button:first-child");
      }
      await expect(read("angle")).toHaveText("θ = 179.999999°");
      await expect(read("relation")).toContainText("钝角");
      await set([-1,"101","180.000001"], ".dot-polar");
      await expect(page.locator(".dot-polar .error")).toContainText("r、s、θ 输入无效");
      await mode(1);
      await mode(2);
      await press(".reset");
      await expect(read("result")).toHaveText("= −8");
    }));
    return results;
  });
});

test("数量积 · 双端点触摸拖动、分离重叠点、零投影及切换输入的逐帧布局", async ({ page }, info) => {
  await dotLayouts(page, async ({ press, mode, read }) => [
    await measure(page, async () => {
      const point = key => vectorPoint(page, key);
      const move = async (key, dx, dy) =>
        moveVertex(page, await point(key), dx, dy, info.project.name === "android");
      for (const [key, dx, dy] of [["a",-28,14],["b",22,20],["a",20,-12]]) {
        const pair = page.locator(".v-pick .v-" + key + " b");
        const before = await pair.textContent();
        await move(key, dx, dy);
        await expect(pair).not.toHaveText(before);
      }
      await press(".dot-examples button:nth-child(4)");
      await press(".v-pick .v-b");
      await move("b", -21, 16);
      await expect(page.locator(".v-pick .v-a b")).toHaveText("(3, 1)");
      await expect(page.locator(".v-pick .v-b b")).not.toHaveText("(3, 1)");
      const a = await point("a"), o = await point("origin");
      await move("a", o.x - a.x, o.y - a.y);
      await expect(read("scalar")).toContainText("无定义");
      await press(".v-law button:last-child");
      await expect(read("foot")).toHaveText("向量 OH = (0, 0)");
      await move("a", 18, -14);
      await expect(read("check")).toContainText("一致");
      await mode(2);
      await move("b", 23, 15);
      await expect(page.locator(".dot-coords")).toBeVisible();
      await expect(read("check")).toContainText("一致");
      await press(".reset");
    }),
  ]);
});

async function complexLayouts(page, run) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const press = (selector) =>
    page.locator(selector).evaluate(async (el) => {
      el.click();
      await new Promise(requestAnimationFrame);
    });
  const mode = (i) => press(".cx-ops button:nth-child(" + i + ")");
  const sample = (i) => press(".cx-samples button:nth-child(" + i + ")");
  const coords = (values) => input(page, ".cx-coords input[type=text]", values);
  const power = (n) => input(page, "#num-n", [n]);
  const read = (key) => page.locator('[data-cx="' + key + '"]');
  await layouts(page, "complex", async () => {
    await positionBoard(page);
    return run({ press, mode, sample, coords, power, read });
  });
  expect(errors).toEqual([]);
}

test("复数 · 四个坐标滑块往返、跨零、符号改变、精确长分数逐帧稳定", async ({
  page,
}) => {
  await complexLayouts(page, async ({ press, mode, coords, read }) => {
    const sliders = page.getByRole("slider");
    await expect(sliders).toHaveCount(4);
    const results = [];
    for (const i of [0, 1, 2, 3]) {
      await press(".reset");
      await mode(i + 1);
      if (i === 2)
        await coords([-99.123456, -99.999999, -99.987654, -98.765433]);
      if (i === 3) await coords([3, 1, 0, 2]);
      results.push(await drag(page, sliders.nth(i)));
    }
    results.push(
      await measure(page, async () => {
        for (const i of [1, 2, 3, 4])
          await press(".cx-coords .coeff:nth-child(" + i + ") button");
        for (const z of [
          [0, 0, 0, 0],
          [0, -1, 0, 1],
          [-100, 100, 0.000001, -0.000001],
          [-0.000099, -0.000099, -0.000099, -0.000099],
          [-0.012345, -0.012345, -0.012345, -0.012345],
          [-99.123456, -99.999999, -99.987654, -98.765433],
          [-99.999999, 99.999997, 99.999991, 99.999989],
          [100, 99.999999, 99.999999, 99.999998],
        ]) {
          await coords(z);
          for (const i of [1, 2, 3, 5, 4]) await mode(i);
        }
        await expect(read("answer")).toHaveText(
          "19999999600000002/19999999400000005 + i/19999999400000005",
        );
        await coords([100, 99.999999, 99.999998, 99.999999]);
        await mode(3);
        await expect(read("answer")).toHaveText(/^−0\.000000000001 \+ /);
        await coords(["-", 101, "x", "0.0000001"]);
        await expect(page.locator(".cx-coords .error")).toContainText(
          "实₁、虚₁、实₂、虚₂ 输入无效",
        );
        await press(".reset");
        await expect(read("answer")).toHaveText("2 + 3i");
      }),
    );
    return results;
  });
});

test("复数 · 幂次与坐标面板切换、周期、零除数和连播前后逐帧稳定", async ({
  page,
}) => {
  await complexLayouts(
    page,
    async ({ press, mode, sample, coords, power, read }) => {
      await mode(6);
      // On narrow tracks the shared sweep can skip every n ≡ 3 (mod 4).
      // Continue the same drag at half-tick spacing across the full range.
      const sweep = await drag(
        page,
        page.locator(".cx-power input[type=range]"),
        Array.from({ length: 25 }, (_, i) => i / 24),
      );
      expect(sweep.values.sort((a, b) => a - b)).toEqual(
        Array.from({ length: 13 }, (_, i) => i),
      );
      expect(sweep.plots).toBe(4);
      const results = [sweep];
      results.push(
        await measure(page, async () => {
          await mode(1);
          await coords([-0.000099, -0.000099, 99.123456, -99.999999]);
          await mode(6);
          for (const n of [0, 1, 2, 3, 4, 2027, 999999]) {
            await power(n);
            await expect(page.locator(".cycle-active")).toHaveAttribute(
              "data-residue",
              String(n % 4),
            );
          }
          await press(".v-pick .v-b");
          await expect(read("answer")).toHaveText("−99.999999 − 99.123456i");
          for (const value of ["-1", "2.1", "1000000"]) await power(value);
          await expect(page.locator(".cx-power .error")).toContainText(
            "指数限",
          );
          await power(0);
          await press(".cx-play");
          await expect(page.locator("#num-n")).not.toHaveValue("0");
          await press(".cx-play");
          await expect(page.locator(".cx-play")).toHaveText("连播");
          await press(".cx-year");
          await expect(read("powerValue")).toHaveText("i²⁰²⁷ = −i");
          for (const i of [1, 2, 3, 4, 5]) await sample(i);
          await expect(read("answer")).toHaveText("无定义");
          await expect(page.locator("[data-vector=c]")).toHaveCount(0);
          await sample(6);
          await expect(read("answer")).toHaveText("1/2 + 5i/2");
          await press(".v-law button:last-child");
          await press(".v-law button:first-child");
          await press(".reset");
        }),
      );
      return results;
    },
  );
});

test("复数 · 触摸拖动、重合点分离、除数进入原点与恢复的逐帧布局", async ({
  page,
}, info) => {
  await complexLayouts(page, async ({ press, mode, sample, read }) => [
    await measure(page, async () => {
      const point = (k) => vectorPoint(page, k);
      const move = async (k, x, y) =>
        moveVertex(page, await point(k), x, y, info.project.name === "android");
      for (const [key, x, y] of [
        ["a", -28, 14],
        ["b", 21, 19],
        ["a", 24, -12],
      ]) {
        const pair = page.locator(".v-pick .v-" + key + " b");
        const before = await pair.textContent();
        await move(key, x, y);
        await expect(pair).not.toHaveText(before);
      }
      await sample(1);
      await press(".v-pick .v-b");
      await move("b", -22, -17);
      await expect(page.locator("#num-a")).toHaveValue("3");
      await expect(page.locator("#num-c")).not.toHaveValue("3");
      await mode(4);
      const b = await point("b"),
        o = await point("origin");
      await move("b", o.x - b.x, o.y - b.y);
      await expect(read("result")).toHaveText("商无定义");
      await move("b", -22, -16);
      await expect(read("answer")).not.toHaveText("无定义");
      await mode(5);
      await move("a", -17, 12);
      await expect(page.locator(".complex-mirror")).toHaveCount(1);
      await mode(6);
      await move("b", 20, 11);
      await expect(read("expression")).toContainText("z₂");
      await press(".reset");
    }),
  ]);
});

const dtFields = ".dt-panel input[type=text]";
const dtRead = (page, key) => page.locator('[data-dt="' + key + '"]');
const dtClick = (page, selector, index = 0) =>
  page
    .locator(selector)
    .nth(index)
    .evaluate(async (el) => {
      el.click();
      await new Promise(requestAnimationFrame);
    });

test("导数 · 两滑块连续往返、长分数和长小数、零增量及定义域切换时逐帧稳定", async ({
  page,
}) => {
  await layouts(page, "derivative", async () => {
    const sliders = page.locator(".dt-panel input[type=range]");
    const results = [];
    for (const i of [0, 1]) {
      await dtClick(page, ".dt-board .reset");
      const trial = await drag(page, sliders.nth(i));
      expect(Math.min(...trial.values)).toBeLessThan(0);
      expect(Math.max(...trial.values)).toBeGreaterThan(0);
      results.push(trial);
    }
    await positionBoard(page);
    results.push(
      await measure(page, async () => {
        for (const [i, pairs] of [
          [
            0,
            [
              [-4, -8],
              [4, 8],
            ],
          ],
          [
            1,
            [
              [-3.999999, -7.999999],
              [1, 0],
              [1, -0.000001],
            ],
          ],
          [
            2,
            [
              [-3.999999, -7.999999],
              [3.999999, 7.999999],
              [0, 0.000001],
            ],
          ],
          [
            3,
            [
              [-3.999999, -7.999999],
              [3.999999, 4.000001],
              [-0.000001, 0.000002],
              [0, 1],
              [1, -1],
            ],
          ],
          [
            4,
            [
              [-3.999999, -7.999999],
              [3.999999, 0.000001],
            ],
          ],
          [
            5,
            [
              [0.000001, 0.000001],
              [3.999999, -3.999998],
              [-0.000001, -0.000001],
            ],
          ],
          [
            6,
            [
              [-1.570796, -0.000001],
              [-3.999999, -7.999999],
            ],
          ],
          [
            7,
            [
              [-0.000001, 0.000002],
              [0, 0],
              [0, -1],
            ],
          ],
        ]) {
          await dtClick(page, ".dt-presets button", i);
          for (const pair of pairs) {
            await input(page, dtFields, pair);
            await expect(page.locator(".dt-panel .error")).toBeEmpty();
            if (i === 2 && pair[0] === -3.999999)
              await expect(dtRead(page, "delta")).toHaveText(
                "= −1663.999184000131999993",
              );
            if (i === 3 && !pair[0])
              await expect(dtRead(page, "briefDerivative")).toHaveText(
                "无定义",
              );
            if (i === 7 && !pair[0])
              await expect(dtRead(page, "briefDerivative")).toHaveText(
                "不可导",
              );
          }
        }
        await input(page, dtFields, ["-", "8.000001"]);
        await expect(page.locator(".dt-panel .error")).toContainText(
          "x₀、h 输入无效",
        );
        await dtClick(page, ".dt-board .reset");
      }),
    );
    return results;
  });
});

test("导数 · 曲线双点拖动、重合后分离、左右趋近和暂停恢复时逐帧稳定", async ({
  page,
}, info) => {
  await layouts(page, "derivative", async () => {
    await positionBoard(page);
    const point = (key) => derivativePoint(page, key);
    const move = async (key, dx, dy) =>
      moveVertex(
        page,
        await point(key),
        dx,
        dy,
        info.project.name === "android",
      );
    const h = page.locator("#num-h"),
      x = page.locator("#num-x");
    return [
      await measure(page, async () => {
        await move("P", -27, 12);
        await expect(x).not.toHaveValue("1");
        await expect(dtRead(page, "q")).toHaveText("= 2");
        const anchor = await x.inputValue();
        const p = await point("P"),
          q = await point("Q");
        await move("Q", p.x - q.x, p.y - q.y);
        await expect(h).toHaveValue("0");
        await expect(dtRead(page, "briefSecant")).toHaveText("无定义");
        await move("Q", -32, 15);
        await expect(x).toHaveValue(anchor);
        expect(Number(await h.inputValue())).toBeLessThan(0);
        await move("P", 17, -23);
        await expect(x).not.toHaveValue(anchor);
        await dtClick(page, ".dt-board .reset");
      }),
      await measure(page, async () => {
        // Observe the real timer across a change of sign, pause and resume.
        for (const i of [0, 1]) {
          await dtClick(page, ".dt-approach [data-side]", i);
          const sign = i ? 1 : -1;
          await expect
            .poll(async () => Number(await h.inputValue()) * sign)
            .toBeLessThan(1);
          expect(Number(await h.inputValue()) * sign).toBeGreaterThan(0);
          await dtClick(page, ".dt-approach [data-side]", i);
          await expect(dtRead(page, "notice")).toContainText("已暂停");
          await dtClick(page, ".dt-approach [data-side]", i);
          await expect(dtRead(page, "notice")).toContainText("趋近中");
          await expect(dtRead(page, "briefDerivative")).toHaveText("= 2");
        }
        await dtClick(page, "[data-zero]");
        await expect(page.locator(".dt-secant")).toHaveCount(0);
        await input(page, dtFields, [1, 0.000001]);
        await expect(dtRead(page, "secant")).toHaveText("= 2.000001");
      }),
    ];
  });
});

const exFields = ".ex-panel .coeff input[type=text]";

test("导数应用 · 四个滑块连续往返，单调区间、候选点数和图板尺寸逐帧稳定", async ({
  page,
}) => {
  await layouts(page, "extrema", async () => {
    const sliders = page.locator(".ex-panel input[type=range]");
    await expect(sliders).toHaveCount(4);
    await dtClick(page, ".ex-presets button", 2);
    const results = [];
    for (const i of [0, 1, 2, 3]) {
      await input(page, exFields, [2, 0, -2, 2]);
      results.push(await drag(page, sliders.nth(i)));
    }
    return results;
  });
});

test("导数应用 · 双图拖动、图层切换、精确根与两张表的长式和边界状态逐帧稳定", async ({
  page,
}, info) => {
  await layouts(page, "extrema", async () => {
    await positionBoard(page);
    const abscissa = page.locator("#num-x");
    const choose = (i) => dtClick(page, ".ex-presets button", i);
    const mode = (i) => dtClick(page, ".ex-views .segments button", i);
    return [
      await measure(page, async () => {
        for (const i of [0, 1]) {
          const mark = page.locator('.ex-probe[data-row="' + i + '"]');
          const r = await mark.boundingBox();
          const old = await abscissa.inputValue();
          await moveVertex(
            page,
            { x: r.x + r.width / 2, y: r.y + r.height / 2 },
            i ? 33 : -38,
            i ? -3 : 3,
            info.project.name === "android",
          );
          await expect(abscissa).not.toHaveValue(old);
        }
        for (const i of [2, 1, 0]) {
          await mode(i);
          await expect(page.locator(".ex-layer")).toHaveCount(i === 0 ? 2 : 1);
        }
      }),
      await measure(page, async () => {
        for (const [i, sets] of [
          [
            0,
            [
              [-3.999999, 0.000001, -3.999999, 3.999999],
              [0.000001, 4, -4, 4],
              [0, -4, 2, 2],
            ],
          ],
          [
            1,
            [
              [3.999999, -3.999999, -3.999999, 3.999999],
              [0, 0, -2, 2],
              [-0.000001, -0.000001, 4, -4],
            ],
          ],
          [
            2,
            [
              [3.999999, -3.999999, -3.999999, 3.999999],
              [2, 0, -2, 2],
              [0.000001, 0, -0.001001, -0.000999],
              [0, 0, 0, 0],
            ],
          ],
          [
            3,
            [
              [-3.999999, 0, -3.999999, 3.999999],
              [0, 0.000001, 0, 1],
            ],
          ],
          [
            4,
            [
              [-3.999999, 3.999999, -3.999999, 3.999999],
              [1, 0, 0.000001, -0.000001],
            ],
          ],
          [
            5,
            [
              [0.333333, 0.000001, -3.999999, 3.999999],
              [3, -0.000001, -4, 0],
              [1, 1, 0.999999, 1.000001],
            ],
          ],
          [
            6,
            [
              [-3.999999, -0.000001, 3.999999, -3.999999],
              [0, 0, -4, 4],
            ],
          ],
          [
            7,
            [
              [-3.999999, -3.999999, -3.999999, 3.999999],
              [3.333333, 3.333333, -3.999999, 3.999999],
            ],
          ],
        ]) {
          await choose(i);
          for (const values of sets) {
            await input(page, exFields, values);
            await expect(page.locator(".ex-panel .error")).toBeEmpty();
            if (i === 2 && values[0] === 2) {
              await expect(
                page.locator(".ex-signs tbody tr:visible"),
              ).toHaveCount(7);
              await expect(
                page.locator(".ex-comparisons tbody tr:visible"),
              ).toHaveCount(5);
            }
            if (values[0] !== 0) await dtClick(page, ".ex-locate");
          }
        }
        await input(page, exFields, ["-", "4.000001", "-", "-"]);
        await expect(page.locator(".ex-panel .error")).toContainText(
          "a、x、u、v 输入无效",
        );
        await dtClick(page, ".ex-board .reset");
      }),
    ];
  });
});
