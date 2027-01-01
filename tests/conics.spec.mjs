import { test, expect } from "@playwright/test";
import { positionBoard, moveVertex } from "./geometry-actions.mjs";
const read = (page, key) => page.locator('[data-cn="' + key + '"]');
const field = (page, key) => page.locator("#cn-" + key);
const slider = (page, i) => page.locator(".cn-editor input[type=range]").nth(i);
const button = (page, name) =>
  page.locator(".experiment").getByRole("button", { name, exact: true });
const point = (page, name = "P") =>
  page.locator('.cn-plot [data-cn-point="' + name + '"] circle');
const guide = (page, key) =>
  page.locator('.cn-plot [data-cn-guide="' + key + '"]');
const click = (page, name) => button(page, name).click();
const tap = (el) => el.evaluate((b) => b.click());
const show = (page) => page.locator(".cn-plot svg");
const play = (page) => page.locator(".cn-play");
async function open(page, id = "") {
  await page.goto("./#conics" + (id ? "?example=" + id : ""));
  await expect(show(page)).toBeVisible();
}
async function apply(page, values) {
  await page.evaluate((data) => {
    for (const [key, value] of Object.entries(data)) {
      const field = document.getElementById("cn-" + key);
      field.value = String(value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }, values);
}
test("椭圆与双曲线 · 焦半径、坐标、输入撤销、变号与辅助图层", async ({
  page,
}) => {
  await open(page);
  await expect(read(page, "equation")).toHaveText("x²/25 + y²/9 = 1");
  await expect(read(page, "invariant")).toHaveText("PF₁ + PF₂ = 10");
  await expect(read(page, "d1")).toHaveText("PF₁ ≈ 7");
  await expect(read(page, "d2")).toHaveText("PF₂ ≈ 3");
  await expect(page.locator(".cn-formulas")).toContainText("e = 4/5");
  await expect(guide(page, "directrix")).toHaveCount(2);
  await expect(point(page, "H")).toBeVisible();
  await click(page, "焦点三角形");
  await expect(page.locator("[data-cn-triangle]")).toHaveCount(0);
  await click(page, "准线与渐近线");
  await click(page, "两轴标记");
  await expect(page.locator(".cn-plot [data-cn-guide]")).toHaveCount(0);
  await field(page, "a").fill("99.123456");
  await expect(slider(page, 0)).toHaveValue("99.123456");
  await expect(read(page, "invariant")).toHaveText("PF₁ + PF₂ = 198.246912");
  for (const token of ["-5.1", "10.1234567", "100.000001", "1/0"]) {
    await field(page, "a").fill(token);
    await expect(field(page, "a")).toHaveAttribute("aria-invalid", "true");
    await expect(read(page, "invariant")).toHaveText("PF₁ + PF₂ = 198.246912");
    await expect(play(page)).toBeDisabled();
  }
  await field(page, "a").press("Escape");
  await expect(field(page, "a")).toHaveValue("99.123456");
  await field(page, "θ").fill("−359.123456");
  await expect(slider(page, 2)).toHaveValue("-359.123456");
  await click(page, "角度 θ变号");
  await expect(field(page, "θ")).toHaveValue("359.123456");
  await click(page, "重置");
  await expect(point(page, "H")).toBeVisible();
  await expect(field(page, "a")).toHaveValue("5");
  await expect(field(page, "θ")).toHaveValue("60");
  await click(page, "短轴端");
  await expect(page.locator(".cn-formulas")).toContainText("S = c|y| ≈ 12");
  await click(page, "长轴端");
  await expect(page.locator(".cn-formulas")).toContainText("三点共线");
});

test("椭圆与双曲线 · 两支独立、左右上下切换和有向距离差", async ({ page }) => {
  await open(page);
  await click(page, "双曲线");
  await expect(page.locator(".cn-plot [data-cn-branch]")).toHaveCount(2);
  await expect(guide(page, "asymptote")).toHaveCount(2);
  await expect(read(page, "d1")).toHaveText("PF₁ ≈ 9.25");
  await expect(read(page, "d2")).toHaveText("PF₂ ≈ 3.25");
  await expect(read(page, "second")).toContainText("PF₁ − PF₂ = 6");
  await click(page, "左支");
  await expect(read(page, "d1")).toHaveText("PF₁ ≈ 3.25");
  await expect(read(page, "second")).toContainText("PF₂ − PF₁ = 6");
  await click(page, "焦点在 y 轴");
  await expect(button(page, "下支")).toHaveAttribute("aria-pressed", "true");
  await expect(read(page, "equation")).toHaveText("y²/9 − x²/16 = 1");
  await expect(read(page, "relation")).toHaveText("c² = a² + b² = 25");
  await expect(page.locator(".cn-formulas")).toContainText("P ≈ (3, −3.75)");
  await expect(page.locator(".cn-formulas")).toContainText("y = ±(3/4)x");
  await click(page, "上支");
  await field(page, "t").fill("-3.123456");
  await expect(slider(page, 2)).toHaveValue("-3.123456");
  await expect(read(page, "invariant")).toHaveText("|PF₁ − PF₂| = 6");
  await click(page, "椭圆");
  await expect(field(page, "θ")).toHaveValue("60");
  await click(page, "双曲线");
  await expect(field(page, "t")).toHaveValue("-3.123456");
  await expect(read(page, "status")).toContainText("上支");
});

test("椭圆与双曲线 · 不合法半轴、圆、极薄椭圆、远准线和退化射线", async ({
  page,
}) => {
  await open(page);
  await apply(page, { a: 3, b: 5 });
  await expect(read(page, "status")).toContainText("a < b");
  await expect(point(page)).toHaveCount(0);
  await expect(play(page)).toBeDisabled();
  await click(page, "互换半轴与方向");
  await expect(read(page, "equation")).toHaveText("y²/25 + x²/9 = 1");
  await apply(page, { b: 5 });
  await expect(read(page, "eShort")).toHaveText("e = 0");
  await expect(guide(page, "directrix")).toHaveCount(0);
  await expect(point(page, "O")).toBeVisible();
  await apply(page, { a: 100, b: 99.999999 });
  await expect(guide(page, "directrix")).toHaveCount(0);
  await expect(page.locator(".cn-view")).toContainText("准线在画面外");
  await click(page, "全景");
  await expect(guide(page, "directrix")).toHaveCount(2);
  await apply(page, { a: 100, b: 0.000001, θ: 0 });
  await expect(read(page, "eShort")).toHaveText("e < 1");
  await expect(read(page, "d2")).toHaveText("PF₂ ≈ 5×10⁻¹⁵");
  await apply(page, { b: 0 });
  await expect(page.locator('[data-cn-degenerate="segment"]')).toHaveCount(1);
  await click(page, "双曲线");
  await apply(page, { a: 100, b: 0.000001, t: 0 });
  await expect(read(page, "eShort")).toHaveText("e > 1");
  for (const [a, b, name] of [
    [3, 0, "射线"],
    [0, 3, "垂直平分线"],
    [0, 0, "全平面"],
  ]) {
    await apply(page, { a, b });
    await expect(read(page, "status")).toContainText(name);
    if (name === "全平面")
      await expect(page.locator(".cn-view")).toContainText("任一点");
    await expect(page.locator(".cn-plot [data-cn-branch]")).toHaveCount(0);
    await expect(point(page)).toHaveCount(0);
  }
  await click(page, "重置");
  await expect(point(page)).toBeVisible();
});

test("椭圆与双曲线 · 动点触摸拖动、跨支投影和图外滚动互不冲突", async ({
  page,
}, info) => {
  test.setTimeout(60000);
  const touch = info.project.name === "android";
  await open(page);
  const drag = async (dx, dy) => {
    await positionBoard(page);
    const box = await point(page).boundingBox();
    const p = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const start = await page.evaluate(() => scrollY);
    await moveVertex(page, p, dx, dy, touch);
    expect(await page.evaluate(() => scrollY)).toBe(start);
  };
  await drag(-37, 18);
  const theta = Number(await field(page, "θ").inputValue());
  expect(Math.abs(theta - 60)).toBeGreaterThan(0.2);
  await expect(slider(page, 2)).toHaveValue(String(theta));
  const distance = async (key) =>
    Number((await read(page, key).textContent()).split("≈ ")[1]);
  expect((await distance("d1")) + (await distance("d2"))).toBeCloseTo(10, 6);
  await click(page, "双曲线");
  await positionBoard(page);
  const root = await show(page).boundingBox(),
    p = await point(page).boundingBox();
  await drag(root.x + root.width - 2 * p.x - p.width, 16);
  await expect(button(page, "左支")).toHaveAttribute("aria-pressed", "true");
  await expect(field(page, "t")).not.toHaveValue("0.75");
  const t = await field(page, "t").inputValue();
  await expect(slider(page, 2)).toHaveValue(t);
  expect((await distance("d2")) - (await distance("d1"))).toBeCloseTo(6, 6);
  await click(page, "焦点在 y 轴");
  await drag(-19, -17);
  await expect(field(page, "t")).not.toHaveValue(t);
  if (touch) {
    await positionBoard(page);
    const box = await show(page).boundingBox();
    const start = await page.evaluate(() => scrollY);
    const old = await field(page, "t").inputValue();
    await moveVertex(
      page,
      { x: box.x + 8, y: box.y + box.height * 0.67 },
      0,
      -61,
      true,
    );
    await expect
      .poll(() => page.evaluate(() => scrollY))
      .toBeGreaterThan(start);
    await expect(field(page, "t")).toHaveValue(old);
  }
});

test("椭圆与双曲线 · 描点播放、暂停继续、定步回退和手动中断", async ({
  page,
}) => {
  await open(page);
  await positionBoard(page);
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
  const toggle = () => tap(play(page));
  await toggle();
  await expect(field(page, "θ")).toHaveValue("0");
  await page.clock.runFor(480);
  await toggle();
  await expect(play(page)).toHaveText("继续");
  const theta = Number(await field(page, "θ").inputValue());
  expect(theta).toBeGreaterThan(10);
  await page.clock.runFor(460);
  await expect(field(page, "θ")).toHaveValue(String(theta));
  await toggle();
  await page.clock.runFor(440);
  expect(Number(await field(page, "θ").inputValue())).toBeGreaterThan(theta);
  await expect(page.locator('[data-cn-trace="ellipse"]')).toBeVisible();
  await apply(page, { θ: 90 });
  await page.clock.runFor(500);
  await expect(field(page, "θ")).toHaveValue("90");
  await expect(page.locator("[data-cn-trace]")).toHaveCount(0);
  await tap(button(page, "双曲线"));
  await tap(button(page, "起点"));
  await expect(field(page, "t")).toHaveValue("-2");
  for (let i = 0; i < 4; i++) await tap(button(page, "下一步"));
  await expect(field(page, "t")).toHaveValue("2");
  await expect(page.locator("[data-cn-trace]")).toHaveCount(1);
  await tap(button(page, "下一步"));
  await expect(field(page, "t")).toHaveValue("-1");
  await expect(button(page, "左支")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-cn-trace]")).toHaveCount(2);
  await tap(button(page, "上一步"));
  await expect(page.locator("[data-cn-trace]")).toHaveCount(1);
  await tap(button(page, "终点"));
  await expect(play(page)).toHaveText("重播");
  await toggle();
  await expect(button(page, "右支")).toHaveAttribute("aria-pressed", "true");
  await expect(field(page, "t")).toHaveValue("-2");
});

test("椭圆与双曲线 · 离心率演示按 b² 演变，固定长半轴和视野", async ({
  page,
}) => {
  await open(page);
  await click(page, "离心率变化");
  await click(page, "起点");
  await expect(read(page, "eShort")).toHaveText("e = 0");
  const ring = page.locator('[data-cn-curve="ellipse"]');
  const radius = await ring.getAttribute("rx");
  let previous = 5;
  for (let i = 1; i <= 8; i++) {
    await tap(button(page, "下一步"));
    const b = Number(await field(page, "b").inputValue());
    expect(b).toBeLessThan(previous);
    expect(b * b).toBeCloseTo(25 * (1 - i / 8) + (0.25 * i) / 8, 4);
    await expect(slider(page, 1)).toHaveValue(String(b));
    await expect(ring).toHaveAttribute("rx", radius);
    await expect(field(page, "a")).toHaveValue("5");
    previous = b;
  }
  await expect(read(page, "eShort")).toHaveText("e ≈ 0.9949874");
  await click(page, "双曲线");
  await click(page, "起点");
  await expect(field(page, "b")).toHaveValue("0.3");
  await click(page, "终点");
  await expect(field(page, "b")).toHaveValue("6");
  await expect(read(page, "eShort")).toHaveText("e ≈ 2.236068");
  await click(page, "椭圆");
  await apply(page, { a: 0.000001, b: 0.000001 });
  await expect(play(page)).toBeDisabled();
  await expect(page.locator(".cn-help")).toContainText("请增大 a");
});

test("椭圆与双曲线 · 题目载入、自由实验室反复进出与播放清理", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./#methods");
  const item = page
    .locator("details.lesson")
    .filter({ has: page.locator('a[href="#conics?example=5"]') });
  await item.locator("summary").click();
  await item.locator("a").click();
  await expect(read(page, "status")).toContainText("下支");
  await expect(page.locator(".lesson[open]")).toContainText("从渐近线");
  await click(page, "播放");
  await page.locator('nav a[href="#lab"]').click();
  const tab = page
    .locator(".tabs")
    .getByRole("button", { name: "椭圆与双曲线实验室", exact: true });
  await tab.click();
  await page.locator('[data-cn-example="7"]').click();
  await expect(page.locator(".cn-solution")).toContainText("共焦点");
  await expect(read(page, "invariant")).toHaveText("|PF₁ − PF₂| = 4.8");
  await click(page, "播放");
  await page.locator(".tabs button").first().click();
  await expect(show(page)).toHaveCount(0);
  await tab.click();
  await expect(field(page, "θ")).toHaveValue("60");
  await expect(page.locator(".cn-solution")).toBeHidden();
  await expect(play(page)).toHaveText("播放");
  expect(errors).toEqual([]);
});

test("椭圆与双曲线 · 逐帧检查长公式、细长曲线、双支切换与无效半轴", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await open(page);
  const { width: w, height: h } = page.viewportSize();
  const sizes =
    info.project.name === "desktop"
      ? [[w, h, "light"]]
      : [
          [320, 640, "dark"],
          [h, w, "light"],
        ];
  for (const [width, height, theme] of sizes) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: theme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await tap(button(page, "重置"));
    await positionBoard(page);
    const stats = await page.locator(".experiment").evaluate(async (root) => {
      const all = (s) => [...root.querySelectorAll(s)];
      const one = (s) => root.querySelector(s);
      const nodes = all(
        ".cn-panel,.cn-editor,.cn-board,.cn-plot,.cn-brief,.cn-title,.cn-formulas,.cn-equation,.cn-proof,.cn-steps,.segments,.readout,input,button",
      );
      const text = all(".readout,input[type=text],label,button,dt");
      const ranges = all("input[type=range]"),
        fields = all("input[type=text]");
      const positions = () => [
        scrollY,
        scrollX,
        document.documentElement.scrollHeight,
        ...nodes.flatMap((node) => {
          const { x, y, width, height } = node.getBoundingClientRect();
          return [x, y, width, height];
        }),
      ];
      const initial = positions(),
        samples = new Set(),
        states = new Set(),
        errors = new Set();
      let frames = 0,
        shift = 0;
      const measure = async () => {
        await new Promise(requestAnimationFrame);
        frames++;
        states.add(one('[data-cn="status"]').textContent);
        samples.add(one(".cn-plot svg").innerHTML);
        shift = Math.max(
          shift,
          ...positions().map((n, i) => Math.abs(n - initial[i])),
        );
        for (const el of text) {
          if (
            el.scrollWidth > el.clientWidth + 1 ||
            el.scrollHeight > el.clientHeight + 1
          )
            errors.add(el.value || el.textContent || el.className);
        }
        if (document.documentElement.scrollWidth > innerWidth)
          errors.add("页面横向溢出");
        if (nodes.some((el) => !el.isConnected)) errors.add("控件被替换");
        const marks = all(".cn-plot text"),
          boxes = marks.map((el) => el.getBBox());
        const view = one(".cn-plot svg").viewBox.baseVal;
        boxes.forEach((b, i) => {
          if (
            b.x < 0 ||
            b.y < 0 ||
            b.x + b.width > view.width ||
            b.y + b.height > view.height
          )
            errors.add("图示出界 " + marks[i].textContent);
          boxes.slice(0, i).forEach((a, j) => {
            if (
              a.x + a.width > b.x &&
              b.x + b.width > a.x &&
              a.y + a.height > b.y &&
              b.y + b.height > a.y
            )
              errors.add(
                "标签相交 " +
                  marks[i].textContent +
                  "、" +
                  marks[j].textContent,
              );
          });
        });
        for (let i = 0; i < 3; i++)
          if (
            fields[i].getAttribute("aria-invalid") !== "true" &&
            Number(fields[i].value) !== ranges[i].valueAsNumber
          )
            errors.add(
              "滑块与读数不同步 " + fields[i].value + " / " + ranges[i].value,
            );
      };
      const edit = (el, n) => {
        el.value = String(n);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      };
      await measure();
      for (const mode of all(".cn-mode button")) {
        mode.click();
        await measure();
        for (let i = 0; i <= 10; i++) {
          edit(ranges[1], i);
          await measure();
        }
        for (const series of [
          [99.123456, 99.123455, -3.999999],
          [100, 0.000001, 0],
          [0.000001, 100, 4],
          [100, 99.999999, 3.234567],
          [0, 0, 1],
          [0, 3, -2],
          [3, 0, 1],
          [0.000001, 0.000001, 0.000001],
          ["", "-8", "-500.1234567"],
          [5, 3, -0.75],
        ]) {
          series.forEach((value, i) => edit(fields[i], value));
          await measure();
        }
        all(".cn-axis button")[1].click();
        for (const branch of all(".cn-branch button")) {
          branch.click();
          await measure();
        }
        for (const motion of all(".cn-motion button")) {
          motion.click();
          all(".cn-steps button")[0].click();
          await measure();
          for (let i = 0; i < 8; i++) {
            all(".cn-steps button")[2].click();
            await measure();
          }
        }
        one(".reset").click();
        await measure();
      }
      return {
        frames,
        shift,
        errors: [...errors],
        images: samples.size,
        statuses: states.size,
      };
    });
    expect(stats.errors).toEqual([]);
    expect(stats.shift).toBe(0);
    expect(stats.images).toBeGreaterThan(35);
    expect(stats.statuses).toBeGreaterThan(8);
    console.log(
      "conics",
      width + "×" + height,
      theme,
      stats.frames + " 帧，最大位移 " + stats.shift + " CSS px",
    );
  }
});

test("椭圆与双曲线 · 宽字形下的极小焦半径、距离差与离心率完整显示", async ({
  page,
}) => {
  await open(page);
  await page
    .locator(".cn-board")
    .evaluate((el) => el.style.setProperty("--serif", '"DejaVu Serif", serif'));
  for (const [width, height] of [
    [320, 640],
    [412, 915],
    [430, 932],
    [812, 375],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await tap(button(page, "重置"));
    const metrics = () =>
      page.locator(".cn-brief").evaluate(async (el) => {
        await document.fonts.ready;
        await new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        );
        return {
          height: el.getBoundingClientRect().height,
          issues: [...el.querySelectorAll(".readout")]
            .filter(
              (n) =>
                n.scrollHeight > n.clientHeight ||
                n.scrollWidth > n.clientWidth,
            )
            .map((n) => n.textContent),
        };
      });
    const initial = await metrics();
    expect(initial.issues).toEqual([]);
    await apply(page, { a: 100, b: 0.000001, θ: -359.999999 });
    await expect(read(page, "d2")).toContainText("×10⁻¹⁴");
    expect(await metrics(), width + " 焦半径").toEqual(initial);
    await apply(page, { a: 3, b: 2.999999 });
    await expect(read(page, "eShort")).toContainText("0.0008164965");
    expect(await metrics(), width + " 离心率").toEqual(initial);
    await tap(button(page, "双曲线"));
    for (const a of [0.000001, 99.999999]) {
      await apply(page, { a, b: 3, t: -3.999999 });
      await expect(read(page, "invariant")).toHaveText(
        "|PF₁ − PF₂| = " + (a < 1 ? "0.000002" : "199.999998"),
      );
      expect(await metrics(), width + " 距离差").toEqual(initial);
    }
  }
});
