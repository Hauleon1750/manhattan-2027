import { lazySpace } from "../ui/lazy-space.ts";
import type { Model } from "../ui/controls.ts";
import { blue, green, svg } from "../draw/svg.ts";

export const sections: Model = {
  id: "sections",
  chapter: 7,
  section: "第二、三节",
  topic: "空间位置关系与动态截面",
  title: "空间位置关系与动态截面实验室",
  description:
    "拖动截平面，观察顶点怎样连成多边形。切到正视图，核对面积与空间关系。",
  preview: () =>
    svg(
      242,
      154,
      `<g stroke-linejoin="round" stroke-width="2">
   <path d="M54 40L134 16L190 43L110 67Z M54 40V112L110 139L190 115V43 M110 67V139" stroke="${blue}"/>
   <path d="M54 112L134 88L190 115 M134 88V16" stroke="${blue}" stroke-dasharray="5 4"/>
   <path d="M54 76L94 28L162 29.5L190 79L150 127L82 125.5Z" stroke="${green}" fill="${green}" fill-opacity=".24"/>
   </g>`,
      "在正方体上移动截平面",
    ),
  mount: lazySpace(
    async () => (await import("./sections-lab.ts")).mountSections,
  ),
};
