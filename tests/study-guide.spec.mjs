import { test, expect } from "@playwright/test";

const action = (locator, info) =>
  info.project.use.hasTouch ? locator.tap() : locator.click();

test("知识索引 · 按章与正文检索，载入相应实验，保留数学符号及分数", async ({
  page,
}, info) => {
  await page.goto("./#methods");
  const input = page.getByRole("searchbox", { name: "搜索方法和名词" });
  const scope = page.getByRole("combobox", { name: "筛选章节" });
  const records = page.locator(".lesson:visible");
  const total = await records.count();
  expect(total).toBeGreaterThan(26);
  await expect(page.locator(".study-total")).toHaveText(
    "共 " + total + " 种方法",
  );
  await input.fill("delta = b^2 - 4ac");
  await expect(records.first()).toContainText("判别式");
  await scope.selectOption("6");
  await expect(records).toHaveCount(0);
  await expect(page.locator(".study-empty")).toBeVisible();
  await input.fill("<img src=x>");
  await expect(page.locator("main img")).toHaveCount(0);
  await action(page.getByRole("button", { name: "清空筛选" }), info);
  await expect(scope).toHaveValue("");
  await expect(input).toHaveValue("");
  await expect(records).toHaveCount(total);
  await scope.selectOption("6");
  await input.fill("负分数  公比");
  await expect(records).toHaveCount(1);
  await action(records.locator("summary"), info);
  await expect(records.locator("a")).toHaveAttribute(
    "href",
    "#sequences?example=5",
  );
  await action(records.locator("a"), info);
  await expect(page.locator(".lesson[open] summary")).toContainText(
    "负分数公比",
  );
  await expect(page.locator('[data-seq="sum"]')).toHaveText("11/48");
});

test("知识索引 · 从名词到驻点，再沿关联问题到下一张图板", async ({
  page,
}, info) => {
  await page.goto("./#methods");
  await action(page.getByRole("button", { name: "名词速查" }), info);
  await expect(page.locator(".lesson:visible")).toHaveCount(0);
  await page.getByRole("combobox", { name: "筛选章节" }).selectOption("3");
  await page.getByRole("searchbox").fill("驻点 x^3");
  const term = page
    .locator(".study-word:visible")
    .filter({ has: page.locator("summary", { hasText: "驻点" }) });
  await action(term.locator("summary"), info);
  await expect(term.locator("p")).toContainText("不一定是极值点");
  await expect(term.locator("a")).toHaveAttribute("href", "#extrema");
  await action(term.locator("a"), info);
  const guide = page.locator(".study-companion");
  await expect(guide).toHaveAttribute("data-model", "extrema");
  await action(guide.locator("summary"), info);
  await expect(guide.locator("dl")).toContainText("驻点");
  await expect(guide.locator("a")).toHaveCount(2);
  await action(guide.locator('a[href="#applications"]'), info);
  await expect(guide).toHaveAttribute("data-model", "applications");
  await expect(page.locator(".experiment .plot svg").first()).toBeVisible();
  await expect(page.locator(".lesson")).toHaveCount(7);
  await expect(guide.locator("details")).not.toHaveAttribute("open", "");
});

test("知识索引 · 自由实验室、亮暗配色、窄屏与横屏不遮挡名词和相关入口", async ({
  page,
}, info) => {
  test.slow();
  await page.goto("./#lab");
  const guide = page.locator(".study-companion");
  await expect(guide).toHaveAttribute("data-model", "sets");
  await action(
    page.locator(".tabs button").filter({ hasText: "数列求和" }),
    info,
  );
  await expect(guide).toHaveAttribute("data-model", "sums");
  await action(guide.locator("summary"), info);
  await expect(guide.locator("dl")).toContainText("由和求项");
  for (const [w, h] of [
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
    await page.setViewportSize({ width: w, height: h });
    await action(page.locator("#theme"), info);
    for (const route of ["lab", "methods"]) {
      if (route === "methods") {
        await page.goto("./#methods");
        await page.locator(".lesson summary").first().click();
      }
      const issues = await page.evaluate(async () => {
        await document.fonts.ready;
        const issues = [];
        if (document.documentElement.scrollWidth > innerWidth)
          issues.push("整页溢出");
        for (const el of document.querySelectorAll(
          ".study-companion :is(summary,a,dd), .study-filter :is(button,input,select), .study-total, .lesson summary, .lesson[open] li",
        )) {
          if (!el.clientWidth) continue;
          const box = el.getBoundingClientRect();
          if (
            el.scrollWidth - el.clientWidth > 1 ||
            el.scrollHeight - el.clientHeight > 1 ||
            box.left < 0 ||
            box.right > innerWidth ||
            (el.matches("summary,button,a,input,select") && box.height < 44)
          )
            issues.push(el.className || el.textContent.slice(0, 18));
        }
        return issues;
      });
      expect(issues, route + " " + w).toEqual([]);
    }
    await page.goto("./#lab");
    await guide.locator("summary").click();
  }
});
test("知识索引 · 自由实验室按章直达，恢复全部时保留同一实验参数", async ({
  page,
}) => {
  await page.goto("./#lab");
  const scope = page.getByRole("combobox", { name: "选择实验章节" });
  const shown = page.locator(".tabs button:visible");
  const total = await shown.count();
  const active = page.locator('.tabs [aria-pressed="true"]');
  const guide = page.locator(".study-companion");
  await scope.selectOption("6");
  await expect(shown).toHaveCount(2);
  await expect(active).toContainText("数列基础");
  await expect(guide).toHaveAttribute("data-model", "sequences");
  await page.locator("#seq-first").fill("-3/7");
  await scope.selectOption("");
  await expect(shown).toHaveCount(total);
  await expect(page.locator("#seq-first")).toHaveValue("-3/7");
  await scope.selectOption("6");
  await expect(page.locator("#seq-first")).toHaveValue("-3/7");
  await shown.last().click();
  await expect(guide).toHaveAttribute("data-model", "sums");
  await scope.selectOption("7");
  await expect(shown).toHaveCount(3);
  await expect(page.locator(".sl-plot svg")).toBeVisible();
  await scope.selectOption("1");
  await expect(shown).toHaveCount(2);
  await expect(page.locator(".sl-plot")).toHaveCount(0);
  await expect(guide).toHaveAttribute("data-model", "sets");
  await page.goto("./#methods");
  await page.getByRole("button", { name: "名词速查" }).click();
  await page.getByRole("searchbox").fill("等比");
  await expect(page.locator(".study-word:visible summary").first()).toHaveText(
    "等比数列",
  );
  await expect(
    page
      .locator(".study-word:visible")
      .filter({ has: page.locator("summary", { hasText: "等差数列" }) }),
  ).toHaveCount(0);
});
