// @vitest-environment node
import { expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import {
  artCraftGallery,
  fieldStudyQuestion,
  fieldStudySupports,
  galleryAreas,
  galleryExhibits,
  galleryPassages,
  routeThroughGallery,
  type GalleryArea,
} from "@/game/art-craft-gallery";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

it("keeps the existing Riverside map pin and resolves it to the dedicated gallery", () => {
  const pin = town.landmarks.find(({ id }) => id === artCraftGallery.slug);
  expect(pin?.districtId).toBe("riverside");
  expect(pin?.locationSlug).toBe(artCraftGallery.slug);
  const design = getLocationVenueDesign(artCraftGallery.slug, "");
  expect(resolveVenueScene(artCraftGallery.slug, design)).toBe("artCraftGallery");
});

it("lets students reach every exhibit and stair from each arrival point", () => {
  const areas = Object.keys(galleryAreas) as GalleryArea[];
  for (const area of areas) {
    const arrivals = areas.flatMap((source) =>
      galleryPassages[source].filter(({ to }) => to === area).map(({ arrival }) => arrival),
    );
    if (area === "courtyard") arrivals.push(artCraftGallery.spawn);
    for (const arrival of arrivals) {
      for (const exhibit of galleryExhibits[area]) {
        expect(routeThroughGallery(area, arrival, exhibit.point), exhibit.title).not.toBeNull();
      }
      for (const exit of galleryPassages[area]) {
        expect(routeThroughGallery(area, arrival, exit.approach), exit.label).not.toBeNull();
      }
    }
  }
  expect(routeThroughGallery("archive", [9, -3], [9, 0.5])).toBeNull();
  for (const id of fieldStudySupports) {
    expect(galleryExhibits.exhibition.some((exhibit) => exhibit.id === id)).toBe(true);
  }
  expect(fieldStudyQuestion.choices[fieldStudyQuestion.answer]).toMatch(/resist/);
});
