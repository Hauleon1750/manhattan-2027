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
    const groups = await page
      .locator(".catalog > *")
      .evaluateAll((rows) =>
        rows.map((row) =>
          Array.from(row.querySelectorAll("a"), (a) => a.hash.slice(1)),
        ),
      );
    expect(groups).toEqual([
      ["sets", "inequality"],
      ["curve", "transform", "exp-log", "properties"],
      ["derivative", "extrema", "applications"],
      ["trig", "sine", "triangle"],
      ["vectors", "dot-product", "complex"],
      ["sequences", "sums"],
      ["solids", "sections", "spatial"],
      ["lines", "conics", "parabola"],
      [],
      [],
    ]);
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

// Validate the actual controls as well as the title and solution. An example
// may carry a different unit than its field (e.g. squared radius vs radius).
function presetFields(m) {
  const fields = {};
  const check = (keys, values) => {
    const ids = keys.split(" ");
    expect(values, m.title).toHaveLength(ids.length);
    ids.forEach((id, i) => (fields[id] = String(values[i])));
  };
  switch (m.model) {
    case "extrema":
      check("num-a num-x num-u num-v", m.values);
      break;
    case "applications":
      check("num-a", [m.a]);
      break;
    case "sequences":
      check("seq-first seq-step seq-count seq-target", [
        m.first,
        m.step,
        m.n,
        m.target,
      ]);
      break;
    case "sums":
      check("sum-x sum-y sum-n", m.values);
      break;
    case "solids":
      m.values.forEach((v, i) => check("sl-size-" + i, [v]));
      break;
    case "sections":
      check("num-h num-u num-v num-t", m.values);
      check("sc-m sc-n sc-beta", m.choice);
      break;
    case "spatial":
      check("sv-x sv-y sv-z sv-factor", [...m.points[m.selected], m.lambda]);
      break;
    case "lines": {
      const { ab, mn, c, d } = m.values;
      if (ab) check("lc-Ax lc-Ay lc-Bx lc-By", ab);
      if (mn) check("lc-Mx lc-My lc-Nx lc-Ny", mn);
      for (const [circle, keys] of [
        [c, "lc-Cx lc-Cy lc-r"],
        [d, "lc-Dx lc-Dy lc-s"],
      ]) {
        if (!circle) continue;
        const [x, y, r2] = circle;
        check(keys, [x, y, r2 < 0 ? r2 : Math.sqrt(r2)]);
      }
      break;
    }
    case "conics":
      check(
        m.kind === "ellipse" ? "cn-a cn-b cn-θ" : "cn-a cn-b cn-t",
        m.values,
      );
      break;
    case "parabola": {
      const { kind, values, mode, line } = m.params;
      check(kind && kind !== "parabola" ? "pa-a pa-b" : "pa-p pa-t", values);
      if (line)
        check(mode === "free" ? "pa-k pa-n pa-j" : "pa-k pa-h pa-j", line);
      break;
    }
    default:
      throw Error("此实验还没有例题参数校验规则 " + m.model);
  }
  return fields;
}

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

  const presets = new Map(methods.map((m) => [destination(m), m]));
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
    const { overflow, fields } = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      fields: Object.fromEntries(
        Array.from(
          document.querySelectorAll(
            '.experiment input[type="text"], .experiment select',
          ),
          (n) => [n.id, n.value],
        ),
      ),
    }));
    expect(overflow, href).toBeLessThanOrEqual(0);
    expect(fields, href).toMatchObject(presetFields(presets.get(href)));
  }
  expect(errors).toEqual([]);
});
