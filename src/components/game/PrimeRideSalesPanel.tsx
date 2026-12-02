import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatNaira, q } from "@/lib/game";
import { OWNS_CAR_QUERY_KEY } from "@/hooks/use-owns-car";

const OWNED_QUERY_KEY = "ownedVehicles";

type ForSale = { model_id: string; name: string; category: string; price: number };

/** PrimeRide's sales floor: lists the cars for sale and buys one from the player's balance. */
export function PrimeRideSalesPanel() {
  const queryClient = useQueryClient();
  const { data: character } = useQuery(q.character());
  const { data: wallet } = useQuery(q.wallet());
  const characterId = character?.id;

  const catalogue = useQuery({
    queryKey: ["dealershipVehicles"],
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
  });

  const owned = useQuery({
    queryKey: [OWNED_QUERY_KEY, characterId],
    enabled: !!characterId,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase
        .from("character_vehicles")
        .select("model_id")
        .eq("character_id", characterId!);
      if (error) throw error;
      return (data ?? []).map((row) => row.model_id);
    },
  });

  const ownedCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const id of owned.data ?? []) counts.set(id, (counts.get(id) ?? 0) + 1);
    return counts;
  }, [owned.data]);

  const buy = useMutation({
    mutationFn: async (modelId: string) => {
      const { data, error } = await supabase.rpc("buy_dealership_vehicle", { p_model_id: modelId });
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, modelId) => {
      const car = catalogue.data?.find((item) => item.model_id === modelId);
      toast.success(`You bought the ${car?.name ?? "car"}.`);
      void queryClient.invalidateQueries({ queryKey: [OWNS_CAR_QUERY_KEY] });
      void queryClient.invalidateQueries({ queryKey: [OWNED_QUERY_KEY] });
      void queryClient.invalidateQueries({ queryKey: q.wallet().queryKey });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const balance = Number(wallet?.balance ?? 0);
  const cars = catalogue.data ?? [];

  return (
    <section aria-label="Cars for sale at PrimeRide" className="mt-4 grid gap-3">
      <h2 className="text-lg font-bold">Cars for sale</h2>
      <p className="text-sm text-muted-foreground">
        Your balance: {formatNaira(balance)}. Owned cars let you travel by car.
      </p>
      {catalogue.isError && <p role="alert">The showroom price list could not load.</p>}
      <ul className="grid gap-2">
        {cars.map((car) => {
          const count = ownedCount.get(car.model_id) ?? 0;
          const canAfford = balance >= car.price;
          return (
            <li
              key={car.model_id}
              className="flex items-center justify-between gap-3 rounded-lg border border-edge p-3"
            >
              <div>
                <strong>{car.name}</strong>
                <div className="text-xs text-muted-foreground">
                  {car.category === "exotic" ? "Exotic" : "Standard"} · {formatNaira(car.price)}
                  {count > 0 ? ` · Owned: ${count}` : ""}
                </div>
              </div>
              <Button
                size="sm"
                disabled={!canAfford || buy.isPending || !characterId}
                onClick={() => buy.mutate(car.model_id)}
                aria-label={`Buy ${car.name} for ${formatNaira(car.price)}`}
              >
                {canAfford ? "Buy" : "Not enough funds"}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
