import { lazySpace } from "../ui/lazy-space.ts";
import type { Model } from "../ui/controls.ts";
import { svg, blue, green, rust } from "../draw/svg.ts";

// Keep all calculation and scene code out of the index cards.
function preview() {
  return svg(
    242,
    154,
    `<g stroke-linecap="round" stroke-linejoin="round">
    <path d="M29 103 111 66 214 88 130 132Z" fill="${blue}" fill-opacity=".11" stroke="${blue}" stroke-width="1.5"/>
    <path d="M53 106 124 74 186 90M124 74V17" stroke="var(--axis)" stroke-width="1.4" stroke-dasharray="4 3"/>
    <path d="M68 98 170 30" stroke="${rust}" stroke-width="2.8"/>
    <path d="M170 30 160 31 165 39Z" fill="${rust}"/>
    <path d="M170 30V94" stroke="${green}" stroke-width="1.8" stroke-dasharray="4 3"/>
    <path d="M68 98 170 94M159 94V83L170 82" stroke="${green}" stroke-width="2"/>
    <path d="M90 97Q90 91 86 86" stroke="${rust}" stroke-width="2"/>
    <circle cx="68" cy="98" r="3.6" fill="${blue}"/>
    <circle cx="170" cy="30" r="3.6" fill="${rust}"/>
    <circle cx="170" cy="94" r="3" fill="${green}"/>
    <g fill="var(--ink)" font-size="15"><text x="50" y="96">A</text><text x="180" y="28">P</text><text x="173" y="111">K</text></g>
  </g>`,
    "空间直线与它在平面上的正射影",
  );
}
export const spatial: Model = {
  id: "spatial",
  chapter: 7,
  section: "第四节",
  topic: "空间向量与立体几何综合",
  title: "空间向量与立体几何综合实验室",
  description: "拖动空间点，用方向与法向量研究夹角、距离、平行和垂直。",
  preview,
  mount: lazySpace(async () => (await import("./spatial-lab.ts")).mountSpatial),
};
