import { test, expect } from "@playwright/test";

const frame = (page) => page.evaluate(() => new Promise(requestAnimationFrame));
const position = (page) => page.evaluate(() => scrollY);

async function follow(page, link, info) {
  await link.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await frame(page);
  const y = await position(page);
  const target = await link.getAttribute("href");
  if (info.project.use.hasTouch) await link.tap();
  else await link.click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe(target);
  await expect(page.locator(".study-companion")).toHaveAttribute(
    "data-model",
    target.slice(1).split("?")[0],
  );
  await expect(page.locator(".experiment .plot svg").first()).toBeVisible();
  return y;
}

async function restored(page, y) {
  await frame(page);
  await frame(page);
  await expect.poll(() => position(page)).toBe(y);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize().width);
}

test("学习返回 · 方法筛选、展开题解与阅读位置按历史项恢复，前进仍载入原题", async ({
  page,
}, info) => {
  await page.goto("./#methods");
  const chapter = page.locator(".study-chapter");
  const input = page.getByRole("searchbox");
  await chapter.selectOption("6");
  await input.fill("公比");
  const target = page.locator(".lesson").filter({ hasText: "负分数公比" });
  await target.locator("summary").click();
  const y = await follow(page, target.locator("a"), info);
  await expect(page.locator("[data-seq=sum]")).toHaveText("11/48");
  await page.goBack();
  await expect(input).toHaveValue("公比");
  await expect(chapter).toHaveValue("6");
  await expect(target.locator("a")).toBeVisible();
  await restored(page, y);
  await page.goForward();
  await expect(page.locator("[data-seq=sum]")).toHaveText("11/48");
  await expect(page.locator(".lesson[open] summary")).toContainText(
    "负分数公比",
  );
  await page.locator('nav a[href="#methods"]').click();
  await expect(input).toHaveValue("");
  await expect(chapter).toHaveValue("");
  await expect(page.locator(".lesson[open]")).toHaveCount(0);
});

test("学习返回 · 名词、关联问题和章节目录各自回到上次阅读处", async ({
  page,
}, info) => {
  await page.goto("./#methods");
  await page.locator("#theme").click();
  await page.getByRole("button", { name: "名词速查" }).click();
  await page.locator(".study-chapter").selectOption("3");
  await page.getByRole("searchbox").fill("驻点 x^3");
  const word = page
    .locator(".study-word")
    .filter({ has: page.locator("summary", { hasText: "驻点" }) });
  await word.locator("summary").click();
  const termY = await follow(page, word.locator("a"), info);
  const panel = page.locator(".study-companion");
  await panel.locator("summary").click();
  const chartY = await follow(
    page,
    panel.locator('a[href="#applications"]'),
    info,
  );
  await page.goBack();
  await expect(panel).toHaveAttribute("data-model", "extrema");
  await expect(panel.locator("dl")).toBeVisible();
  await restored(page, chartY);
  await page.locator(".crumb a").click();
  await expect(word.locator("p")).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveValue("驻点 x^3");
  await restored(page, termY);
  await page.locator('nav a[href="#catalog"]').click();
  const last = page.locator(".catalog details").last();
  await last.locator("summary").click();
  const catalogY = await follow(
    page,
    last.locator('a[href="#parabola"]'),
    info,
  );
  await page.locator(".crumb a").click();
  await expect(last.locator("a").first()).toBeVisible();
  await restored(page, catalogY);
});

test("学习返回 · 自由实验室的章节、三维实验和名词区在异步重入后还原", async ({
  page,
}, info) => {
  await page.goto("./#lab");
  const chapter = page.locator(".study-chapter");
  await chapter.selectOption("7");
  await page.locator(".tabs button:visible").nth(1).click();
  await expect(page.locator(".sc-plot svg")).toBeVisible();
  const panel = page.locator(".study-companion");
  await panel.locator("summary").click();
  const y = await follow(page, panel.locator('a[href="#vectors"]'), info);
  expect(y).toBeGreaterThan(0);
  await page.locator(".crumb a").click();
  await expect(chapter).toHaveValue("7");
  await expect(page.locator(".tabs button:visible")).toHaveCount(3);
  await expect(page.locator(".sc-plot svg")).toBeVisible();
  await expect(panel).toHaveAttribute("data-model", "sections");
  await expect(panel.locator("dl")).toBeVisible();
  await restored(page, y);
});

test("学习返回 · 快速跳转又立刻后退时不处理过期的路由事件", async ({
  page,
}) => {
  await page.goto("./#extrema");
  const panel = page.locator(".study-companion");
  await panel.locator("summary").click();
  await expect(panel.locator("dl")).toBeVisible();
  const handle = await page.evaluate(() => {
    const previous = location.hash;
    const back = new Promise((resolve) => {
      const settle = () => {
        if (location.hash !== previous) return;
        removeEventListener("hashchange", settle);
        resolve(location.hash);
      };
      addEventListener("hashchange", settle);
    });
    location.hash = "#applications";
    history.back();
    return back;
  });
  expect(handle).toBe("#extrema");
  await frame(page);
  await expect(panel.locator("dl")).toBeVisible();
  await expect(page.locator(".crumb a")).toHaveAttribute("href", "#models");
});

test("学习返回 · 没有导航接口时两次访问同一个方法库也保留各自的查询", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "navigation", { value: undefined }),
  );
  await page.goto("./#methods");
  const query = page.getByRole("searchbox");
  await query.fill("等比");
  await page.locator('nav a[href="#models"]').click();
  await expect(page.locator(".cards")).toBeVisible();
  await page.locator('nav a[href="#methods"]').click();
  await query.fill("弦长");
  await page.goBack();
  await expect(page.locator(".cards")).toBeVisible();
  await page.goBack();
  await expect(query).toHaveValue("等比");
  await page.goForward();
  await expect(page.locator(".cards")).toBeVisible();
  await page.goForward();
  await expect(query).toHaveValue("弦长");
  expect(page.url()).toMatch(/#methods$/);
  expect(JSON.stringify(await page.evaluate(() => history.state))).not.toMatch(
    /弦长|等比/,
  );
});
