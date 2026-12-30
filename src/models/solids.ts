import { lazySpace } from "../ui/lazy-space.ts";
import type { Model } from "../ui/controls.ts";
import { svg, blue, green, rust } from "../draw/svg.ts";

// Keep the catalog thumbnail independent of the interactive 3D chunk.
function preview() {
  return svg(
    242,
    154,
    `<g stroke-linejoin="round" stroke-width="2">
    <path d="M65 44 130 14 183 39 118 69Z" fill="var(--gold)" fill-opacity=".44" stroke="${blue}"/>
    <path d="M65 44 118 69V137L65 112Z" fill="${blue}" fill-opacity=".12" stroke="${blue}"/>
    <path d="M118 69 183 39V107L118 137Z" fill="${green}" fill-opacity=".15" stroke="${blue}"/>
    <path d="M65 112 130 82 183 107M130 82V14" stroke="${blue}" stroke-dasharray="5 4" opacity=".64"/>
    <path d="M65 44 183 107" stroke="${rust}" stroke-dasharray="4 3"/>
    <circle cx="124" cy="75.5" r="34" stroke="${green}"/>
    <ellipse cx="124" cy="75.5" rx="34" ry="12" stroke="${green}" stroke-width="1.4" stroke-dasharray="4 2"/>
  </g>`,
    "正方体与球的示意图",
  );
}

export const solids: Model = {
  id: "solids",
  chapter: 7,
  section: "第一节",
  topic: "立体几何基础",
  title: "立体几何基础与三维实验室",
  description: "旋转九种空间几何体，展开侧面，比较面积、体积与内外接球。",
  preview,
  mount: lazySpace(async () => (await import("./solids-lab.ts")).mountSolids),
};
