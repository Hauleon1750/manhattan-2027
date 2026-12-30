import { test, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Browser projects "mini" and "android" run this matrix once in each engine.
// These are CSS viewport tests. Dedicated touch tests retain deviceScaleFactor 3.
const views = [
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
];
const cases = {
  applications: {
    range: ".ap-controls input[type=range]",
    controls: ".ap-controls",
    formula: ".ap-board .ex-formulas",
    watch:
      ".ap-board, .ap-result, .ap-table, .ap-panel .ex-facts, .ap-panel .ex-part, .ap-panel .readout, .ap-board .readout",
    actions: [
      ["#num-a", "−5.999999"],
      ["#num-a", "-2"],
      ["#num-a", "-0.000002"],
      ["#num-a", "0.000001"],
      ["#num-a", "1.999999"],
      ["#num-a", "2"],
      ["#num-a", "2.000001"],
      [".ap-compare button:nth-child(2)"],
      [".ap-actions .segments button:nth-child(2)"],
      [".ap-presets button:nth-child(2)"],
      ["#num-a", "-0.000001"],
      [".ap-presets button:nth-child(3)"],
      ["#num-a", "5.987654"],
      [".ap-presets button:nth-child(4)"],
      ["#num-a", "0"],
      [".ap-presets button:nth-child(5)"],
      ["#num-a", "1"],
      ["#num-a", "6.000001"],
      ["#num-a", "-5.999999"],
    ],
  },
  sequences: {
    range: ".seq-fields .coeff:first-child input[type=range]",
    controls: ".seq-fields",
    formula: ".seq-board h2",
    watch:
      ".seq-board, .seq-player, .seq-panel .readout, .seq-board .readout, .seq-kind, .seq-view, .seq-class, .seq-result, .seq-list, .seq-inverse",
    actions: [
      ["#seq-first", "−100000000/1000000"],
      ["#seq-target", "−1000000000000/1000000"],
      ["#seq-first", "−99999999/1000000"],
      ["#seq-step", "−0.999999"],
      ["#seq-count", "32"],
      ["#seq-target", "-99999999/1000000"],
      [".seq-kind button:last-child"],
      [".seq-view button:last-child"],
      ["#seq-step", "1"],
      ["#seq-step", "-1"],
      ["#seq-step", "0"],
      ["#seq-first", "0"],
      ["#seq-first", "-1/3"],
      ["#seq-step", "1/3"],
      ["#seq-count", "1"],
      ["#seq-count", "32"],
      ["#seq-step", "-99.999999"],
      ["#seq-step", "1/0"],
      ["#seq-step", "-1/3"],
    ],
  },
  sums: {
    range: ".sum-fields .coeff:first-child input[type=range]",
    controls: ".sum-fields",
    formula: ".sum-line",
    watch:
      ".sum-board, .sum-methods, .sum-position, .sum-step, .sum-timeline, .sum-closed, .sum-list, .sum-player, .sum-board .readout, .sum-panel .readout",
    actions: [
      ["#sum-y", "+100000000/1000000"],
      ["#sum-n", "16"],
      ["#sum-x", "−99999999/1000000"],
      ["#sum-y", "-1"],
      ["#sum-y", "1"],
      ["#sum-y", "0"],
      ["#sum-y", "-0.999999"],
      ["#sum-progress", "2"],
      [".sum-methods button:nth-child(2)"],
      ["#sum-y", "-3"],
      ["#sum-y", "-3.000001"],
      [".sum-methods button:nth-child(4)"],
      ["#sum-n", "15"],
      [".sum-methods button:nth-child(6)"],
      ["#sum-y", "-1"],
      [".sum-methods button:nth-child(7)"],
      ["#sum-y", "1"],
      [".sum-methods button:nth-child(8)"],
      ["#sum-n", "1"],
      ["#sum-n", "16"],
    ],
  },
  solids: {
    range: ".sl-dimensions .coeff:first-child input[type=range]",
    controls: ".sl-dimensions",
    formula: ".sl-areaRule",
    watch:
      ".sl-board, .sl-views, .sl-choices, .sl-metrics, .sl-area, .sl-volume, .sl-volumeRule, .sl-block, .sl-block .readout, .sl-block button, .sl-block input, .sl-dimensions .coeff, .sl-dimensions .coeff:first-child input, .sl-dimensions .coeff-note .readout",
    actions: [
      ["#sl-size-0", "99.999999"],
      ["#sl-size-0", "0.000001"],
      ["#sl-size-0", "0"],
      ["#sl-size-0", "-0.1"],
      ["#sl-size-0", "4"],
      [".sl-projection button:last-child"],
      [".sl-relations button:nth-child(2)"],
      [".sl-choices button:nth-child(2)"],
      ["#sl-size-2", "0.000001"],
      [".sl-choices button:nth-child(3)"],
      [".sl-choices button:nth-child(4)"],
      [".sl-choices button:nth-child(5)"],
      [".sl-choices button:nth-child(6)"],
      [".sl-choices button:nth-child(7)"],
      [".sl-choices button:nth-child(8)"],
      ["#sl-size-1", "0.000001"],
      [".sl-choices button:last-child"],
      ["#sl-size-0", "0.000001"],
    ],
  },
  sections: {
    range: ".sc-plane .coeff:first-child input[type=range]",
    controls: ".sc-controls",
    formula: ".sc-formula",
    watch:
      ".sc-board, .sc-views, .sc-presets, .sc-controls, .sc-plane, .sc-board .readout, .sc-panel .readout, .sc-table, .sc-relations, .sc-motion, .sc-explain, .sc-angles, .sc-angles output",
    actions: [
      ["#num-u", "4"],
      ["#num-v", "4"],
      ["#num-h", "8.999999"],
      ["#num-h", "1"],
      ["#num-u", "0.000001"],
      ["#num-v", "0"],
      ["#num-u", "1"],
      ["#num-v", "1"],
      ["#num-h", "2.999999"],
      ["#num-h", "3"],
      ["#num-h", "3.000001"],
      ["#num-u", "-3.999999"],
      ["#num-v", "3.999999"],
      ["#num-h", "-9.999999"],
      [".sc-presets button:nth-child(5)"],
      [".sc-presets button:nth-child(6)"],
      [".sc-presets button:nth-child(7)"],
      [".sc-presets button:nth-child(3)"],
      [".sc-views button:nth-child(2)"],
      [".sc-presets button:nth-child(4)"],
      [".sc-views button:nth-child(3)"],
      ["#num-t", "0.500001"],
      [".sc-bodies button:last-child"],
      [".sc-axes button:nth-child(2)"],
      ["#num-h", "10.000001"],
      ["#num-h", "0.1"],
    ],
    readouts: ".coeff label,.sc-angles output",
  },
  spatial: {
    range: ".sv-fields .coeff:first-child input[type=range]",
    controls: ".sv-fields",
    formula: ".sv-proof",
    watch:
      ".sv-board, .sv-views, .sv-modes, .sv-metrics, .sv-intro, .sv-tools, .sv-selection, .sv-steps, .sv-steps .readout, .sv-points, .sv-fields .readout",
    actions: [
      ["#sv-x", "0"],
      ["#sv-y", "0"],
      ["#sv-z", "0"],
      [".sv-tools button:last-child"],
      ["#sv-x", "0.000001"],
      ["#sv-y", "-99.999999"],
      ["#sv-z", "99.999999"],
      ["#sv-factor", "−99.999999"],
      [".sv-tools button:nth-child(2)"],
      [".sv-modes button:nth-child(2)"],
      [".sv-modes button:nth-child(3)"],
      ["#sv-factor", "0.000001"],
      [".sv-modes button:nth-child(4)"],
      [".sv-modes button:nth-child(5)"],
      [".sv-modes button:nth-child(6)"],
      [".sv-points button:nth-child(3)"],
      ["#sv-x", "100.000001"],
      ["#sv-x", "0"],
      ["#sv-y", "0"],
      ["#sv-z", "0"],
      [".sv-projection button:last-child"],
    ],
  },
  lines: {
    range: '[data-editor="ab"] .coeff:first-child input[type=range]',
    controls: ".lc-stack",
    formula: ".lc-formulas",
    watch:
      ".lc-board, .lc-picks, .lc-brief, .lc-mode, .lc-stack, .lc-hint, .lc-part, .lc-brief .readout, .lc-points .readout, .lc-formulas dd, .lc-proof .readout",
    actions: [
      ["#lc-Ax", "99.1"],
      ["#lc-Ay", "99"],
      ["#lc-Bx", "99.099999"],
      ["#lc-By", "-100"],
      ["#lc-Cx", "99"],
      ["#lc-Cy", "99"],
      ["#lc-r", "0.1"],
      ["#lc-Ax", "-99.999999"],
      ["#lc-Ay", "100.000001"],
      ["#lc-Ay", "99.999999"],
      ["#lc-r", "0"],
      ["#lc-r", "9.999999"],
      ['[data-editor="c"] .lc-units button:last-child'],
      ["#lc-r", "-99.999999999999"],
      ["#lc-r", "0.000000000001"],
      [".lc-samples button:nth-child(3)"],
      ['[data-editor="c"] .lc-units button:last-child'],
      ["#lc-r", "8.999999999999"],
      ["#lc-r", "9.000000000001"],
      [".lc-samples button:nth-child(2)"],
      [".lc-samples button:nth-child(1)"],
      [".lc-samples button:nth-child(4)"],
      [".lc-samples button:nth-child(5)"],
      [".lc-samples button:nth-child(6)"],
      [".lc-samples button:nth-child(7)"],
      [".lc-samples button:last-child"],
    ],
  },
  conics: {
    range: ".cn-editor .coeff input[type=range]",
    controls: ".cn-editor",
    formula: ".cn-equation",
    watch:
      ".cn-board, .cn-mode, .cn-brief, .cn-playbar, .cn-axis, .cn-formulas, .cn-proof, .cn-part, .cn-panel .readout, .cn-board .readout",
    actions: [
      ["#cn-a", "−2"],
      ["#cn-a", "100"],
      ["#cn-b", "0.000001"],
      ["#cn-θ", "-359.999999"],
      ["#cn-b", "100"],
      ["#cn-a", "3"],
      ["#cn-b", "0"],
      ["#cn-b", "2.999999"],
      [".cn-axis button:last-child"],
      [".cn-mode button:last-child"],
      ["#cn-a", "0"],
      ["#cn-b", "3"],
      ["#cn-a", "0.000001"],
      ["#cn-b", "99.999999"],
      ["#cn-t", "-3.999999"],
      [".cn-branch button:last-child"],
      ["#cn-t", "0"],
      ["#cn-b", "0"],
      ["#cn-a", "0"],
      ["#cn-a", "100"],
      ["#cn-b", "0.000001"],
    ],
  },
  parabola: {
    range: ".pa-curve .coeff:first-child input[type=range]",
    controls: ".pa-curve",
    formula: ".pa-equations",
    watch:
      ".pa-board, .pa-kind, .pa-picks, .pa-brief, .pa-line, .pa-editor, .pa-proof, .pa-rows, .pa-features, .pa-bounds, .pa-panel .readout, .pa-board .readout",
    actions: [
      ["#pa-p", "0.000001"],
      ["#pa-t", "-3.999999"],
      ["#pa-p", "0"],
      ["#pa-p", "-0.000001"],
      ["#pa-p", "2"],
      [".pa-opening button:nth-child(4)"],
      [".pa-opening button:first-child"],
      [".pa-mode button:first-child"],
      ["#pa-k", "1"],
      ["#pa-n", "0.999999"],
      ["#pa-n", "1"],
      ["#pa-n", "1.000001"],
      ["#pa-k", "0"],
      [".pa-tilt button:last-child"],
      [".pa-tilt button:first-child"],
      [".pa-mode button:nth-child(2)"],
      ["#pa-k", "99.123456"],
      ["#pa-h", "-98.654321"],
      ["#pa-j", "99.999999"],
      [".pa-kind button:nth-child(2)"],
      [".pa-mode button:nth-child(3)"],
      ["#pa-h", "0"],
      ["#pa-j", "0"],
      [".pa-kind button:last-child"],
      [".pa-mode button:first-child"],
      ["#pa-a", "4"],
      ["#pa-b", "2"],
      ["#pa-n", "1"],
      ["#pa-k", "0.499999"],
      ["#pa-k", "0.5"],
      ["#pa-k", "0.500001"],
      ["#pa-k", "0.5"],
      ["#pa-n", "0"],
    ],
  },
};

test.use({ deviceScaleFactor: 1 });
async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
  });
}

async function inspect(page, id, cfg, width, height) {
  await page.setViewportSize({ width, height });
  await settle(page);
  const range = page.locator(cfg.range).first();
  await range.evaluate((el) => {
    const box = el.getBoundingClientRect();
    scrollBy(
      0,
      box.y +
        box.height / 2 -
        innerHeight * (innerWidth <= 620 && innerHeight >= 700 ? 0.72 : 0.5),
    );
  });
  await settle(page);
  const box = await range.boundingBox();
  const y = box.y + box.height / 2;
  expect(
    await range.evaluate((el) => {
      const b = el.getBoundingClientRect();
      return (
        document.elementFromPoint(
          b.left + b.width / 2,
          b.top + b.height / 2,
        ) === el
      );
    }),
    id + " " + width + "px 滑块不能被吸顶图板或导航遮挡",
  ).toBe(true);
  const observer = await page
    .locator(".experiment")
    .evaluateHandle((root, cfg) => {
      const find = (s) => root.querySelector(s);
      const range = find(cfg.range),
        controls = find(cfg.controls),
        plot = find(cfg.plot || ".plot"),
        formula = find(cfg.formula);
      const targets = [
        range,
        controls,
        plot,
        formula,
        ...root.querySelectorAll(cfg.watch),
      ];
      if (
        !targets
          .slice(0, 4)
          .every((t) => t && t.getBoundingClientRect().height > 0)
      )
        throw Error("未找到完整的滑块、控制区、图板、公式");
      const watched = targets.map((t) => [
        t.className || t.id || t.tagName,
        t.getBoundingClientRect(),
      ]);
      const errors = new Set();
      const report = { frames: [], errors: [], maxBoxShift: 0 };
      let animation,
        phase = "开始";
      const sample = (time) => {
        const [r, c, p, f] = targets.map((t) => t.getBoundingClientRect());
        let shift = 0;
        for (let i = 0; i < targets.length; i++) {
          const el = targets[i],
            now = el.getBoundingClientRect(),
            [name, before] = watched[i];
          if (!el.isConnected) errors.add("测量中替换了 " + name);
          for (const k of ["x", "y", "width", "height"]) {
            const delta = Math.abs(now[k] - before[k]);
            if (delta > 0)
              errors.add(
                name + " " + k + " " + (now[k] - before[k]) + " " + phase,
              );
            shift = Math.max(shift, delta);
          }
        }
        report.maxBoxShift = Math.max(report.maxBoxShift, shift);
        const overflow = Math.max(
          0,
          document.documentElement.scrollWidth - innerWidth,
        );
        report.frames.push({
          t: time,
          phase,
          rangeY: r.y,
          controlsH: c.height,
          scrollX,
          scrollY,
          plotW: p.width,
          plotH: p.height,
          formulaH: f.height,
          overflow,
          shift,
        });
        for (const el of root.querySelectorAll(
          ".readout,button,input[type=text],th,td," +
            (cfg.readouts || ".coeff label"),
        )) {
          if (
            el.clientWidth > 0 &&
            (el.scrollWidth > el.clientWidth + 1 ||
              el.scrollHeight > el.clientHeight + 1)
          )
            errors.add(
              "读数溢出 " +
                el.className +
                " " +
                (el.value || el.textContent).trim().slice(0, 50) +
                " " +
                (el.scrollWidth - el.clientWidth) +
                "×" +
                (el.scrollHeight - el.clientHeight),
            );
        }
        animation = requestAnimationFrame(sample);
      };
      animation = requestAnimationFrame(sample);
      return {
        async step(label) {
          phase = label;
          await new Promise(requestAnimationFrame);
          return [
            range.value,
            plot.querySelector("svg")?.innerHTML || plot.innerHTML,
          ];
        },
        async inputs(actions) {
          for (const [selector, value] of actions) {
            const el =
              selector === "#theme"
                ? document.querySelector("#theme")
                : find(selector);
            if (!el || el.disabled) throw Error("操作缺失或已禁用 " + selector);
            phase = selector + " " + (value ?? "");
            if (value == null) el.click();
            else {
              el.value = value;
              el.dispatchEvent(new Event("input", { bubbles: true }));
            }
            await new Promise(requestAnimationFrame);
          }
        },
        async stop() {
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          cancelAnimationFrame(animation);
          report.errors = Array.from(errors);
          return report;
        },
      };
    }, cfg);
  const x = (ratio) => box.x + ratio * box.width;
  const start = await range.inputValue();
  const before = await page.locator("html").getAttribute("data-theme");
  const states = new Set(),
    plots = new Set();
  await page.mouse.move(x(0.14), y);
  await page.mouse.down();
  try {
    for (const ratio of [
      0.2, 0.33, 0.46, 0.58, 0.71, 0.84, 0.92, 0.73, 0.51, 0.31, 0.12,
    ]) {
      await page.mouse.move(x(ratio), y);
      const [v, plot] = await observer.evaluate(
        (o, r) => o.step("拖动 " + r),
        ratio,
      );
      states.add(v);
      plots.add(plot);
    }
  } finally {
    await page.mouse.up();
  }
  await observer.evaluate(
    (o, actions) => o.inputs(actions),
    [["#theme"], ...cfg.actions, [cfg.reset || ".reset"]],
  );
  const report = await observer.evaluate((o) => o.stop());
  await observer.dispose();
  expect(await page.locator("html").getAttribute("data-theme")).not.toBe(
    before,
  );
  expect(await range.inputValue(), "重置首项参数").toBe(start);
  expect(states.size, "连续拖动需要改变多个数值").toBeGreaterThan(4);
  expect(plots.size, "绘图须真实响应滑块").toBeGreaterThan(3);
  return {
    width,
    height,
    start,
    states: states.size,
    plots: plots.size,
    ...report,
  };
}
for (const [id, cfg] of Object.entries(cases)) {
  test(
    "窄屏和横屏边界尺寸 · " + id + " 逐帧验收",
    async ({ page, browserName }, info) => {
      test.setTimeout(180000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto("./#" + id);
      await expect(page.locator(cfg.range).first()).toBeVisible();
      const reports = [];
      for (const [width, height] of views) {
        const r = await inspect(page, id, cfg, width, height);
        reports.push(r);
        if (r.errors.length) console.log(width + "px", r.errors.slice(0, 4));
      }
      if (process.env.LAYOUT_EVIDENCE) {
        await mkdir(process.env.LAYOUT_EVIDENCE, { recursive: true });
        await writeFile(
          join(process.env.LAYOUT_EVIDENCE, id + "-" + browserName + ".json"),
          JSON.stringify(reports),
        );
      }
      const frames = reports.flatMap((r) => r.frames);
      const maxShift = Math.max(...reports.map((r) => r.maxBoxShift));
      const drift = (k) =>
        Math.max(
          ...reports.map(({ frames: f }) =>
            Math.max(...f.map((v) => Math.abs(v[k] - f[0][k]))),
          ),
        );
      const numbers = {
        rangeY: drift("rangeY"),
        controlsH: drift("controlsH"),
        scrollX: drift("scrollX"),
        scrollY: drift("scrollY"),
        plotW: drift("plotW"),
        plotH: drift("plotH"),
        formulaH: drift("formulaH"),
        overflow: Math.max(...frames.map((f) => f.overflow)),
        maxShift,
      };
      console.log(
        "矩阵 " +
          id +
          " " +
          info.project.name +
          " " +
          frames.length +
          " 帧，最大位移 " +
          maxShift +
          " CSS px " +
          JSON.stringify(numbers),
      );
      expect(errors).toEqual([]);
      expect(
        reports.flatMap((r) =>
          r.errors.slice(0, 5).map((x) => r.width + "px " + x),
        ),
      ).toEqual([]);
      expect(
        reports.every((r) => r.frames.length >= cfg.actions.length + 12),
      ).toBe(true);
      for (const [metric, value] of Object.entries(numbers))
        expect(value, metric + " CSS px").toBe(0);
    },
  );
}
