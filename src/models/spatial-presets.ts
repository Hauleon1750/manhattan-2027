import { initialSpatial } from "../lessons/spatial.ts";
import type {
  SpacePoints,
  SpatialMode,
  SpatialState,
} from "../math/spatial.ts";

type GeometryMode = Exclude<SpatialMode, "vectors">;
// All examples share the same base A, B and C. A learner can move
// a witness across a boundary and keep the reference line or plane.
const samples = {
  lines: [
    { P: [0, 2, 0], Q: [4, 2, 0] },
    { P: [2, -2, 0], Q: [2, 2, 0] },
    {},
    { P: [-1, 0, 0], Q: [2, 0, 0] },
  ],
  linePlane: [
    { P: [0, 2, 2], Q: [3, 0, 2] },
    { P: [2, 1, 2], Q: [2, 1, 0] },
    {},
    { P: [1, 0, 0], Q: [1, 2, 0] },
  ],
  planes: [
    { P: [1, 1, 2], Q: [4, 1, 2], R: [1, 3, 2] },
    { P: [2, 0, 0], Q: [2, 3, 0], R: [2, 0, 3] },
    {},
    { P: [2, 1, 0], Q: [0, 2, 0], R: [2, 3, 0] },
  ],
  dihedral: [{ P: [3, 2, 2] }, { P: [3, 0, 2] }, {}, { P: [3, -2, 0] }],
  distance: [{ P: [2, 0, 0] }, { P: [2, 2, 0] }, {}, { P: [6, 3, 4] }],
} as const satisfies Record<GeometryMode, readonly Partial<SpacePoints>[]>;
export function spatialPreset(mode: GeometryMode, index: number): SpacePoints {
  return { ...initialSpatial, ...samples[mode][index] };
}
export function activePreset(s: SpatialState, mode: GeometryMode) {
  switch (mode) {
    case "lines":
      return ["parallel", "intersect", "skew", "coincident"].indexOf(
        s.lines.relation,
      );
    case "linePlane":
      return ["parallel", "perpendicular", "intersect", "contained"].indexOf(
        s.linePlane.relation,
      );
    case "planes":
      return ["parallel", "perpendicular", "intersect", "coincident"].indexOf(
        s.planes.relation,
      );
    case "dihedral":
      return ["acute", "right", "obtuse", "opposite"].indexOf(
        s.dihedral.angle?.kind ?? "",
      );
    case "distance": {
      const { line, plane } = s.distances;
      if (!line || !plane) return -1;
      if (line.outside) return 3;
      if (!line.distance) return 0;
      return !plane.distance ? 1 : 2;
    }
  }
}
