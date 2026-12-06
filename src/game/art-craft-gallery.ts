import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const artCraftGallery = {
  slug: "art-craft-gallery",
  name: "Art and Craft Gallery",
  description: "A Riverside exhibition and study venue for Adire, woodcarving, and sculpture.",
  spawn: [0, 13] as WalkPoint,
  firstFloor: 3.35,
} as const;

export const galleryAreas = {
  courtyard: "Sculpture courtyard",
  exhibition: "Ground floor · Heritage exhibition",
  archive: "First floor · Archive and study rooms",
};

export type GalleryArea = keyof typeof galleryAreas;
type GalleryBox = { x: number; z: number; w: number; d: number };
type ExhibitKind = "sculpture" | "textile" | "carving" | "shelves" | "desk" | "terminal";

export type GalleryExhibit = {
  id: string;
  title: string;
  kind: ExhibitKind;
  fixture: GalleryBox;
  point: WalkPoint;
  note: string;
};

export const galleryExhibits: Record<GalleryArea, readonly GalleryExhibit[]> = {
  courtyard: [
    {
      id: "court-tall",
      title: "Tall Forms",
      kind: "sculpture",
      fixture: { x: -4, z: 5, w: 1.1, d: 1.1 },
      point: [-4, 6.5],
      note: "Walk around this piece to see how the opening changes shape against the courtyard.",
    },
    {
      id: "court-forms",
      title: "Forms in Balance",
      kind: "sculpture",
      fixture: { x: 4, z: 2, w: 1.1, d: 1.1 },
      point: [4, 3.5],
      note: "Compare the wide base with the narrow form above it.",
    },
  ],
  exhibition: [
    {
      id: "adire",
      title: "Adire textiles",
      kind: "textile",
      fixture: { x: -6.5, z: -3.7, w: 5, d: 0.35 },
      point: [-6.5, -2.3],
      note: "Resist protects parts of a cloth from dye. Look for the pale marks that repeat across the indigo field.",
    },
    {
      id: "woodcarving",
      title: "Relief woodcarving",
      kind: "carving",
      fixture: { x: 3.5, z: -4.9, w: 5, d: 0.35 },
      point: [3.5, -3.5],
      note: "Compare the raised motif with the background the carver cut away.",
    },
    {
      id: "plinth",
      title: "Sculpture collection",
      kind: "sculpture",
      fixture: { x: -1, z: 1.5, w: 1.3, d: 1.3 },
      point: [-1, 3],
      note: "Observe the spaces cut through the form. The gaps change as you move around the plinth.",
    },
    {
      id: "rotation",
      title: "Rotating exhibition · Pattern Studies",
      kind: "textile",
      fixture: { x: -6, z: 3.5, w: 3.8, d: 0.35 },
      point: [-6, 5],
      note: "Compare how the two fictional works use one repeating unit to build different patterns.",
    },
  ],
  archive: [
    {
      id: "catalogue",
      title: "Archive library",
      kind: "shelves",
      fixture: { x: -7.5, z: -4.6, w: 4.5, d: 0.9 },
      point: [-7.5, -3],
      note: "The object catalogue records material, technique, and condition for study.",
    },
    {
      id: "study",
      title: "UNIOSUN field study room",
      kind: "desk",
      fixture: { x: -4.7, z: 1.7, w: 4.4, d: 1.7 },
      point: [-4.7, 3.5],
      note: "Use the notes from the Adire and woodcarving displays to complete the field study.",
    },
    {
      id: "digital",
      title: "Digital archive",
      kind: "terminal",
      fixture: { x: 3.5, z: 2.7, w: 3.4, d: 1 },
      point: [3.5, 4],
      note: "Look closely at the recorded fabric patterns before comparing them with the original downstairs.",
    },
    {
      id: "curator",
      title: "Curator’s office",
      kind: "desk",
      fixture: { x: 4.5, z: -5, w: 3.8, d: 1.4 },
      point: [4.5, -3.5],
      note: "The curator checks labels and object condition before an exhibition opens.",
    },
  ],
};

export const fieldStudySupports = ["adire", "woodcarving"] as const;
export const fieldStudyQuestion = {
  prompt: "What causes the pale marks on the Adire cloth?",
  choices: [
    "The dye is blocked by resist.",
    "The marks are carved into the cloth.",
    "The dye is brushed off after display.",
  ],
  answer: 0,
  explanation: "The resist keeps dye from reaching selected parts of the cloth.",
} as const;

export type GalleryPassage = {
  label: string;
  approach: WalkPoint;
  to: GalleryArea;
  arrival: WalkPoint;
  stair?: true;
};
export const galleryPassages: Record<GalleryArea, readonly GalleryPassage[]> = {
  courtyard: [
    { label: "Enter exhibition", approach: [0, -3.5], to: "exhibition", arrival: [0, 7] },
  ],
  exhibition: [
    { label: "Return to courtyard", approach: [0, 7], to: "courtyard", arrival: [0, -3.5] },
    { label: "Go upstairs", approach: [9, 4], to: "archive", arrival: [9, -3], stair: true },
  ],
  archive: [
    { label: "Go downstairs", approach: [9, -3], to: "exhibition", arrival: [9, 4], stair: true },
  ],
};

export const galleryBuildings = [
  { x: 0, z: -8.6, w: 24, d: 8.2 },
  { x: -10, z: -2.4, w: 5.2, d: 7.6 },
  { x: 10, z: -2.4, w: 5.2, d: 7.6 },
];

export const galleryPlants = [-11.4, 11.4].flatMap((x) =>
  [4, 8, 12].map((z) => ({ x, z, w: 1, d: 1 })),
);

export function galleryFloor(area: GalleryArea) {
  return area === "archive" ? artCraftGallery.firstFloor : 0;
}

export function routeThroughGallery(area: GalleryArea, start: WalkPoint, end: WalkPoint) {
  const exterior = area === "courtyard";
  const fixtures = galleryExhibits[area].map((exhibit) => exhibit.fixture);
  const barriers = exterior
    ? [...galleryBuildings, ...galleryPlants]
    : [
        { x: 9, z: 0.5, w: 2.15, d: 6.2 },
        ...(area === "archive" ? [{ x: -1.3, z: -5.3, w: 0.22, d: 3.8 }] : []),
      ];
  const obstacles = [...fixtures, ...barriers];
  return findGridWalkPath(start, end, ([x, z]) => {
    if (exterior) {
      if (Math.abs(x) > 12.4 || z < -7 || z > 13.5) return false;
    } else if (
      Math.abs(x) > 10.5 ||
      z < -7 ||
      z > 7.5 ||
      (area === "archive" && x > 7.7 && z > -3 && z < 4)
    )
      return false;
    return obstacles.every(
      ({ x: ox, z: oz, w, d }) => Math.abs(x - ox) > w / 2 + 0.2 || Math.abs(z - oz) > d / 2 + 0.2,
    );
  });
}
