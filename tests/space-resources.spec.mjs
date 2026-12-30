import { test, expect } from "@playwright/test";

// Measure synchronous, complete drawing submissions. A subsequent resize
// notification or font swap is a separate frame, not a duplicate initialization.
async function inspectScene(page) {
  await page.addInitScript(() => {
    const observers = new Set();
    const submissions = [];
    let current;
    window.ResizeObserver = class extends window.ResizeObserver {
      observe(el, ...args) {
        if (el.matches(".sl-plot,.sc-plot,.sv-plot")) observers.add(this);
        return super.observe(el, ...args);
      }
      disconnect() {
        observers.delete(this);
        return super.disconnect();
      }
    };
    const key = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
    Object.defineProperty(Element.prototype, "innerHTML", {
      ...key,
      set(markup) {
        if (
          typeof markup === "string" &&
          markup.startsWith("<svg ") &&
          /data-s(p=|c-|v-)/.test(markup)
        ) {
          if (!current) {
            current = { count: 0 };
            submissions.push(current);
            queueMicrotask(() => {
              current = undefined;
            });
          }
          current.count++;
        }
        key.set.call(this, markup);
      },
    });
    window.sceneStats = () => {
      // An explicit read separates consecutive inputs in the same task.
      // The next draw must not append to an already returned batch.
      current = undefined;
      return {
        observed: observers.size,
        renders: submissions.splice(0).map((s) => s.count),
      };
    };
  });
}

test("三维加载 · 首次解析只画目标图，重复切换时释放三个空间观察器", async ({
  page,
}) => {
  await inspectScene(page);
  await page.goto("./#lab");
  const state = () => page.evaluate(() => window.sceneStats());
  const next = page.locator(".tabs button").first();
  const rounds = [];
  for (let round = 0; round < 2; round++) {
    for (const [title, plot] of [
      ["立体几何基础与三维实验室", ".sl-plot"],
      ["空间位置关系与动态截面实验室", ".sc-plot"],
      ["空间向量与立体几何综合实验室", ".sv-plot"],
    ]) {
      await page
        .getByRole("button", { name: title, exact: true })
        .evaluate((button) => button.click());
      const current = page.locator(plot + " svg");
      await expect(current).toBeVisible();
      expect(await current.evaluate((svg) => svg.namespaceURI)).toBe(
        "http://www.w3.org/2000/svg",
      );
      const { observed, renders } = await state();
      expect(observed).toBe(1);
      rounds.push(renders[0]);
      await next.evaluate((button) => button.click());
      await expect(current).toHaveCount(0);
      expect((await state()).observed).toBe(0);
    }
  }
  expect(rounds).toEqual([1, 1, 1, 1, 1, 1]);
});

test("三维加载 · 组合预设只提交一次，单独改变高度和动点仍立即绘制", async ({
  page,
}) => {
  await inspectScene(page);
  await page.goto("./#sections?example=5");
  await expect(page.locator(".sc-plot svg")).toBeVisible();
  const result = await page.evaluate(() => {
    const initial = window.sceneStats().renders[0];
    const plot = document.querySelector(".sc-plot");
    const svg = plot.firstElementChild;
    const lineOption = document.querySelector("#sc-m option");
    const changes = [];
    const names = [];
    for (const preset of document.querySelectorAll(".sc-presets button")) {
      preset.click();
      names.push(document.querySelector('[data-sc="name"]').textContent);
      changes.push(window.sceneStats().renders);
    }
    const input = (s, v) => {
      const el = document.querySelector(s);
      el.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      changes.push(window.sceneStats().renders);
    };
    const before = svg.innerHTML;
    input(".sc-plane input[type=text]", "0.25");
    const afterHeight = svg.innerHTML;
    input(".sc-motion input[type=text]", "0.125");
    return {
      initial,
      names,
      changes,
      same: svg === plot.firstElementChild,
      optionsReused: document.querySelector("#sc-m option") === lineOption,
      height: before !== afterHeight,
      motion: afterHeight !== svg.innerHTML,
    };
  });
  expect(result.names).toEqual([
    "三角形",
    "四边形",
    "五边形",
    "六边形",
    "单点",
    "线段",
    "面重合",
    "无交点",
  ]);
  expect(result.height && result.motion && result.same).toBe(true);
  expect(result.changes).toEqual(Array.from({ length: 10 }, () => [1]));
  expect(result.initial).toBe(1);
  expect(result.optionsReused).toBe(true);
});
