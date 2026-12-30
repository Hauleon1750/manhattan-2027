import test from "node:test";
import assert from "node:assert/strict";
import { lazySpace } from "../src/ui/lazy-space.ts";

function placeholder() {
  const button = {};
  return {
    innerHTML: "",
    querySelector(name) {
      if (name === "button") return button;
      throw Error(name);
    },
  };
}

test("三维按需加载 · 路由先切走时，旧资源返回也不能覆盖新课堂", async () => {
  for (const failed of [false, true]) {
    const root = placeholder();
    const pending = Promise.withResolvers();
    const mount = lazySpace(() => pending.promise);
    const dispose = mount(root);
    assert.match(root.innerHTML, /载入/);
    dispose();
    root.innerHTML = "另一间实验室";
    if (failed) pending.reject(new Error("网络暂不可用"));
    else
      pending.resolve(() => {
        root.innerHTML = "迟到的旧图";
      });
    await Promise.resolve();
    assert.equal(root.innerHTML, "另一间实验室");
  }
});
test("三维按需加载 · 出错时提供中文重试，保留例题且卸载只清理一次", async () => {
  const root = placeholder();
  let count = 0,
    cleanups = 0;
  const mount = lazySpace(async () => {
    if (count++ === 0) throw Error("网络暂不可用");
    return (host, example) => {
      host.innerHTML = "已载入例题" + example;
      return () => {
        cleanups++;
      };
    };
  });
  const dispose = mount(root, "3");
  await Promise.resolve();
  assert.match(root.innerHTML, /重新载入/);
  await root.querySelector("button").onclick();
  assert.equal(root.innerHTML, "已载入例题3");
  dispose();
  dispose();
  assert.equal(cleanups, 1);
});
