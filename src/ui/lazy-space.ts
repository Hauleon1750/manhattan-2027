import type { Mount } from "./controls.ts";

// Keep the catalog and 2D routes independent of all 3D renderers.
// The free lab reuses the same root when switching models. An old
// pending import may neither overwrite the next model nor mount handlers.
export function lazySpace(load: () => Promise<Mount>): Mount {
  return (root, example) => {
    let active = true,
      dispose: ReturnType<Mount>;
    async function start() {
      if (!active) return;
      root.innerHTML =
        '<section class="panel" role="status">正在载入三维图板…</section>';
      let mount: Mount;
      try {
        mount = await load();
      } catch {
        if (!active) return;
        root.innerHTML =
          '<section class="panel" role="alert"><p>三维图板载入失败。请检查网络后重试，若站点已更新，请刷新页面。</p><button>重新载入</button></section>';
        root.querySelector("button")!.onclick = start;
        return;
      }
      if (active) dispose = mount(root, example);
    }
    void start();
    return () => {
      if (!active) return;
      active = false;
      dispose?.();
    };
  };
}
