// Read screen coordinates from the rendered circles, not from the solver.
export async function vertices(page) {
  return page
    .locator(".triangle-plot .vertex circle:first-child")
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const r = node.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      }),
    );
}

export async function positionBoard(page) {
  await page.locator(".experiment").evaluate(async (root) => {
    await document.fonts.ready;
    root.scrollIntoView({ block: "start" });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
}

export async function moveVertex(page, p, dx, dy, touch = false) {
  if (!touch) {
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    try {
      await page.mouse.move(p.x + dx, p.y + dy, { steps: 8 });
    } finally {
      await page.mouse.up();
    }
    return;
  }
  // Chromium exposes native touch movement; WebKit has tap and mouse.
  const cdp = await page.context().newCDPSession(page);
  const send = (type, touchPoints) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  try {
    await send("touchStart", [p]);
    for (let i = 1; i <= 8; i++)
      await send("touchMove", [
        { x: p.x + (dx * i) / 8, y: p.y + (dy * i) / 8 },
      ]);
    await send("touchEnd", []);
  } finally {
    await cdp.detach();
  }
}
export function vectorPoint(page, key) {
  return page
    .locator(
      key === "origin"
        ? ".vector-plot svg"
        : '[data-handle="' + key + '"] circle',
    )
    .evaluate((node) => {
      const r = node.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
}

export function derivativePoint(page, key) {
  return page.locator('[data-probe="' + key + '"] .dt-hit').evaluate((node) => {
    const r = node.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
}
