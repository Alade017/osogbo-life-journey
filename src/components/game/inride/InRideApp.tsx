import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Car, Check, ChevronDown, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  inRideProgress,
  isActiveInRideStatus,
  minimumInRideOffer,
  type InRideStatus,
  type InRideTrip,
} from "@/game/inride";
import { formatNaira, q } from "@/lib/game";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { parseSavedAppearance } from "@/game/character-animation";
import type { Appearance } from "@/game/avatar-appearance";
import { InRideScene, type RideRider } from "./InRideScene";
import { INRIDE_KEY, useInRideDestinations, useInRideFare, useInRideTrips } from "./use-inride";

const STATUS_LABEL: Record<InRideStatus, string> = {
  searching: "Looking for a driver",
  counter_offer: "Driver counter-offer",
  driver_en_route: "Driver on the way",
  driver_arrived: "Driver is outside",
  riding: "On the way",
  completed: "Arrived",
  cancelled: "Cancelled",
};

/** Colours for each status pill: amber while waiting on someone, sky while moving, green when it is done. */
const STATUS_TONE: Record<InRideStatus, string> = {
  searching: "bg-amber-100 text-amber-950",
  counter_offer: "bg-amber-100 text-amber-950",
  driver_en_route: "bg-sky-100 text-sky-950",
  driver_arrived: "bg-emerald-100 text-emerald-950",
  riding: "bg-sky-100 text-sky-950",
  completed: "bg-emerald-100 text-emerald-950",
  cancelled: "bg-muted text-muted-foreground",
};

/** The InRide app: order a ride from wherever you are, agree the fare with a driver, and follow the car. */
export function InRideApp() {
  const client = useQueryClient();
  const fare = useInRideFare().data ?? null;
  const destinations = useInRideDestinations().data ?? [];
  const trips = useInRideTrips();
  const wallet = useQuery(q.wallet()).data;
  const character = useQuery(q.character()).data;
  const equipment = useQuery(q.equipment()).data;
  const rawAppearance = character?.appearance;
  const appearance = useMemo(
    () =>
      rawAppearance && typeof rawAppearance === "object" && !Array.isArray(rawAppearance)
        ? (rawAppearance as Appearance)
        : parseSavedAppearance(rawAppearance),
    [rawAppearance],
  );
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const rider: RideRider = {
    name: character?.name ?? "You",
    gender: character?.gender ?? "nonbinary",
    appearance,
    equipment: outfit,
  };
  const [destination, setDestination] = useState("");
  const [offerInput, setOfferInput] = useState("");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const trip = trips.data?.find((item) => isActiveInRideStatus(item.status)) ?? null;
  const recent = trips.data ?? [];
  const minimum = fare === null ? 0 : minimumInRideOffer(fare);
  const offer = offerInput === "" ? (fare ?? 0) : Number(offerInput);
  const offerValid = fare !== null && Number.isInteger(offer) && offer >= minimum;
  const canSend = !!destination && offerValid && !!wallet && wallet.balance >= offer && !trip;

  // Explains what is missing before the rider can send, so the disabled button is never a mystery.
  const hint = trip
    ? null
    : fare === null
      ? "Fares are unavailable right now."
      : !destination
        ? "Choose where you are going to continue."
        : !offerValid
          ? `Offer at least ${formatNaira(minimum)}.`
          : wallet && wallet.balance < offer
            ? "Your balance is not enough for this offer."
            : null;

  const refresh = () => {
    void client.invalidateQueries({ queryKey: INRIDE_KEY });
    void client.invalidateQueries({ queryKey: q.wallet().queryKey });
    void client.invalidateQueries({ queryKey: q.transactions().queryKey });
  };

  const request = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("inride_request", {
        p_destination_slug: destination,
        p_offer_minor: offer,
        p_request_id: crypto.randomUUID(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setDestination("");
      setOfferInput("");
      toast.success("Offer sent. Looking for a driver.");
      refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const respond = useMutation({
    mutationFn: async (accept: boolean) => {
      if (!trip) throw new Error("No ride to answer");
      const { error } = await supabase.rpc("inride_respond", {
        p_trip: trip.id,
        p_accept: accept,
      });
      if (error) throw error;
      return accept;
    },
    onSuccess: (accepted) => {
      toast.success(accepted ? "Fare agreed. Your driver is on the way." : "Offer declined.");
      refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const cancel = useMutation({
    mutationFn: async (tripId: string) => {
      const { error } = await supabase.rpc("inride_cancel", { p_trip: tripId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Ride cancelled.");
      refresh();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="space-y-4 px-4 py-4 text-sm">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl border-2 border-edge bg-card">
            <Car aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-bold leading-tight">InRide</h2>
            <p className="text-muted-foreground">
              Suggested fare {fare === null ? "unavailable" : formatNaira(fare)}
            </p>
          </div>
        </div>
        {wallet && (
          <div className="rounded-xl border-2 border-edge bg-card px-3 py-1.5 text-right">
            <p className="text-[0.65rem] font-semibold uppercase tracking-wide text-muted-foreground">
              Balance
            </p>
            <p className="font-bold">{formatNaira(wallet.balance)}</p>
          </div>
        )}
      </header>

      <div className="overflow-hidden rounded-2xl border-2 border-edge bg-sky-100">
        {/* After a ride ends, the map keeps showing where the car dropped the rider off. */}
        <InRideScene trip={trip ?? lastArrived(recent)} rider={rider} />
      </div>

      {trip ? (
        <ActiveTrip
          trip={trip}
          now={now}
          busy={respond.isPending || cancel.isPending}
          onRespond={(accept) => respond.mutate(accept)}
          onCancel={() => cancel.mutate(trip.id)}
        />
      ) : (
        <section
          aria-label="Order a ride"
          className="space-y-4 rounded-2xl border-2 border-edge bg-card p-4"
        >
          <div className="space-y-1.5">
            <span id="inride-destination-label" className="block font-bold">
              Where to?
            </span>
            <DestinationPicker
              labelId="inride-destination-label"
              places={destinations}
              value={destination}
              onChange={setDestination}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="inride-offer" className="block font-bold">
              Your offer
            </label>
            <div className="flex items-center gap-2 rounded-xl border-2 border-edge bg-background px-3">
              <span aria-hidden="true" className="font-bold text-muted-foreground">
                ₦
              </span>
              <input
                id="inride-offer"
                type="number"
                inputMode="numeric"
                min={minimum}
                step={1}
                className="w-full bg-transparent py-2.5 font-semibold outline-none"
                value={offerInput === "" && fare !== null ? String(fare) : offerInput}
                onChange={(event) => setOfferInput(event.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2 pt-1" aria-label="Quick offers">
              {quickOffers(minimum, fare).map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setOfferInput(String(amount))}
                  className={`rounded-full border-2 px-3 py-1 text-xs font-semibold ${
                    offer === amount ? "border-edge bg-foreground text-background" : "border-edge"
                  }`}
                >
                  {formatNaira(amount)}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Offers start at {formatNaira(minimum)}. A driver accepts or counter-offers.
            </p>
          </div>

          {hint && <p className="text-sm font-semibold text-amber-900">{hint}</p>}

          <button
            type="button"
            disabled={!canSend || request.isPending}
            onClick={() => request.mutate()}
            className="w-full rounded-xl border-2 border-edge bg-foreground px-3 py-3 font-bold text-background disabled:opacity-50"
          >
            {request.isPending ? "Sending…" : "Send offer"}
          </button>
        </section>
      )}

      <section aria-labelledby="inride-trips-heading" className="space-y-2">
        <h3 id="inride-trips-heading" className="font-bold">
          Your rides
        </h3>
        {recent.length === 0 ? (
          <p className="rounded-xl border-2 border-dashed border-edge p-4 text-center text-muted-foreground">
            No rides yet. Your trips appear here.
          </p>
        ) : (
          <ul className="space-y-2">
            {recent.map((item) => (
              <li key={item.id} className="rounded-xl border-2 border-edge bg-card p-3">
                <div className="flex items-center justify-between gap-2">
                  <strong className="truncate">{item.destinationName}</strong>
                  <span className="shrink-0 font-semibold">
                    {formatNaira(item.agreedMinor ?? item.offerMinor)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${STATUS_TONE[item.status]}`}
                  >
                    {STATUS_LABEL[item.status]}
                  </span>
                  <span className="truncate text-muted-foreground">from {item.pickupName}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** The most recent trip, when it has ended at its destination; otherwise null. */
function lastArrived(trips: InRideTrip[]): InRideTrip | null {
  const latest = trips[0];
  return latest?.status === "completed" ? latest : null;
}

/** Quick offer amounts: the minimum, the suggested fare, and a little above it. Duplicates are dropped. */
function quickOffers(minimum: number, fare: number | null): number[] {
  if (fare === null) return [];
  const amounts = [minimum, fare, Math.round((fare * 1.5) / 100) * 100];
  return [...new Set(amounts.filter((amount) => amount >= minimum))];
}

/**
 * Destination picker that opens inside the phone rather than the system picker, which takes over the
 * whole screen on phones. The list scrolls, and it can be searched.
 */
function DestinationPicker({
  labelId,
  places,
  value,
  onChange,
}: {
  labelId: string;
  places: { slug: string; name: string }[];
  value: string;
  onChange: (slug: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = places.find((place) => place.slug === value);
  const search = query.trim().toLowerCase();
  const matches = places.filter((place) => place.name.toLowerCase().includes(search));

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={labelId}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border-2 border-edge bg-background px-3 py-2.5 text-left"
      >
        <span className={selected ? "font-semibold" : "text-muted-foreground"}>
          {selected?.name ?? "Choose a destination"}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border-2 border-edge bg-card shadow-lg">
          <div className="border-b border-edge p-2">
            <input
              type="search"
              aria-label="Search destinations"
              placeholder="Search places"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoFocus
              className="w-full rounded-lg border border-edge bg-background px-3 py-2 outline-none"
            />
          </div>
          <div
            id={listId}
            role="listbox"
            aria-labelledby={labelId}
            className="max-h-56 overflow-y-auto py-1"
          >
            {matches.length === 0 && (
              <p className="px-3 py-3 text-muted-foreground">No place matches “{query.trim()}”.</p>
            )}
            {matches.map((place) => {
              const isSelected = place.slug === value;
              return (
                <button
                  key={place.slug}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(place.slug);
                    setOpen(false);
                    setQuery("");
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-muted"
                >
                  <span className={isSelected ? "font-bold" : ""}>{place.name}</span>
                  {isSelected && <Check aria-hidden="true" className="size-4 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function ActiveTrip({
  trip,
  now,
  busy,
  onRespond,
  onCancel,
}: {
  trip: InRideTrip;
  now: number;
  busy: boolean;
  onRespond: (accept: boolean) => void;
  onCancel: () => void;
}) {
  const progress = Math.round(inRideProgress(trip, now) * 100);
  const canCancel = trip.status !== "driver_arrived" && trip.status !== "riding";
  const showRoute =
    trip.status === "driver_en_route" ||
    trip.status === "driver_arrived" ||
    trip.status === "riding" ||
    trip.status === "completed";

  return (
    <section
      aria-label="Your ride"
      className="space-y-4 rounded-2xl border-2 border-edge bg-card p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${STATUS_TONE[trip.status]}`}>
          {STATUS_LABEL[trip.status]}
        </span>
        {trip.agreedMinor !== null && (
          <span className="font-semibold">{formatNaira(trip.agreedMinor)}</span>
        )}
      </div>

      {trip.status === "searching" && (
        <p className="text-muted-foreground">
          Your offer of {formatNaira(trip.offerMinor)} is with nearby drivers.
        </p>
      )}

      {trip.status === "counter_offer" && trip.counterMinor !== null && (
        <div className="space-y-3 rounded-xl border-2 border-edge bg-background p-3">
          <p>
            A driver counter-offers <strong>{formatNaira(trip.counterMinor)}</strong> for your trip.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => onRespond(true)}
              className="flex-1 rounded-xl border-2 border-edge bg-foreground px-3 py-2.5 font-bold text-background disabled:opacity-50"
            >
              Accept {formatNaira(trip.counterMinor)}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onRespond(false)}
              className="flex-1 rounded-xl border-2 border-edge px-3 py-2.5 font-semibold disabled:opacity-50"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {trip.status === "driver_arrived" && (
        <p role="alert" className="rounded-xl bg-amber-100 p-3 font-semibold text-amber-950">
          Your driver is outside {trip.pickupName}. Head out to get in.
        </p>
      )}

      {showRoute && (
        <div aria-label="Route" className="space-y-2">
          <div className="flex items-start justify-between gap-2 text-xs">
            <span className="flex min-w-0 items-center gap-1 text-muted-foreground">
              <MapPin className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{trip.pickupName}</span>
            </span>
            <span className="flex min-w-0 items-center gap-1 font-semibold">
              <MapPin className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{trip.destinationName}</span>
            </span>
          </div>
          <div className="relative pt-3">
            <div
              role="progressbar"
              aria-label="Car progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="relative h-2 rounded-full bg-muted"
            >
              <div
                className="h-2 rounded-full bg-foreground transition-[width]"
                style={{ width: `${progress}%` }}
              />
            </div>
            <Car
              aria-hidden="true"
              className="absolute top-0 size-5 -translate-x-1/2 transition-[left]"
              style={{ left: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {canCancel && (
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="w-full rounded-xl border-2 border-edge px-3 py-2 font-semibold disabled:opacity-50"
        >
          Cancel ride
        </button>
      )}
    </section>
  );
}
