import { useMemo, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { q } from "@/lib/game";
import { OWNS_CAR_QUERY_KEY } from "@/hooks/use-owns-car";
import { OWNED_VEHICLES_QUERY_KEY, ownedVehicleModelIds } from "@/lib/vehicle-service";

export type ForSale = { model_id: string; name: string; category: string; price: number };

/** Shared read-only active catalogue query for the player shop and NPC simulation. */
export function primeRideCatalogueQuery() {
  return {
    queryKey: ["dealershipVehicles"] as const,
    queryFn: async (): Promise<ForSale[]> => {
      const { data, error } = await supabase
        .from("dealership_vehicles")
        .select("model_id, name, category, price")
        .eq("is_active", true)
        .order("sort_order");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  };
}

/** PrimeRide's price list, the player's owned cars and the purchase call (server-authoritative). */
export function usePrimeRideSales() {
  const queryClient = useQueryClient();
  const { data: character } = useQuery(q.character());
  const { data: wallet } = useQuery(q.wallet());
  const characterId = character?.id;
  const catalogue = useQuery(primeRideCatalogueQuery());

  const owned = useQuery({
    queryKey: [OWNED_VEHICLES_QUERY_KEY, characterId],
    enabled: !!characterId,
    queryFn: () => ownedVehicleModelIds(characterId!),
  });

  const ownedCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const id of owned.data ?? []) counts.set(id, (counts.get(id) ?? 0) + 1);
    return counts;
  }, [owned.data]);

  // The request ID stays the same while a purchase is being retried, so a retry
  // after a lost response cannot charge the wallet twice.
  const pendingPurchase = useRef<{ modelId: string; requestId: string } | null>(null);

  const buy = useMutation({
    mutationFn: async (modelId: string) => {
      if (pendingPurchase.current?.modelId !== modelId) {
        pendingPurchase.current = { modelId, requestId: crypto.randomUUID() };
      }
      const requestId = pendingPurchase.current.requestId;
      const { data, error } = await supabase.rpc("buy_dealership_vehicle", {
        p_model_id: modelId,
        p_request_id: requestId,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, modelId) => {
      pendingPurchase.current = null;
      const car = catalogue.data?.find((item) => item.model_id === modelId);
      toast.success(`You bought the ${car?.name ?? "car"}.`);
      void queryClient.invalidateQueries({ queryKey: [OWNS_CAR_QUERY_KEY] });
      void queryClient.invalidateQueries({ queryKey: [OWNED_VEHICLES_QUERY_KEY] });
      void queryClient.invalidateQueries({ queryKey: q.wallet().queryKey });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return {
    cars: catalogue.data ?? [],
    catalogueError: catalogue.isError,
    ownedCount,
    balance: Number(wallet?.balance ?? 0),
    characterId,
    buy,
  };
}
