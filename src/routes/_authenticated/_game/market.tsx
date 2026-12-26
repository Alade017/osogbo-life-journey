import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/game/ui";
import { ShopCatalogue } from "@/components/game/ShopCatalogue";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/_game/market")({
  head: () => pageMeta("Market", "Buy and sell goods at Osogbo shops."),
  component: MarketPage,
});

export function MarketPage({
  shopSlug,
  foodOnly = false,
  embedded = false,
}: { shopSlug?: string | null; foodOnly?: boolean; embedded?: boolean } = {}) {
  return (
    <>
      {!embedded && <PageHeader title={foodOnly ? "Food & drinks" : "City market"} />}
      <ShopCatalogue
        {...(shopSlug === undefined ? {} : { shopSlug })}
        foodOnly={foodOnly}
        compact={embedded}
      />
    </>
  );
}
