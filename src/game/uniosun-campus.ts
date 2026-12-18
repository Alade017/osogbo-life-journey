import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const uniosunCampus = {
  slug: "uniosun-main-campus",
  landmarkId: "osogbo-school-of-art",
  name: "Osun State University Main Campus",
  description:
    "UNIOSUN's Oke-Baale campus, with the Senate Building and the SET & Engineering Complex.",
  spawn: [0, 17] as WalkPoint,
  firstFloor: 3.45,
  entrance: [0, 7] as WalkPoint,
  stairFoot: [9.5, 4] as WalkPoint,
  stairLanding: [9.5, -3] as WalkPoint,
} as const;

export const campusAreas = {
  grounds: "Campus grounds",
  senateGround: "Senate Building · Ground floor",
  senateFirst: "Senate Building · First floor",
  engineeringGround: "SET & Engineering Complex · Ground floor",
  engineeringFirst: "SET & Engineering Complex · First floor",
} as const;
export type CampusArea = keyof typeof campusAreas;
export type CampusInterior = Exclude<CampusArea, "grounds">;

export type CampusStop = {
  id: string;
  name: string;
  point: WalkPoint;
  detail: string;
  education?: boolean;
};
export const campusStops: Record<CampusArea, readonly CampusStop[]> = {
  grounds: [
    {
      id: "gate",
      name: "UNIOSUN Main Gate",
      point: [0, 14],
      detail: "The pedestrian path leads past the flagpole roundabout to both buildings.",
    },
    {
      id: "shuttle",
      name: "Campus shuttle stop",
      point: [-15, 10],
      detail: "The marked shuttle bay is beside the main gate.",
    },
  ],
  senateGround: [
    {
      id: "auditorium",
      name: "Olagunsoye Oyinlola Auditorium",
      point: [-6, 1],
      detail: "A tiered auditorium for orientations and campus events.",
    },
    {
      id: "admissions",
      name: "Admissions Registry",
      point: [1.5, -3],
      detail: "Browse the game's courses and enrolment options at the registry.",
      education: true,
    },
    {
      id: "bursary",
      name: "Bursary",
      point: [5, -3],
      detail:
        "Sample bursary statement · tuition, materials and payment reference. No charge is made here.",
    },
  ],
  senateFirst: [
    {
      id: "library",
      name: "Sola Akinrinade Library",
      point: [-5.5, 1],
      detail: "Browse existing courses and study options from the library.",
      education: true,
    },
    {
      id: "council",
      name: "Senate Council Chamber",
      point: [4.5, -2.5],
      detail: "The chamber hosts academic policy meetings and faculty reports.",
    },
  ],
  engineeringGround: [
    {
      id: "atrium",
      name: "Engineering atrium",
      point: [0, 4],
      detail: "The central atrium joins the theatre, labs and first-floor stairs.",
    },
    {
      id: "theatre",
      name: "Engineering Lecture Theatre",
      point: [-6, 1],
      detail: "Explore the lecture theatre or browse available courses.",
      education: true,
    },
    {
      id: "lab",
      name: "Science lab",
      point: [4, 1.5],
      detail: "Inspect the practice bench for sample measurement equipment and safety signage.",
    },
  ],
  engineeringFirst: [
    {
      id: "ict",
      name: "UNIOSUN ICT Centre",
      point: [-6, 1],
      detail: "The ICT workstations provide a starting point for available technical courses.",
      education: true,
    },
    {
      id: "e-library",
      name: "E-Library",
      point: [0, -3],
      detail: "Use the study pods to find education options.",
      education: true,
    },
    {
      id: "faculty",
      name: "Faculty Suite",
      point: [5, -3],
      detail: "Faculty offices and a meeting table for project supervision.",
    },
  ],
};

export type CampusBox = { x: number; z: number; width: number; depth: number };
const box = (x: number, z: number, width: number, depth: number): CampusBox => ({
  x,
  z,
  width,
  depth,
});
export const campusBuildings = {
  senate: { ...box(-12.5, -8.5, 19, 12), doorZ: -2.5, approach: [-12.5, -1.5] as WalkPoint },
  engineering: { ...box(12.5, -8.5, 19, 12), doorZ: -2.5, approach: [12.5, -1.5] as WalkPoint },
};
export const campusGardenRadius = 3.2;
export const campusTrees = [-20, 20].flatMap((x) => [0, 5, 11, 16].map((z) => box(x, z, 0.6, 0.6)));
export const campusBuses = [box(-14.5, 13, 2.2, 5.4), box(16, 12, 2.2, 5.4)];

export type CampusFurniture = CampusBox & {
  kind: "tiers" | "desk" | "shelf" | "lab" | "computer" | "table" | "council" | "bench";
};
const fixture = (
  kind: CampusFurniture["kind"],
  x: number,
  z: number,
  width: number,
  depth: number,
): CampusFurniture => ({ kind, ...box(x, z, width, depth) });
export const campusFurniture: Record<CampusInterior, readonly CampusFurniture[]> = {
  senateGround: [
    fixture("tiers", -6, -4.25, 7.5, 4),
    fixture("desk", 1.5, -5, 2.7, 1.3),
    fixture("desk", 5, -5, 2.7, 1.3),
    fixture("bench", 1, 3.5, 3.4, 0.65),
    fixture("bench", 1, 5.25, 3.4, 0.65),
  ],
  senateFirst: [
    ...[-8.5, -5.5, -2.5].map((x) => fixture("shelf", x, -4.5, 1.1, 4.2)),
    fixture("council", 4, -5.15, 5.4, 3),
    fixture("desk", -6, 4, 3, 1.25),
  ],
  engineeringGround: [
    fixture("tiers", -6, -4.25, 7.5, 4),
    ...[1.5, 5.5].flatMap((x) => [-5, -2.5].map((z) => fixture("lab", x, z, 2.1, 1))),
    fixture("bench", 5.25, 4.3, 3, 0.65),
    fixture("desk", 6, 6.5, 2.6, 1.05),
  ],
  engineeringFirst: [
    ...[-8.5, -5.5, -2.5].flatMap((x) =>
      [-5.4, -2.4].map((z) => fixture("computer", x, z, 1.9, 1)),
    ),
    fixture("computer", 0, -5, 2, 1),
    fixture("table", 5, -5.15, 3.5, 1.5),
    fixture("computer", -4, 4, 4.2, 1.1),
  ],
};

export type CampusPassage = {
  name: string;
  from: WalkPoint;
  to: CampusArea;
  arrival: WalkPoint;
  stairs?: true;
};
const door = (
  name: string,
  from: WalkPoint,
  to: CampusArea,
  arrival: WalkPoint,
): CampusPassage => ({ name, from, to, arrival });
const stairs = (to: CampusInterior, up: boolean): CampusPassage => ({
  name: up ? "Go upstairs" : "Go downstairs",
  from: up ? uniosunCampus.stairFoot : uniosunCampus.stairLanding,
  to,
  arrival: up ? uniosunCampus.stairLanding : uniosunCampus.stairFoot,
  stairs: true,
});
const { senate, engineering } = campusBuildings;
export const campusPassages: Record<CampusArea, readonly CampusPassage[]> = {
  grounds: [
    door("Enter Senate Building", senate.approach, "senateGround", uniosunCampus.entrance),
    door(
      "Enter SET & Engineering Complex",
      engineering.approach,
      "engineeringGround",
      uniosunCampus.entrance,
    ),
  ],
  senateGround: [
    door("Return to courtyard", uniosunCampus.entrance, "grounds", senate.approach),
    stairs("senateFirst", true),
  ],
  senateFirst: [stairs("senateGround", false)],
  engineeringGround: [
    door("Return to courtyard", uniosunCampus.entrance, "grounds", engineering.approach),
    stairs("engineeringFirst", true),
  ],
  engineeringFirst: [stairs("engineeringGround", false)],
};

export function campusFloorHeight(area: CampusArea) {
  return area.endsWith("First") ? uniosunCampus.firstFloor : 0;
}

const stairwell = box(9.5, 0.5, 2.2, 6.2);
const exteriorObstacles = [
  senate,
  engineering,
  ...campusTrees,
  ...campusBuses,
  box(-5.3, 16, 1.1, 1.3),
  box(5.3, 16, 1.1, 1.3),
  ...[-16, -9, 9, 16].map((x) => box(x, -2, 0.38, 0.38)),
];
const interiorObstacles = Object.fromEntries(
  Object.entries(campusFurniture).map(([area, furniture]) => [area, [...furniture, stairwell]]),
);
export function routeOnCampus(area: CampusArea, start: WalkPoint, end: WalkPoint) {
  const grounds = area === "grounds";
  const obstacles = grounds ? exteriorObstacles : interiorObstacles[area]!;
  return findGridWalkPath(
    start,
    end,
    ([x, z]) => {
      if (grounds) {
        if (
          Math.abs(x) > 22 ||
          z < -15 ||
          z > 18 ||
          Math.hypot(x, z - 6) <= campusGardenRadius + 0.25
        )
          return false;
      } else if (
        Math.abs(x) > 11 ||
        z < -7.2 ||
        z > 7.5 ||
        (campusFloorHeight(area) && x > 8.25 && z > -3 && z < 4)
      ) {
        return false;
      }
      return obstacles.every(
        ({ x: ox, z: oz, width, depth }) =>
          Math.abs(x - ox) > width / 2 + 0.2 || Math.abs(z - oz) > depth / 2 + 0.2,
      );
    },
    6700,
  );
}
