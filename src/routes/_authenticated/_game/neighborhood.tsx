import { createFileRoute } from "@tanstack/react-router";
import { PlayableNeighborhood } from "@/components/game/PlayableNeighborhood";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/_game/neighborhood")({
  head: () =>
    pageMeta("Neighbourhood", "Walk the streets and compounds of your current Osogbo district."),
  component: PlayableNeighborhood,
});
