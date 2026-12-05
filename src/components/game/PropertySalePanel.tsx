import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  fetchPropertySaleQuotes,
  propertySaleErrorMessage,
  sellPropertyToNpc,
  type PropertySaleQuote,
} from "@/lib/property-sale";
import { formatNaira } from "@/lib/game";
import "./property-sale.css";

/** Lists the player's homes and stalls that an NPC buyer will take, with a confirm step. */
export function PropertySalePanel() {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<string | null>(null);
  const saleRequestIds = useRef(new Map<string, string>());
  const quotes = useQuery({
    queryKey: ["property-sale-quotes"],
    queryFn: fetchPropertySaleQuotes,
  });

  const sale = useMutation({
    mutationFn: (quote: PropertySaleQuote) => {
      const requestId = saleRequestIds.current.get(quote.playerPropertyId) ?? crypto.randomUUID();
      saleRequestIds.current.set(quote.playerPropertyId, requestId);
      return sellPropertyToNpc(
        quote.playerPropertyId,
        requestId as Parameters<typeof sellPropertyToNpc>[1],
      );
    },
    onSuccess: (result, quote) => {
      saleRequestIds.current.delete(quote.playerPropertyId);
      toast.success(`${result.propertyName} sold for ${formatNaira(result.amountMinor)}.`);
      setConfirming(null);
      void queryClient.invalidateQueries({ queryKey: ["property-sale-quotes"] });
      void queryClient.invalidateQueries({ queryKey: ["ownedHouses"] });
      void queryClient.invalidateQueries({ queryKey: ["wallet"] });
    },
    onError: (error) => toast.error(propertySaleErrorMessage(error)),
  });

  const sellable = (quotes.data ?? []).filter((quote) => quote.sellable);
  return (
    <section className="property-sale-panel" aria-labelledby="property-sale-heading">
      <h2 id="property-sale-heading">Sell to an NPC buyer</h2>
      {quotes.isPending ? (
        <p className="property-sale-note" role="status">
          Loading sellable assets…
        </p>
      ) : null}
      {quotes.isError ? (
        <div className="property-sale-note" role="alert">
          <p>Could not load your sellable assets.</p>
          <button type="button" onClick={() => void quotes.refetch()}>
            Try again
          </button>
        </div>
      ) : null}
      {!quotes.isPending && !quotes.isError && sellable.length === 0 ? (
        <p className="property-sale-note">You have no homes or stalls ready to sell.</p>
      ) : null}
      <p className="property-sale-note">
        NPC buyers pay a share of the price you paid. A furnished home sells with its furniture.
      </p>
      <ul>
        {sellable.map((quote) => {
          const isConfirming = confirming === quote.playerPropertyId;
          return (
            <li key={quote.playerPropertyId}>
              <span>
                {quote.propertyName} · {quote.kind === "stall" ? "Market stall" : "Home"}
              </span>
              {isConfirming ? (
                <span className="property-sale-confirm">
                  <button
                    type="button"
                    disabled={sale.isPending}
                    onClick={() => sale.mutate(quote)}
                  >
                    {sale.isPending ? "Selling…" : `Confirm for ${formatNaira(quote.amountMinor)}`}
                  </button>
                  <button
                    type="button"
                    disabled={sale.isPending}
                    onClick={() => setConfirming(null)}
                  >
                    Keep it
                  </button>
                </span>
              ) : (
                <button type="button" onClick={() => setConfirming(quote.playerPropertyId)}>
                  Sell for {formatNaira(quote.amountMinor)}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
