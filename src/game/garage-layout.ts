import dimensions from "@/data/showroom-vehicle-dimensions.json";
import { RESIDENTIAL_BOUNDS } from "./residential-compound-bounds";

/** Air gap between the largest car and the garage frame, on each side. Presentation only. */
export const GARAGE_CLEARANCE = 0.35;
/** Gap between the courtyard's outer wall and the garage frame. */
const GARAGE_EDGE = 0.35;

type Measured = { length: number; width: number; height: number };
const measured = Object.values(dimensions) as Measured[];

function largest(key: keyof Measured) {
  return Math.max(...measured.map((vehicle) => vehicle[key]));
}

/**
 * The garage is sized from the measured car models (scripts/generate-showroom-cars.mjs), so it
 * always fits the largest car for sale without distorting it. The car lies along x, nose out to
 * the courtyard side, and the frame opens toward +z. Returns the footprint and centre in metres.
 */
export function residentialGarageLayout() {
  const width = largest("length") + GARAGE_CLEARANCE * 2;
  const depth = largest("width") + GARAGE_CLEARANCE * 2;
  const height = largest("height") + GARAGE_CLEARANCE;
  const left = -RESIDENTIAL_BOUNDS.width / 2 + GARAGE_EDGE;
  const back = -RESIDENTIAL_BOUNDS.depth / 2 + GARAGE_EDGE;
  return {
    x: left + width / 2,
    z: back + depth / 2,
    width,
    depth,
    height,
    /** The largest car's length and width, for the scene to size posts and roof against. */
    carLength: largest("length"),
    carWidth: largest("width"),
  } as const;
}
