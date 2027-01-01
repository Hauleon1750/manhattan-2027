import { test, expect } from "@playwright/test";

const errors = new WeakMap();
test.beforeEach(({ page }) => {
  const list = [];
  page.on("pageerror", (e) => list.push(e.message));
  errors.set(page, list);
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));

async function open(page, id) {
  await page.goto("./#" + id);
  await expect(page.locator(".experiment .plot svg").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}
async function edit(page, names, values) {
  await page.locator(".experiment").evaluate(
    (root, [names, values]) => {
      [...names].forEach((name, i) => {
        const field = root.querySelector(
          (/\d/.test(name) ? "#tri-field-" : "#num-") + name,
        );
        field.value = String(values[i]);
        field.dispatchEvent(new Event("input", { bubbles: true }));
        if (field.getAttribute("aria-invalid") === "true")
          throw Error("输入无效 " + name + "=" + values[i]);
      });
    },
    [names, values],
  );
}
async function visibleReadings(page) {
  const issues = await page.locator(".experiment").evaluate(async (root) => {
    await new Promise(requestAnimationFrame);
    const out = [];
    for (const el of root.querySelectorAll(
      ".readout, th, td, input[type=text], button",
    )) {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (w && h && (el.scrollWidth > w + 1 || el.scrollHeight > h + 1))
        out.push([
          el.className,
          el.value || el.textContent,
          el.scrollWidth - w,
          el.scrollHeight - h,
        ]);
    }
    if (document.documentElement.scrollWidth > innerWidth)
      out.push("页面横向溢出");
    return out;
  });
  expect(issues).toEqual([]);
}

test("精确解集 · 循环小数重根、根式和长端点的精确式与简读同时可见", async ({
  page,
}) => {
  for (const id of ["curve", "inequality"]) {
    await open(page, id);
    if (id === "inequality") await page.getByLabel("小于等于零").click();
    await edit(page, "abc", [9, -6, 1]);
    await expect(page.locator(".root-values")).toHaveText("1/3（重根）");
    await expect(page.locator(".quad-equations")).toContainText(
      "x₀ = 1/3 ≈ 0.333333333333",
    );
    if (id === "inequality")
      await expect(page.locator(".answer")).toHaveText("{1/3}");
    else await expect(page.locator(".vertex")).toHaveText("(1/3, 0)");
    await visibleReadings(page);
    const box = await page.locator(".quad-equations").boundingBox();
    for (const tuple of [
      [0.000001, 100, 0.000001],
      [0.000001, 0.999998, -0.999998],
      [-99.999997, 99.999998, 99.999999],
      [99.999999, 0.020003, 0.000001],
    ]) {
      await edit(page, "abc", tuple);
      await expect(page.locator(".root-title")).toHaveText("零点≈");
      await expect(page.locator(".quad-equations > div")).toHaveText([
        /x₁ = .*√.*≈/,
        /x₂ = .*√.*≈/,
      ]);
      if (id === "inequality") {
        await expect(page.locator(".quad-indexed")).toContainText("x₁");
        await expect(page.locator(".quad-indexed")).toContainText("x₂");
      }
      await visibleReadings(page);
      expect(await page.locator(".quad-equations").boundingBox()).toEqual(box);
    }
    await edit(page, "abc", [0, 0, 0]);
    await expect(page.locator(".quad-equations")).toContainText("每个实数");
    await expect(page.locator(".root-title")).toHaveText("零点");
  }
});

test("近驻点 · 表内候选值相同精度，最大最小的位置仍依解析判定", async ({
  page,
}) => {
  await open(page, "extrema");
  const row = page.locator(".ex-comparisons tbody tr:visible");
  await page.getByRole("button", { name: "指数", exact: true }).click();
  await edit(page, "axuv", [2.6929, 1.6929, 1.692899, 1.692901]);
  await expect(row.locator("td:nth-child(3)")).toHaveText(
    Array(3).fill("≈ −5.43522001014"),
  );
  await expect(row.locator("td:last-child")).toHaveText(["—", "最小", "最大"]);
  await visibleReadings(page);
  await page.getByRole("button", { name: "对数", exact: true }).click();
  await edit(page, "axuv", [0.367851, 2, 2, 2.718492]);
  await expect(row.nth(1)).toContainText("0.0000773141081704");
  await expect(row.nth(2)).toContainText("0.0000773141081704");
  await expect(row.locator("td:last-child")).toHaveText(["最小", "最大", "—"]);
  await visibleReadings(page);
});

test("三角形 · 接近直角时余弦修正项与锐钝关系不能切换成勾股等式", async ({
  page,
}) => {
  await open(page, "triangle");
  for (const [mode, params, i, sign] of [
    ["SSS", [93.222358, 65.918161, 65.918162], 0, "<"],
    ["SAS", [82.536763, 79.724391, 15], 1, "<"],
    ["SSA", [88.063572, 50.843527, 60], 2, "<"],
    ["SSA", [88.063573, 50.843527, 60], 2, ">"],
    ["SSS", [3, 4, 5], 2, "="],
  ]) {
    await page.locator(".tri-modes button").filter({ hasText: mode }).click();
    await edit(page, "012", params);
    await page.locator(".tri-pairs button").nth(i).click();
    await expect(page.locator('[data-law="comparison"]')).toContainText(
      "abc"[i] + "² " + sign,
    );
    await expect(page.locator('[data-law="reason"]')).toContainText(
      sign === "<" ? "锐角" : sign === ">" ? "钝角" : "勾股定理",
    );
    await visibleReadings(page);
  }
});

test("常值与分配律 · 极小非零数保留符号与科学记数，精确消去时仍显示零", async ({
  page,
}) => {
  await open(page, "sine");
  await edit(page, "Aωφk", [82.536763, 0, "5π/12", -79.724391]);
  await expect(page.locator(".sine-now")).toContainText(
    /≈ −1\.325720405×10⁻¹⁵/,
  );
  await expect(page.locator(".bounds")).toContainText(
    "约为 {−1.325720405×10⁻¹⁵}",
  );
  await visibleReadings(page);
  await edit(page, "Aωφk", [2, 0, "π/6", -1]);
  await expect(page.locator(".bounds")).toHaveText("{0}");
  await open(page, "dot-product");
  await page.locator(".dot-mode button").last().click();
  await edit(page, "rsθ", [79.724391, 82.536763, 165]);
  await expect(page.locator('[data-dot="distribute"]')).toContainText(
    /1\.056922519×10⁻¹³/,
  );
  await visibleReadings(page);
  await edit(page, "rsθ", [1, 2, 120]);
  await expect(page.locator('[data-dot="distribute"]')).toHaveText(/= 0$/);
});

test("对应对象 · 复数乘除的旋转、水平线上的对应点与线性组合的等号", async ({
  page,
}) => {
  await open(page, "complex");
  await edit(page, "abcd", [3, 1, 0, 1]);
  await page.locator(".v-pick button").last().click();
  await page.locator(".cx-ops button").nth(2).click();
  await expect(page.locator('[data-cx="geometry"]')).toHaveText(
    /^z₁.*逆时针.*90°/,
  );
  await page.locator(".cx-ops button").nth(3).click();
  await expect(page.locator('[data-cx="geometry"]')).toHaveText(
    /^z₁.*顺时针.*90°/,
  );
  await visibleReadings(page);
  await open(page, "transform");
  await edit(page, "hkba", [2, 0, 1, 0]);
  await expect(page.locator(".translation")).toHaveText("◇ 右移 2");
  await expect(page.locator(".point")).toHaveText("(3, 0)");
  await visibleReadings(page);
  await open(page, "vectors");
  await page.locator(".v-ops button").last().click();
  await edit(page, "xyuvλμ", [100, -100, 0.000001, -0.000001, 100, 0.000001]);
  await expect(page.locator(".v-proof")).toContainText("≈ 10000");
  await expect(page.locator(".v-proof")).toContainText("≈ −10000");
  await visibleReadings(page);
});

test("窄屏和横屏边界尺寸 · 宽字体下长小数零点、分数轴与顶点都能完整阅读", async ({
  page,
}) => {
  await open(page, "curve");
  await page.addStyleTag({
    content:
      'html:root{--serif: "DejaVu Serif", serif;font-family: "DejaVu Sans", "Noto Sans CJK SC", sans-serif;}',
  });
  for (const [width, height] of [
    [320, 640],
    [360, 800],
    [375, 812],
    [412, 915],
    [800, 360],
    [812, 375],
    [930, 980],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    for (const values of [
      [0.000003, -99.993333, -0.000103],
      [99.999999, 0.000231, 0],
      [-99.999997, 99.999998, 99.999999],
      [9, -6, 1],
    ]) {
      await edit(page, "abc", values);
      await visibleReadings(page);
    }
  }
});
test("临界读数 · 缺口右侧的近根和空心端点在同一视图可区分", async ({
  page,
}, info) => {
  if (info.project.name !== "desktop")
    await page.setViewportSize({ width: 320, height: 640 });
  await open(page, "applications");
  await page.getByRole("button", { name: "缺口", exact: true }).click();
  await page.locator("#num-a").fill("0.999999");
  for (const view of ["原函数", "水平线"]) {
    await page.getByRole("button", { name: view, exact: true }).click();
    const plot = page.locator(".ap-upper");
    await expect(plot).toContainText("0 不取，右侧 1 根");
    const [ring, dot] = await Promise.all([
      plot.locator('[data-ap-limit="true"] circle').boundingBox(),
      plot.locator('[data-ap-root="cross"] circle').boundingBox(),
    ]);
    expect(ring.width).toBeGreaterThan(dot.width);
    expect(
      Math.abs(ring.x + ring.width / 2 - dot.x - dot.width / 2),
    ).toBeLessThan(0.1);
    await visibleReadings(page);
    await page.locator("#theme").click();
  }
  await page.locator("#num-a").fill("1");
  await expect(page.locator(".ap-upper")).not.toContainText("右侧 1 根");
  await expect(page.locator("[data-ap-root]")).toHaveCount(0);
});

test("临界读数 · 分数累加、零和条件、裂项与累乘首个无定义项", async ({
  page,
}, info) => {
  if (info.project.name !== "desktop")
    await page.setViewportSize({ width: 320, height: 640 });
  await open(page, "sequences");
  const pick = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await pick("等比与递推");
  await page.locator("#seq-first").fill("392049/400000");
  await page.locator("#seq-step").fill("1/50");
  await page.locator("#seq-count").fill("11");
  await pick("全览");
  await expect(page.locator('[data-seq="addition"]')).toHaveText(
    /上一步 ≈1\.00012，.*累计 ≈1\.00012$/,
  );
  await visibleReadings(page);
  await page.locator("#seq-count").fill("10");
  await page.locator("#seq-step").fill("-0.999999");
  await pick("和求首项");
  await page.locator("#seq-target").fill("0");
  await expect(page.locator('[data-seq="rule"]')).toContainText("要求 a₁ = 0");
  await visibleReadings(page);
  await page.locator("#theme").click();
  await open(page, "sums");
  for (const [i, suffix] of [
    [1, "₃"],
    [5, "₅"],
  ]) {
    await page.locator(".sum-methods button").nth(i).click();
    await page.locator("#sum-x").fill("1");
    await page.locator("#sum-n").fill("5");
    await page.locator("#sum-y").fill("-4");
    await expect(page.locator('[data-sum="selectedName"]')).toHaveText(
      "当前项 a" + suffix,
    );
    await expect(page.locator('[data-sum="selected"]')).toHaveText("无定义");
    await visibleReadings(page);
  }
});
