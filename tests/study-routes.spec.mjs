import { test, expect } from "@playwright/test";
import { methods } from "../src/content.ts";
import { guide } from "../src/lessons/study-guide.ts";

const destination = ({ model, example }) =>
  "#" + model + (example === undefined ? "" : "?example=" + example);

const urls = (links) =>
  links.evaluateAll((nodes) => nodes.map((link) => link.getAttribute("href")));

test("全站导览 · 目录、模型、名词、关联问题与自由实验室逐一对应", async ({
  page,
}) => {
  test.slow();
  const issues = [];
  page.on("pageerror", (e) => issues.push(e.message));
  await page.goto("./#models");
  const cards = await page.locator(".card").evaluateAll((nodes) =>
    nodes.map((card) => ({
      id: card.getAttribute("href").slice(1),
      title: card.querySelector("h3").textContent,
    })),
  );
  const ids = cards.map((m) => m.id);
  expect([...ids].sort()).toEqual(Object.keys(guide).sort());
  const groups = methods
    .map((m) => m.model)
    .filter((id, i, all) => i === 0 || id !== all[i - 1]);
  expect(groups).toEqual(ids);
  for (const hash of ["home", "catalog"]) {
    await page.goto("./#" + hash);
    expect(await urls(page.locator(".catalog .links a"))).toEqual(
      ids.map((id) => "#" + id),
    );
  }

  await page.goto("./#methods");
  await page.getByRole("button", { name: "名词速查" }).click();
  const items = await page
    .locator(".study-word")
    .evaluateAll((nodes) =>
      nodes.map((row) => [
        row.querySelector("summary").textContent,
        row.querySelector("p").textContent,
        row.querySelector("a").getAttribute("href"),
      ]),
    );
  expect(items).toEqual(
    ids.flatMap((id) =>
      guide[id].words.map(([name, desc]) => [name, desc, "#" + id]),
    ),
  );

  await page.goto("./#lab");
  const tabs = page.locator(".tabs button");
  await expect(tabs).toHaveText(cards.map((m) => m.title));
  const panel = page.locator(".study-companion");
  for (const [i, { id }] of cards.entries()) {
    await tabs.nth(i).click();
    await expect(panel).toHaveAttribute("data-model", id);
    await expect(page.locator(".experiment .plot svg")).toBeVisible();
    expect(await urls(panel.locator("a"))).toEqual(
      guide[id].next.map(([to]) => "#" + to),
    );
    expect(await panel.locator("dt").allTextContents()).toEqual(
      guide[id].words.map(([word]) => word),
    );
  }

  for (const { id, title } of cards) {
    await page.goto("./#" + id);
    await expect(page.locator("main h1")).toHaveText(title);
    await expect(panel).toHaveAttribute("data-model", id);
    await expect(page.locator(".experiment .plot svg")).toBeVisible();
    await expect(page.locator("main > .lesson summary")).toHaveText(
      methods.filter((m) => m.model === id).map((m) => m.title),
    );
    for (const [i, [to, question]] of guide[id].next.entries()) {
      const a = panel.locator("a").nth(i);
      await expect(a).toHaveAttribute("href", "#" + to);
      await expect(a).toContainText(cards.find((m) => m.id === to).title);
      await expect(a).toContainText(question);
    }
  }
  expect(issues).toEqual([]);
});

test("全站导览 · 核对方法库每一条题解，按链接逐题载入预设和推导", async ({
  page,
}) => {
  test.slow();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.goto("./#methods");
  const rows = await page.locator(".lesson").evaluateAll((nodes) =>
    nodes.map((row) => ({
      title: row.querySelector("summary").textContent,
      steps: Array.from(row.querySelectorAll("li"), (step) => step.textContent),
      href: row.querySelector("a").getAttribute("href"),
    })),
  );
  expect(rows).toEqual(
    methods.map((m) => ({
      title: m.title,
      steps: m.steps,
      href: destination(m),
    })),
  );
  const demos = rows.filter((row) => row.href.includes("?example="));
  expect(new Set(demos.map((row) => row.href)).size).toBe(demos.length);

  for (const { href, title, steps } of demos) {
    await page.goto("./" + href);
    const shown = page.locator(
      "main > .lesson[open], .experiment .ex-solution:not([hidden])",
    );
    await expect(shown.locator("summary,h3"), href).toHaveText(title);
    await expect(shown.locator("li"), href).toHaveText(steps);
    await expect(page.locator(".experiment .plot svg"), href).toBeVisible();
    await expect(page.locator(".study-companion")).toHaveAttribute(
      "data-model",
      href.slice(1).split("?")[0],
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
      href,
    ).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});
