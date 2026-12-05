import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const civicHq = {
  slug: "oke-baale",
  name: "Oke-Baale Local Government HQ",
  spawn: [0, 15] as WalkPoint,
  entry: [0, -5] as WalkPoint,
  vestibule: [0, 7] as WalkPoint,
  stairFoot: [9.5, 4] as WalkPoint,
  stairLanding: [9.5, -3] as WalkPoint,
  firstFloor: 3.4,
  stairSteps: 14,
};

export const hqAreaNames = {
  forecourt: "Forecourt",
  registry: "Ground floor · Civic registry",
  council: "First floor · Council chamber",
};
export type HqArea = keyof typeof hqAreaNames;

export type HqStop = { id: string; label: string; point: WalkPoint };
export const hqStops: Record<HqArea, readonly HqStop[]> = {
  forecourt: [
    { id: "gate", label: "Gatehouse", point: [-3, 13] },
    { id: "plaza", label: "Flag plaza", point: [-3.5, 0] },
    { id: "shade", label: "Shaded seating", point: [-6, 7] },
    { id: "dispatch", label: "Dispatch", point: [8, 5] },
    { id: "inspection", label: "Inspection stop", point: [12, 2.5] },
  ],
  registry: [
    { id: "permits", label: "Business and stall permits", point: [-7.5, -4] },
    { id: "land", label: "Land and property records", point: [-4.5, -4] },
    { id: "levies", label: "Local levies", point: [-1.5, -4] },
    { id: "residency", label: "Identity and residency", point: [1.5, -4] },
    { id: "grievances", label: "Grievance desk", point: [5, -4] },
    { id: "archive", label: "Archives", point: [-8, 0] },
  ],
  council: [
    { id: "chamber", label: "Public hearing", point: [-3.5, 3.5] },
    { id: "agenda", label: "Ward proposals", point: [3, 2.5] },
    { id: "offices", label: "Executive offices", point: [5.5, -4] },
  ],
};

export const municipalServices: Readonly<
  Record<string, { instruction: string; action: string; result: string }>
> = {
  permits: {
    instruction:
      "Bring a stall or shop reference, proof of residency, and any outstanding levy notice.",
    action: "Check sample stall application",
    result: "Intake check complete. The sample application is ready for registry review.",
  },
  land: {
    instruction: "Compare a plot's ward and recorded use before requesting a correction.",
    action: "Look up sample property record",
    result: "Sample record found in Oke-Baale. Recorded use is residential.",
  },
  levies: {
    instruction: "Check the statement before processing a payment.",
    action: "Review sample levy statement",
    result: "Sample statement reviewed. No money was charged.",
  },
  residency: {
    instruction: "Check the address, photo identification, and proof of occupancy.",
    action: "Review sample residency application",
    result: "Residency check complete. The sample file is ready for verification.",
  },
  grievances: {
    instruction: "Classify public complaints before sending them to the ward hearing.",
    action: "Register sample street-light complaint",
    result: "The sample complaint has been sorted under street lighting.",
  },
  archive: {
    instruction:
      "Check the ward index before filing an application or retrieving a property record.",
    action: "Locate sample ward file",
    result: "The sample ward file is in the Oke-Baale registry archive.",
  },
};

export const civicRoles = [
  { id: "registry", label: "Registry clerk", stops: ["permits", "archive"] },
  { id: "archive", label: "Archive clerk", stops: ["land", "archive"] },
  { id: "grievance", label: "Grievance clerk", stops: ["grievances", "agenda"] },
  { id: "inspector", label: "Municipal inspector", stops: ["dispatch", "inspection"] },
  { id: "courier", label: "Municipal courier", stops: ["archive", "dispatch", "gate"] },
] as const;
export type CivicRole = (typeof civicRoles)[number];

export const civicProjects = [
  {
    id: "road-repairs",
    destination: "oke-baale",
    name: "Oke-Baale",
    label: "Road repairs",
    notice: "Road works are marked at the municipal inspection bay.",
  },
  {
    id: "street-lighting",
    destination: "oke-baale",
    name: "Oke-Baale",
    label: "Street lighting",
    notice: "Trial street lighting is on along the forecourt approach.",
  },
  {
    id: "market-sanitation",
    destination: "oja-oba",
    name: "Oja-Oba",
    label: "Market sanitation",
    notice: "A market clean-up is on the ward schedule.",
  },
  {
    id: "park-upkeep",
    destination: "neighborhood-play-park",
    name: "Pulse Play Park",
    label: "Park upkeep",
    notice: "Grounds maintenance is on the park schedule.",
  },
] as const;
export type CivicProject = (typeof civicProjects)[number];

const projectKey = (characterId: string) => `osun-life:hq-proposal:${characterId}`;

export function readCivicProject(characterId: string) {
  try {
    const id = window.sessionStorage.getItem(projectKey(characterId));
    return civicProjects.find((project) => project.id === id);
  } catch {
    return undefined;
  }
}

export function recordCivicProject(characterId: string, project: CivicProject) {
  try {
    window.sessionStorage.setItem(projectKey(characterId), project.id);
    return true;
  } catch {
    return false;
  }
}

export type HqFootprint = { x: number; z: number; w: number; d: number };
const rect = (x: number, z: number, w: number, d: number): HqFootprint => ({ x, z, w, d });
export const hqBuildings = [rect(0, -10, 25, 8), rect(-11, -4, 7, 11), rect(11, -4, 7, 11)];
export const hqTrees = [-14.9, 14.9].flatMap((x) =>
  [-13, -8, -3.5, 2, 6, 14].map((z) => rect(x, z, 0.6, 0.6)),
);
export const hqGatehouse = rect(-6, 13, 3.2, 2.7);
export const hqFlagGarden = rect(0, 0, 5, 4.5);
export const hqBenches = [rect(-9, 5.6, 4, 0.7), rect(-9, 8.4, 4, 0.7)];
export const hqCars = [rect(8, 11, 2.1, 4), rect(11, 11, 2.1, 4), rect(14, 11, 2.1, 4)];
export const hqCounters = [-7.5, -4.5, -1.5, 1.5, 5].map((x) => rect(x, -5.75, 2.6, 1.1));
export const hqWaiting = [-3, 2].flatMap((x) => [0.5, 2.5, 4.5].map((z) => rect(x, z, 3.1, 0.65)));
export const hqChamberSeats = Array.from({ length: 11 }, (_, i) => {
  const angle = Math.PI * (0.04 + (i * 0.92) / 10);
  return rect(-3.5 + Math.cos(angle) * 4.8, -4.5 + Math.sin(angle) * 4.4, 0.95, 0.95);
});
export const hqPublicSeats = [-6, -4.4, -2.6, -1].flatMap((x) =>
  [4.8, 6.05].map((z) => rect(x, z, 0.66, 0.7)),
);

const stair = rect(9.5, 0.5, 2.1, 6.2);
const obstacles: Record<HqArea, HqFootprint[]> = {
  forecourt: [
    ...hqBuildings,
    hqGatehouse,
    hqFlagGarden,
    ...hqBenches,
    ...hqCars,
    ...hqTrees,
    rect(-3, 6, 0.1, 0.1),
    rect(3, 6, 0.1, 0.1),
  ],
  registry: [...hqCounters, ...hqWaiting, rect(-10.65, -1, 0.75, 4.6), stair],
  council: [
    ...hqChamberSeats,
    ...hqPublicSeats,
    rect(-3.5, -3.5, 0.9, 0.9),
    rect(5.5, -5.6, 3, 1.4),
    stair,
  ],
};

export function routeInHq(area: HqArea, from: WalkPoint, to: WalkPoint) {
  const [width, back, front] = area === "forecourt" ? [15.5, -14.5, 15.5] : [11, -7, 7.5];
  return findGridWalkPath(
    from,
    to,
    ([x, z]) =>
      Math.abs(x) <= width &&
      z >= back &&
      z <= front &&
      (area !== "council" || x < 8.4 || z <= -3 || z >= 4) &&
      obstacles[area].every(
        (item) =>
          Math.abs(x - item.x) > item.w / 2 + 0.18 || Math.abs(z - item.z) > item.d / 2 + 0.18,
      ),
  );
}
