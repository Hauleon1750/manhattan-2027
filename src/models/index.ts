import { properties } from "./properties.ts";
import { sets } from "./sets.ts";
import { curve } from "./curve.ts";
import { inequality } from "./inequality.ts";
import { transformation } from "./transform.ts";
import { exponentialLogarithm } from "./exp-log.ts";
import { derivative } from "./derivative.ts";
import { extrema } from "./extrema.ts";
import { applicationsLab } from "./applications.ts";
import { trigonometry } from "./trig.ts";
import { sineTransformation } from "./sine.ts";
import { triangleLab } from "./triangle.ts";
import { vectors } from "./vectors.ts";
import { dotProduct } from "./dot-product.ts";
import { complex } from "./complex.ts";
import { sequences } from "./sequences.ts";
import { sums } from "./sums.ts";
import { solids } from "./solids.ts";
import { sections } from "./sections.ts";
import { spatial } from "./spatial.ts";
import { lines } from "./lines.ts";
import { conics } from "./conics.ts";
import { parabola } from "./parabola.ts";
import type { Model } from "../ui/controls.ts";
export const models: Model[] = [
  sets,
  inequality,
  curve,
  transformation,
  exponentialLogarithm,
  properties,
  derivative,
  extrema,
  applicationsLab,
  trigonometry,
  sineTransformation,
  triangleLab,
  vectors,
  dotProduct,
  complex,
  sequences,
  sums,
  solids,
  sections,
  spatial,
  lines,
  conics,
  parabola,
];
