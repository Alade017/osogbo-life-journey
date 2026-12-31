import { parseGameHudSearch } from "@/lib/game-hud-search";
import { useGameHud } from "@/hooks/use-game-hud";
import { WorldSceneProvider, WorldSceneViewport } from "@/components/3d/WorldSceneHost";
import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { q } from "@/lib/game";
import { GameDataUnavailable, LoadingState } from "@/components/game/ui";
import { gateLoadingCopy } from "@/lib/game-loading-copy";
import { cn } from "@/lib/utils";
import { useOfflineCareerSettlement } from "@/hooks/use-offline-career-settlement";
import { HomeDashboard } from "@/components/game/HomeDashboard";
import { HomePlayerStatus } from "@/components/game/HomePlayerStatus";
import { RoadAccidentNotice } from "@/components/game/RoadAccidentNotice";
import { PhoneLauncher } from "@/components/game/PhoneLauncher";
import { NotificationsPopup } from "@/components/game/NotificationsPopup";
import { TopUpSheet } from "@/components/game/TopUpSheet";
import { NotificationBanner } from "@/components/game/NotificationBanner";
import { GameCameraShortcut } from "@/components/game/GameCameraShortcut";
import { HomeDistrictPopup } from "@/components/game/housing/HomeDistrictPopup";
import { DailyFinanceRecap } from "@/components/game/DailyFinanceRecap";
import { CityEventPopup } from "@/components/game/CityEventPopup";
import { PowerOutagePopup } from "@/components/game/PowerOutagePopup";
import { Smartphone } from "lucide-react";
import { useGameViewport } from "@/hooks/use-game-viewport";
import { GameMobileNav } from "@/components/game/GameMobileNav";
import { handleGamePageLinkClick } from "@/components/game/phone-navigation";
import { HousingChooser } from "@/components/game/housing/HousingChooser";
import { HousingRepossessionNotice } from "@/components/game/housing/HousingRepossessionNotice";
import { GameTimeProvider } from "@/components/game/GameTimeProvider";
import { OutsideTransition } from "@/components/game/OutsideTransition";
import { HomeTopLead, WorldEnvironment } from "@/components/game/WorldEnvironment";
import { LoginStreakProvider } from "@/components/game/LoginStreakProvider";
import { NpcPopulationProvider } from "@/components/game/NpcPopulationProvider";
import { gameTimeFromCharacter } from "@/lib/game-time";
import { supabase } from "@/integrations/supabase/client";
import { playerStateFromRows } from "@/lib/player-state";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import {
  configureGameMusic,
  disableGameAudio,
  readGameAudioLevels,
  setGameAudioLevels,
  startGameAudioSession,
  playGameSound,
} from "@/lib/game-audio";
import "@/components/game/game-navigation.css";
import "@/components/game/game-cards.css";
import "@/components/game/dashboard-ui-refresh.css";
import "@/components/game/remaining-game-ui.css";
import "@/components/game/game-dock.css";
import "@/components/game/phone-redesign.css";
import "@/components/game/phone-messages.css";
import "@/components/game/game-bottom-bar.css";
import "@/components/game/home-hud.css";
import "@/components/game/home-hud-house.css";

export const Route = createFileRoute("/_authenticated/_game")({
  validateSearch: parseGameHudSearch,
  component: GameLayout,
});

function GameLayout() {
  useGameViewport();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const visitingFriend = useRouterState({
    select: (state) =>
      typeof (state.location.search as Record<string, unknown>)["visit"] === "string",
  });
  const homeHud = (pathname === "/home" || pathname === "/house") && !visitingFriend;
  const outsideHud =
    !visitingFriend &&
    (pathname.startsWith("/location/") ||
      pathname.startsWith("/bank/") ||
      pathname === "/neighborhood");
  const qc = useQueryClient();
  const {
    data: character,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useQuery(q.character());
  // Road accidents are real only for players out in the world: the server injures a player when a slot is open
  // and they are out. Checked every 15 seconds wherever the player is; the clinic's ambulance state refreshes with it.
  const characterId = character?.id;
  useEffect(() => {
    if (!characterId) return;
    const check = () => {
      void supabase.rpc("road_accident_check" as never).then(() => {
        void qc.invalidateQueries({ queryKey: ["clinicAccident"] });
      });
    };
    check();
    const timer = window.setInterval(check, 15_000);
    return () => window.clearInterval(timer);
  }, [characterId, qc]);
  useOfflineCareerSettlement(character?.id);
  const { data: wallet } = useQuery({ ...q.wallet(), enabled: !!character });
  const { data: notes } = useQuery({ ...q.notifications(), enabled: !!character });
  const { data: profile } = useQuery(q.profile());
  const { data: locations } = useQuery({ ...q.locations(), enabled: !!character });
  const { data: equipment } = useQuery({ ...q.equipment(), enabled: !!character });
  const [housingOpen, setHousingOpen] = useState(false);
  const { phoneOpen, inventoryOpen, phoneRequest, setPhoneOpen, onPhoneNavigation } = useGameHud();
  const [hudIdle, setHudIdle] = useState(false);
  const [hudPanelOpen, setHudPanelOpen] = useState(false);
  const [housingRequested, setHousingRequested] = useState(false);
  const [housingSource, setHousingSource] = useState<"home" | "profile">("home");
  const housingHandledThisSession = useRef(false);
  const onboardingStep = (
    character as (typeof character & { onboarding_step?: string }) | undefined
  )?.onboarding_step;
  const housingPending = onboardingStep === "housing";
  const unread = notes?.filter((n) => !n.read_at).length ?? 0;

  useEffect(() => {
    const openAtlas = (event: KeyboardEvent) => {
      if (
        !character ||
        pathname === "/map" ||
        phoneOpen ||
        inventoryOpen ||
        event.defaultPrevented ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.key.toLowerCase() !== "m"
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest('input, textarea, select, [contenteditable], [role="dialog"]')
      )
        return;
      event.preventDefault();
      void navigate({ to: "/map" });
    };
    window.addEventListener("keydown", openAtlas);
    return () => window.removeEventListener("keydown", openAtlas);
  }, [character, pathname, phoneOpen, inventoryOpen, navigate]);

  useEffect(() => {
    let timeout = window.setTimeout(() => setHudIdle(true), 4000);
    const wakeHud = () => {
      setHudIdle(false);
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => setHudIdle(true), 4000);
    };
    const wakeOnPointerMove = () => wakeHud();
    window.addEventListener("pointerdown", wakeHud, { passive: true });
    window.addEventListener("pointermove", wakeOnPointerMove, { passive: true });
    window.addEventListener("keydown", wakeHud);
    window.addEventListener("focusin", wakeHud);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("pointerdown", wakeHud);
      window.removeEventListener("pointermove", wakeOnPointerMove);
      window.removeEventListener("keydown", wakeHud);
      window.removeEventListener("focusin", wakeHud);
    };
  }, []);
  useEffect(() => {
    const handleHudPanel = (event: Event) => {
      setHudPanelOpen(Boolean((event as CustomEvent<{ open?: boolean }>).detail?.open));
    };
    window.addEventListener("osogbo-hud-panel-open", handleHudPanel);
    return () => window.removeEventListener("osogbo-hud-panel-open", handleHudPanel);
  }, []);

  useEffect(() => {
    setHudPanelOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!phoneOpen && !housingOpen) return;
    setHudPanelOpen(false);
    window.dispatchEvent(new Event("osogbo-hud-dismiss-panels"));
  }, [phoneOpen, housingOpen]);
  useEffect(() => {
    configureGameMusic(character?.id ?? null);
    return () => {
      configureGameMusic(null);
      void disableGameAudio();
    };
  }, [character?.id]);
  useEffect(() => {
    if (!profile) return;
    const musicEnabled = profile?.music_enabled ?? profile?.sound_enabled ?? false;
    const effectsEnabled = profile?.effects_enabled ?? profile?.sound_enabled ?? false;
    const saved = readGameAudioLevels();
    setGameAudioLevels({
      ...saved,
      music: musicEnabled ? saved.music || 0.4 : 0,
      effects: effectsEnabled ? saved.effects || 0.65 : 0,
    });
    if (character?.id && (musicEnabled || effectsEnabled)) {
      startGameAudioSession();
      return;
    }
    void disableGameAudio();
  }, [character?.id, profile]);
  useEffect(() => {
    if (!character?.id || !character.current_location_id) return;
    const channel = supabase.channel(`people-area:${character.current_location_id}`, {
      config: { presence: { key: character.id }, broadcast: { self: false } },
    });
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED")
        void channel.track({ characterId: character.id, name: character.name });
    });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [character?.id, character?.current_location_id, character?.name]);

  useEffect(() => {
    if (!character?.id) return;
    const touch = () => {
      if (!document.hidden && navigator.onLine) void supabase.rpc("touch_player_presence");
    };
    touch();
    const timer = window.setInterval(touch, 25000);
    window.addEventListener("focus", touch);
    window.addEventListener("online", touch);
    document.addEventListener("visibilitychange", touch);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", touch);
      window.removeEventListener("online", touch);
      document.removeEventListener("visibilitychange", touch);
    };
  }, [character?.id]);

  useEffect(() => {
    if (!profile?.id) return;
    const channel = supabase
      .channel(`player-notifications:${profile.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${profile.id}`,
        },
        () => {
          playGameSound("notification");
          void qc.invalidateQueries({ queryKey: q.notifications().queryKey });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [profile?.id, qc]);
  const currentLocation = locations?.find(
    (location) => location.id === character?.current_location_id,
  );

  useEffect(() => {
    if (!isLoading && !isError && !character) navigate({ to: "/create-character" });
  }, [isLoading, isError, character, navigate]);

  useEffect(() => {
    if (housingPending && !housingHandledThisSession.current) setHousingOpen(true);
  }, [housingPending]);

  useEffect(() => {
    const reopen = (event: Event) => {
      const source = (event as CustomEvent<{ source?: string }>).detail?.source;
      housingHandledThisSession.current = false;
      setHousingSource(source === "profile" ? "profile" : "home");
      setHousingRequested(true);
      setHousingOpen(true);
    };
    window.addEventListener("osogbo-open-housing", reopen);
    return () => window.removeEventListener("osogbo-open-housing", reopen);
  }, []);

  if (isError)
    return (
      <GameDataUnavailable error={error} onRetry={() => void refetch()} isRetrying={isRefetching} />
    );
  if (isLoading || !character) {
    const gate = gateLoadingCopy(pathname, visitingFriend);
    return (
      <div className="game-shell min-h-screen">
        <LoadingState
          title={gate.title}
          detail={gate.detail}
          queryKeys={[q.character().queryKey]}
        />
      </div>
    );
  }

  const player = playerStateFromRows({
    character,
    wallet,
    location: currentLocation,
    equipment: normalizeEquippedItems(equipment),
  });

  return (
    <GameTimeProvider
      key={character.id}
      gameTime={gameTimeFromCharacter(character)}
      character={character}
      wallet={Number(wallet?.balance ?? 0)}
      locationId={character.current_location_id}
      locationType={simulationLocationType(currentLocation?.type)}
    >
      <NpcPopulationProvider locations={locations}>
        <WorldSceneProvider>
          <LoginStreakProvider userId={character.user_id} characterId={character.id}>
            <div
              onClickCapture={handleGamePageLinkClick}
              className={cn(
                "game-shell city-game navigation-redesign card-refresh dashboard-ui-refresh min-h-screen pb-20 md:pb-0",
                pathname === "/house" && "home-scene",
                homeHud && "home-hud",
                pathname === "/neighborhood" && "neighborhood-hud",
                profile?.reduced_motion && "reduce-motion",
                phoneOpen && "phone-open",
                housingOpen && "hud-menu-open",
                hudPanelOpen && "hud-panel-open",
                hudIdle && "hud-idle",
              )}
            >
              <WorldEnvironment immersive={homeHud} />
              <OutsideTransition />
              <WorldSceneViewport />
              <div className="city-game-frame">
                <div className="city-game-content">
                  <main
                    className={cn(
                      "city-game-main",
                      pathname !== "/home" &&
                        pathname !== "/house" &&
                        pathname !== "/map" &&
                        pathname !== "/jobs" &&
                        pathname !== "/neighborhood"
                        ? "game-screen-restyle"
                        : undefined,
                    )}
                  >
                    {homeHud || (pathname === "/neighborhood" && !visitingFriend) ? (
                      <HomeDashboard
                        player={player}
                        location={currentLocation?.name ?? "Osogbo"}
                        unread={unread}
                        showNotifications={pathname !== "/neighborhood"}
                        topLead={homeHud ? <HomeTopLead /> : undefined}
                      >
                        <Outlet />
                      </HomeDashboard>
                    ) : (
                      <Outlet />
                    )}
                  </main>
                </div>
              </div>

              {(homeHud || outsideHud) && (
                <HomePlayerStatus
                  key={player.id}
                  player={player}
                  variant={homeHud ? "home" : "outside"}
                />
              )}

              {character && (
                // Informational only: the notice never blocks taps on the game beneath it.
                <div className="pointer-events-none fixed inset-x-3 bottom-24 z-40 md:bottom-4">
                  <RoadAccidentNotice characterId={character.id} />
                </div>
              )}
              <GameCameraShortcut />
              {character && <HomeDistrictPopup />}
              <DailyFinanceRecap />
              <CityEventPopup />
              <PowerOutagePopup />

              <div className={phoneOpen ? "gbb is-open" : "gbb"}>
                <GameMobileNav hidden={phoneOpen} onNavigate={() => setPhoneOpen(false)} />
                <PhoneLauncher
                  compact
                  className="gbb-phone"
                  open={phoneOpen}
                  requestedNavigation={phoneRequest}
                  onNavigationChange={onPhoneNavigation}
                  onOpenChange={setPhoneOpen}
                  dock={
                    <div className="gbb">
                      <GameMobileNav onNavigate={() => setPhoneOpen(false)} />
                    </div>
                  }
                />
              </div>
              <NotificationsPopup />
              <TopUpSheet />
              <NotificationBanner />
              <HousingChooser
                open={housingOpen}
                pending={housingPending || (housingRequested && housingSource === "profile")}
                allowSkip={housingPending}
                onClose={() => {
                  housingHandledThisSession.current = true;
                  setHousingRequested(false);
                  setHousingOpen(false);
                }}
              />
              <HousingRepossessionNotice characterId={character.id} />
            </div>
          </LoginStreakProvider>
        </WorldSceneProvider>
      </NpcPopulationProvider>
    </GameTimeProvider>
  );
}

function simulationLocationType(
  value: string | undefined,
): "any" | "home" | "workplace" | "school" {
  if (value === "residential" || value === "home") return "home";
  if (value === "workplace" || value === "government" || value === "market" || value === "shop")
    return "workplace";
  if (value === "school" || value === "university") return "school";
  return "any";
}
