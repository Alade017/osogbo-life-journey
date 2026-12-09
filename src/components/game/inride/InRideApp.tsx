import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Car, MapPin } from "lucide-react";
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
import type { RideRider } from "./InRideScene";
import { InRideScene } from "./InRideScene";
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
    <div className="space-y-4 text-sm">
      <header className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-lg border-2 border-edge">
          <Car aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg font-bold">InRide</h2>
          <p className="text-muted-foreground">
            Suggested fare {fare === null ? "unavailable" : formatNaira(fare)}
            {wallet && <> · Cash {formatNaira(wallet.balance)}</>}
          </p>
        </div>
      </header>

      {trip ? (
        <ActiveTrip
          trip={trip}
          rider={rider}
          now={now}
          busy={respond.isPending || cancel.isPending}
          onRespond={(accept) => respond.mutate(accept)}
          onCancel={() => cancel.mutate(trip.id)}
        />
      ) : (
        <section
          aria-label="Order a ride"
          className="space-y-3 rounded-lg border-2 border-edge p-3"
        >
          <label className="block">
            <span className="font-semibold">Where to?</span>
            <select
              className="mt-1 block w-full rounded-md border-2 border-edge bg-background px-2 py-1"
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
            >
              <option value="">Choose a destination</option>
              {destinations.map((place) => (
                <option key={place.slug} value={place.slug}>
                  {place.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="font-semibold">Your offer (₦)</span>
            <input
              type="number"
              inputMode="numeric"
              min={minimum}
              step={1}
              className="mt-1 block w-full rounded-md border-2 border-edge bg-background px-2 py-1"
              value={offerInput === "" && fare !== null ? String(fare) : offerInput}
              onChange={(event) => setOfferInput(event.target.value)}
            />
          </label>
          <p className="text-muted-foreground">
            Offers start at {formatNaira(minimum)}. A driver accepts or counter-offers.
          </p>
          <button
            type="button"
            disabled={!canSend || request.isPending}
            onClick={() => request.mutate()}
            className="w-full rounded-lg border-2 border-edge px-3 py-2 font-bold disabled:opacity-50"
          >
            {request.isPending
              ? "Sending…"
              : wallet && offerValid && wallet.balance < offer
                ? "Insufficient cash"
                : "Send offer"}
          </button>
        </section>
      )}

      <section aria-labelledby="inride-trips-heading" className="space-y-2">
        <h3 id="inride-trips-heading" className="font-bold">
          Your rides
        </h3>
        {recent.length === 0 ? (
          <p className="text-muted-foreground">No rides yet.</p>
        ) : (
          <ul className="space-y-2">
            {recent.map((item) => (
              <li key={item.id} className="rounded-md border border-edge p-2">
                <div className="flex items-center justify-between gap-2">
                  <strong>{item.destinationName}</strong>
                  <span className="text-xs">
                    {formatNaira(item.agreedMinor ?? item.offerMinor)}
                  </span>
                </div>
                <p className="text-muted-foreground">
                  {STATUS_LABEL[item.status]} · from {item.pickupName}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ActiveTrip({
  trip,
  rider,
  now,
  busy,
  onRespond,
  onCancel,
}: {
  trip: InRideTrip;
  rider: RideRider;
  now: number;
  busy: boolean;
  onRespond: (accept: boolean) => void;
  onCancel: () => void;
}) {
  const progress = Math.round(inRideProgress(trip, now) * 100);
  const canCancel = trip.status !== "driver_arrived" && trip.status !== "riding";
  return (
    <section aria-label="Your ride" className="space-y-3 rounded-lg border-2 border-edge p-3">
      <div className="overflow-hidden rounded-lg border-2 border-edge bg-sky-100">
        <InRideScene trip={trip} rider={rider} />
      </div>
      <p className="inline-flex rounded-full border-2 border-edge px-3 py-1 font-bold">
        {STATUS_LABEL[trip.status]}
      </p>

      {trip.status === "searching" && (
        <p className="text-muted-foreground">
          Your offer of {formatNaira(trip.offerMinor)} is with nearby drivers.
        </p>
      )}

      {trip.status === "counter_offer" && trip.counterMinor !== null && (
        <div className="space-y-2">
          <p>
            A driver counter-offers <strong>{formatNaira(trip.counterMinor)}</strong> for your trip.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => onRespond(true)}
              className="flex-1 rounded-lg border-2 border-edge px-3 py-2 font-bold disabled:opacity-50"
            >
              Accept {formatNaira(trip.counterMinor)}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onRespond(false)}
              className="flex-1 rounded-lg border-2 border-edge px-3 py-2 font-semibold disabled:opacity-50"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {trip.status === "driver_arrived" && (
        <p role="alert" className="rounded-md bg-amber-100 p-2 font-semibold text-amber-950">
          Your driver is outside {trip.pickupName}. Head out to get in.
        </p>
      )}

      {(trip.status === "driver_en_route" ||
        trip.status === "driver_arrived" ||
        trip.status === "riding" ||
        trip.status === "completed") && (
        <div aria-label="Route" className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <MapPin className="size-3" aria-hidden="true" /> {trip.pickupName}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="size-3" aria-hidden="true" /> {trip.destinationName}
            </span>
          </div>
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
            <Car
              aria-hidden="true"
              className="absolute -top-3 size-5 -translate-x-1/2 transition-[left]"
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
          className="font-semibold underline disabled:opacity-50"
        >
          Cancel ride
        </button>
      )}
    </section>
  );
}
