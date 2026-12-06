import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useOptionalGameTime } from "@/components/game/GameTimeProvider";
import {
  CentralMosqueCamera,
  CentralMosqueCourt,
  CentralMosqueMezzanine,
} from "@/components/3d/CentralMosqueScene";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import {
  CENTRAL_MOSQUE_SLUG,
  centralMosque,
  mosqueAreaNavigation,
  mosqueStops,
  type MosqueArea,
  type MosquePoint,
} from "@/game/central-mosque";
import type { WalkPoint } from "@/game/grid-walk-path";
import { WorshipInterior3D } from "@/components/3d/WorshipInterior3D";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { gameTimeFromCharacter } from "@/lib/game-time";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { getWorshipLayout } from "@/game/worship-layouts";
import { worshipNavigation } from "@/game/worship-navigation";
import { useVenueMovement } from "@/hooks/use-house-movement";
import {
  isPrayerDue,
  prayerWindowLabel,
  prayersFor,
  type WorshipPrayer,
} from "@/game/worship-schedule";
import { supabase } from "@/integrations/supabase/client";
import { formatNaira, q } from "@/lib/game";

/** How long a prayer takes in the game. The bonus is paid once per prayer per game day. */
export const PRAYER_SECONDS = 30;

type Phase = "idle" | "praying" | "sending";

/**
 * A prayer hall. Each prayer is held in its own window of game time; when one is due the visitor
 * kneels for a while, then the server pays the prayer bonus.
 */
export function WorshipVenue({ slug, locationName }: { slug: string; locationName: string }) {
  const layout = getWorshipLayout(slug);
  const isCentralMosque = slug === CENTRAL_MOSQUE_SLUG;
  const [area, setArea] = useState<MosqueArea>(isCentralMosque ? "court" : "hall");
  const [changingArea, setChangingArea] = useState(false);
  const areaChange = useRef(false);
  const navigation = useMemo(() => (layout ? worshipNavigation(layout) : null), [layout]);
  const movement = useVenueMovement(
    slug,
    isCentralMosque
      ? [centralMosque.courtSpawn[0], 0.06, centralMosque.courtSpawn[1]]
      : [layout?.spawn[0] ?? 0, 0.06, layout?.spawn[1] ?? 0],
  );
  const prayers = prayersFor(slug);
  const client = useQueryClient();
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const playerEquipment = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const liveClock = useOptionalGameTime();
  const [phase, setPhase] = useState<Phase>("idle");
  const [activePrayer, setActivePrayer] = useState<WorshipPrayer | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(PRAYER_SECONDS);
  const [message, setMessage] = useState<string | null>(null);
  const [prayerStarting, setPrayerStarting] = useState(false);
  const request = useRef(0);
  useEffect(
    () => () => {
      ++request.current;
    },
    [],
  );

  // The live game clock when it is on screen; otherwise the clock saved on the character.
  const now =
    liveClock?.simulation.gameTime ?? (character ? gameTimeFromCharacter(character) : null);
  const minuteOfDay = now ? now.hour * 60 + now.minute : null;
  const weekday = now?.weekday ?? null;

  useEffect(() => {
    if (phase !== "praying") return undefined;
    const started = Date.now();
    setSecondsLeft(PRAYER_SECONDS);
    const timer = window.setInterval(() => {
      const left = Math.max(0, PRAYER_SECONDS - Math.floor((Date.now() - started) / 1000));
      setSecondsLeft(left);
      if (left === 0) {
        window.clearInterval(timer);
        setPhase("sending");
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "sending" || !activePrayer) return undefined;
    let cancelled = false;
    supabase
      .rpc("complete_worship_prayer", {
        p_place_slug: slug,
        p_prayer: activePrayer.id,
        p_request_id: crypto.randomUUID(),
      })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setMessage(error.message);
          toast.error(error.message);
        } else {
          const bonus = (data as { bonus: number }).bonus;
          const text = `${activePrayer.label} prayer complete. ${formatNaira(bonus)} prayer bonus received.`;
          setMessage(text);
          toast.success(text);
          void client.invalidateQueries({ queryKey: q.wallet().queryKey });
          void client.invalidateQueries({ queryKey: q.transactions().queryKey });
        }
        setActivePrayer(null);
        setPhase("idle");
      });
    return () => {
      cancelled = true;
    };
  }, [phase, activePrayer, slug, client]);

  if (!layout)
    return <p className="text-sm text-muted-foreground">This place has no prayer hall.</p>;

  const praying = phase !== "idle";
  const playerAppearance = (character?.appearance as Appearance | undefined) ?? {};

  function pointAt(destination: MosqueArea, [x, z]: WalkPoint): MosquePoint {
    return [x, destination === "mezzanine" ? centralMosque.upperFloor + 0.06 : 0.06, z];
  }

  function routeTo(point: WalkPoint) {
    const directions = area === "hall" ? navigation : mosqueAreaNavigation(area);
    if (!directions) return null;
    const [x, , z] = movement.positionRef.current;
    const target = directions.nearest(point);
    return target ? directions.route([x, z], target)?.map((p) => pointAt(area, p)) : null;
  }

  const walkTo = (point: WalkPoint) => {
    if (areaChange.current || phase !== "idle" || prayerStarting) return;
    const ticket = ++request.current;
    movement.cancel();
    const path = routeTo(point);
    if (!path) {
      setMessage("That area is blocked. Choose an open aisle or floor space.");
      return;
    }
    setMessage("Walking…");
    void movement.walk(path).then((arrived) => {
      if (arrived && ticket === request.current) setMessage(null);
    });
  };

  async function changeArea(destination: MosqueArea) {
    if (areaChange.current || phase !== "idle" || prayerStarting) return;
    const betweenGroundAndCourt = area === "court" || destination === "court";
    const doorway = betweenGroundAndCourt ? centralMosque.entrance : centralMosque.stair;
    const from =
      area === "court"
        ? centralMosque.entrance.court
        : area === "mezzanine"
          ? centralMosque.stair.mezzanine
          : doorway.hall;
    const to =
      destination === "court"
        ? centralMosque.entrance.court
        : destination === "mezzanine"
          ? centralMosque.stair.mezzanine
          : doorway.hall;
    const path = routeTo(from);
    if (!path) {
      setMessage("The entrance is out of reach.");
      return;
    }
    areaChange.current = true;
    setChangingArea(true);
    const ticket = ++request.current;
    setMessage(null);
    try {
      if (!(await movement.walk(path)) || ticket !== request.current) return;
      if (await movement.walk([pointAt(destination, to)])) {
        if (ticket === request.current) setArea(destination);
      } else if (ticket === request.current) {
        movement.place(pointAt(area, from));
      }
    } finally {
      if (ticket === request.current) {
        areaChange.current = false;
        setChangingArea(false);
      }
    }
  }

  const startPrayer = async (prayer: WorshipPrayer) => {
    if (
      !navigation?.prayerTarget ||
      areaChange.current ||
      area !== "hall" ||
      prayerStarting ||
      phase !== "idle"
    )
      return;
    setPrayerStarting(true);
    setMessage("Moving to the prayer area…");
    const ticket = ++request.current;
    movement.cancel();
    const from = movement.positionRef.current;
    const path = navigation.route([from[0], from[2]], navigation.prayerTarget);
    if (!path) {
      setMessage("The prayer area is currently inaccessible. Choose another spot.");
      setPrayerStarting(false);
      return;
    }
    const arrived = await movement.walk(
      path.map(([x, z]) => [x, 0.06, z] as [number, number, number]),
    );
    if (ticket !== request.current) return;
    if (arrived) {
      setMessage(null);
      setActivePrayer(prayer);
      setPhase("praying");
    } else {
      setMessage("Movement stopped. Try starting the prayer again.");
    }
    setPrayerStarting(false);
  };

  const areaLabel =
    area === "court"
      ? "Fountain court"
      : area === "mezzanine"
        ? "Mezzanine and library"
        : "Prayer hall";
  return (
    <section aria-label={`${locationName} ${areaLabel}`} className="relative">
      <div
        data-venue-viewport
        className="relative h-[calc(100dvh-7rem)] min-h-[24rem] overflow-hidden bg-muted"
      >
        <Canvas
          frameloop="demand"
          dpr={[1, 1.25]}
          gl={{ antialias: false, powerPreference: "low-power" }}
          camera={{ position: [0, 17, layout.hall.depth / 2 + 9], fov: 42 }}
          onCreated={({ camera }) => camera.lookAt(0, 0, -1)}
          aria-label={`${locationName} ${areaLabel}`}
        >
          {isCentralMosque && <CentralMosqueCamera area={area} />}
          {area === "hall" ? (
            <WorshipInterior3D
              layout={layout}
              praying={praying}
              playerAppearance={playerAppearance}
              playerGender={character?.gender ?? "nonbinary"}
              playerEquipment={playerEquipment}
              playerPosition={movement.position}
              playerFacing={movement.facing}
              playerWalking={movement.walking}
              onWalk={walkTo}
            />
          ) : (
            <>
              <hemisphereLight args={["#f7f4eb", "#69787e", 1.65]} />
              <directionalLight position={[10, 15, 7]} intensity={1.75} color="#fff5e4" />
              {area === "court" ? (
                <CentralMosqueCourt onWalk={walkTo} />
              ) : (
                <CentralMosqueMezzanine onWalk={walkTo} />
              )}
              {character && (
                <WorldCharacter
                  position={movement.position}
                  facing={movement.facing}
                  animation={movement.walking ? "walk" : "idle"}
                  name={character.name}
                  gender={character.gender}
                  appearance={playerAppearance}
                  equipment={playerEquipment}
                />
              )}
            </>
          )}
        </Canvas>
        <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-background/90 px-3 py-1 text-xs font-semibold">
          {locationName}
          {isCentralMosque && <span className="block">{areaLabel}</span>}
        </div>
        <div className="absolute bottom-3 right-3 flex max-w-[60%] flex-col items-end gap-2">
          {movement.walking && (
            <p className="pointer-events-none rounded-md bg-background/90 px-3 py-1 text-sm">
              Walking…
            </p>
          )}
          {message && (
            <p
              role="status"
              className="pointer-events-none rounded-md bg-background/90 px-3 py-1 text-sm"
            >
              {message}
            </p>
          )}
          <Button
            variant="outline"
            disabled={praying}
            onClick={() => {
              if (prayerStarting) {
                ++request.current;
                movement.cancel();
                setPrayerStarting(false);
                setMessage("Prayer preparation cancelled.");
                return;
              }
              walkTo(layout.spawn);
            }}
          >
            {prayerStarting ? "Cancel preparation" : "Return to entrance"}
          </Button>
          {isCentralMosque && (
            <nav
              aria-label="Mosque destinations"
              className="flex flex-wrap justify-end gap-1 rounded-md bg-background/90 p-2"
            >
              {area !== "hall" && (
                <Button
                  size="sm"
                  type="button"
                  disabled={changingArea}
                  onClick={() => void changeArea("hall")}
                >
                  {area === "court" ? "Enter prayer hall" : "Down to prayer hall"}
                </Button>
              )}
              {area === "hall" && (
                <>
                  <Button
                    size="sm"
                    type="button"
                    disabled={changingArea || praying || prayerStarting}
                    onClick={() => void changeArea("court")}
                  >
                    Return to courtyard
                  </Button>
                  <Button
                    size="sm"
                    type="button"
                    disabled={changingArea || praying || prayerStarting}
                    onClick={() => void changeArea("mezzanine")}
                  >
                    Up to mezzanine
                  </Button>
                </>
              )}
              {mosqueStops[area].map(({ id, label, point }) => (
                <Button
                  key={id}
                  size="sm"
                  type="button"
                  variant="ghost"
                  disabled={changingArea || praying || prayerStarting}
                  onClick={() => walkTo(point)}
                >
                  {label}
                </Button>
              ))}
            </nav>
          )}
          {area === "hall" && (
            <ul className="flex flex-col items-end gap-2" aria-label="Prayers">
              {prayers.map((prayer) => {
                const due =
                  minuteOfDay !== null &&
                  weekday !== null &&
                  isPrayerDue(prayer, weekday, minuteOfDay);
                const active = activePrayer?.id === prayer.id && praying;
                const label = active
                  ? phase === "praying"
                    ? `Praying… ${secondsLeft}s`
                    : "Sending…"
                  : due
                    ? "Pray"
                    : "Not due";
                return (
                  <li
                    key={prayer.id}
                    className="flex items-center gap-2 rounded-md bg-background/90 px-2 py-1"
                  >
                    <span className="text-xs font-semibold">
                      {prayer.label} · {prayerWindowLabel(prayer)}
                    </span>
                    <Button
                      variant="plain"
                      disabled={
                        !due || praying || prayerStarting || movement.walking || changingArea
                      }
                      onClick={() => startPrayer(prayer)}
                    >
                      {label}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
