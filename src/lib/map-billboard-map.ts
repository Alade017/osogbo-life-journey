import townData from "@/data/osogbo-town.json";
import { MAP_LANDMARK_LOCATION_SLUG } from "@/components/map/map-location-links";
import type { Advertisement, GameBillboard, Location } from "@/lib/game";
import type { Database } from "@/integrations/supabase/types";

export const DISTRICT_BILLBOARD_ROTATION_MS = 10_000;

const districtByLandmark = new Map(
  townData.landmarks.map(({ id, districtId }) => [id, districtId]),
);

export function getBillboardDistrictId(landmarkId: string) {
  return districtByLandmark.get(landmarkId);
}

export type BillboardCampaign = Advertisement;
export type PlayerBillboardCampaign = {
  id: string;
  billboard_id: string;
  advertiser_name: string;
  title: string;
  description: string;
  creative_theme: string;
  starts_at: string;
  ends_at: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type CurrentMapBillboard = {
  landmarkId: string;
  count: number;
  billboard: GameBillboard;
  advertisement: BillboardCampaign;
};

/** Resolve server location IDs through the map's existing landmark links. */
export function getBillboardLandmarkId(
  locationId: string,
  locations: Pick<Location, "id" | "slug">[],
) {
  const slug = locations.find((location) => location.id === locationId)?.slug;
  if (!slug) return null;
  return (
    townData.landmarks.find((landmark) => MAP_LANDMARK_LOCATION_SLUG[landmark.id] === slug)?.id ??
    null
  );
}

export function isCurrentAdvertisement(advertisement: BillboardCampaign, now: number) {
  const startsAt = Date.parse(advertisement.starts_at);
  const endsAt = advertisement.ends_at
    ? Date.parse(advertisement.ends_at)
    : Number.POSITIVE_INFINITY;
  return advertisement.status === "active" && startsAt <= now && endsAt > now;
}

export function playerCampaignAsAdvertisement(
  campaign: PlayerBillboardCampaign,
): BillboardCampaign {
  return {
    id: campaign.id,
    slug: `player-${campaign.id}`,
    billboard_id: campaign.billboard_id,
    advertiser_name: campaign.advertiser_name,
    title: campaign.title,
    description: campaign.description,
    creative_image_url: null,
    creative_theme: campaign.creative_theme,
    call_to_action: null,
    destination_action: "none",
    destination_url: null,
    starts_at: campaign.starts_at,
    ends_at: campaign.ends_at,
    status: campaign.status,
    created_at: campaign.created_at,
    updated_at: campaign.updated_at,
  };
}

export function getCurrentMapBillboards(
  billboards: GameBillboard[],
  advertisements: BillboardCampaign[],
  playerAdvertisements: PlayerBillboardCampaign[],
  locations: Pick<Location, "id" | "slug">[],
  now: number,
): (CurrentMapBillboard & { districtId: string })[] {
  const locationBySlug = new Map(locations.map((location) => [location.slug, location.id]));
  const landmarkByLocationId = new Map<string, string>();
  for (const landmark of townData.landmarks) {
    const slug = MAP_LANDMARK_LOCATION_SLUG[landmark.id];
    const locationId = slug ? locationBySlug.get(slug) : undefined;
    if (locationId && !landmarkByLocationId.has(locationId)) {
      landmarkByLocationId.set(locationId, landmark.id);
    }
  }

  const activeCampaigns = [
    ...advertisements,
    ...playerAdvertisements.map(playerCampaignAsAdvertisement),
  ].filter((advertisement) => isCurrentAdvertisement(advertisement, now));
  const boardById = new Map(
    billboards
      .filter((billboard) => billboard.status === "active")
      .map((billboard) => [billboard.id, billboard]),
  );
  const campaignsByDistrict = new Map<
    string,
    { landmarkId: string; billboard: GameBillboard; advertisement: BillboardCampaign }[]
  >();

  for (const advertisement of activeCampaigns) {
    const billboard = boardById.get(advertisement.billboard_id);
    const landmarkId = billboard ? landmarkByLocationId.get(billboard.location_id) : undefined;
    if (!billboard || !landmarkId) continue;
    const districtId = getBillboardDistrictId(landmarkId);
    if (!districtId) continue;
    const campaigns = campaignsByDistrict.get(districtId) ?? [];
    campaigns.push({ landmarkId, billboard, advertisement });
    campaignsByDistrict.set(districtId, campaigns);
  }

  return [...campaignsByDistrict].map(([districtId, campaigns]) => {
    campaigns.sort((a, b) => a.advertisement.id.localeCompare(b.advertisement.id));
    const index = Math.floor(now / DISTRICT_BILLBOARD_ROTATION_MS) % campaigns.length;
    return { districtId, count: campaigns.length, ...campaigns[index]! };
  });
}
