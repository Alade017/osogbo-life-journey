import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  chooseHomeDistrict,
  fetchHomeDistrictState,
  HOME_DISTRICT_QUERY_KEY,
} from "@/lib/home-districts";

/** Asks every player with no district yet which district they want to live in. */
export function HomeDistrictPopup() {
  const cache = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const state = useQuery({
    queryKey: [HOME_DISTRICT_QUERY_KEY],
    queryFn: fetchHomeDistrictState,
    staleTime: 60_000,
  });

  const open = !!state.data && state.data.chosenSlug === null && state.data.districts.length > 0;
  if (!open) return null;

  async function confirm() {
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await chooseHomeDistrict(selected);
      const name = state.data?.districts.find((district) => district.slug === selected)?.name;
      toast.success(
        result.movedHome
          ? `Your home is now in ${name ?? "your district"}.`
          : `You will live in ${name ?? "your district"}.`,
      );
      await Promise.all([
        cache.invalidateQueries({ queryKey: [HOME_DISTRICT_QUERY_KEY] }),
        cache.invalidateQueries({ queryKey: ["character"] }),
        cache.invalidateQueries({ queryKey: ["housingHome"] }),
      ]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your district could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Where would you like to live?</DialogTitle>
          <DialogDescription>
            Pick the district for your home. Homes you rent or buy later will be in the district you
            choose at that time.
          </DialogDescription>
        </DialogHeader>
        <div role="radiogroup" aria-label="Districts" className="grid gap-2 sm:grid-cols-2">
          {state.data?.districts.map((district) => {
            const active = selected === district.slug;
            return (
              <button
                key={district.slug}
                type="button"
                role="radio"
                aria-checked={active}
                className={
                  "min-h-11 rounded-xl border px-3 py-2 text-left text-sm font-semibold " +
                  (active ? "border-primary bg-primary/10" : "border-border bg-background")
                }
                onClick={() => setSelected(district.slug)}
              >
                {district.name}
              </button>
            );
          })}
        </div>
        {error && (
          <p className="text-sm text-muted-foreground" role="alert">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button
            className="min-h-11 w-full"
            disabled={!selected || busy}
            onClick={() => void confirm()}
          >
            Choose this district
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
