import { gameWorldHref, type PhoneHudTarget } from "@/lib/game-hud-search";
import { OPEN_PHONE_NOTIFICATIONS_EVENT } from "@/components/game/phone-notifications-request";
import { useMissionClaim } from "@/hooks/use-mission-claim";
import { useMissions } from "@/hooks/use-missions";
import {
  Dialog,
  DialogClose,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Bell,
  KeyRound,
  Megaphone,
  Settings2,
  Wrench,
  Bike,
  Camera,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronLeft,
  GraduationCap,
  HandCoins,
  Handshake,
  Activity,
  HeartPulse,
  House,
  HousePlus,
  MapPinned,
  MessageCircleCheck,
  MessageCircle,
  Gamepad2,
  Newspaper,
  PartyPopper,
  PanelsTopLeft,
  Target,
  Trophy,
  UtensilsCrossed,
  Landmark,
  Store,
  Smartphone,
  Search,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PhoneAppLoader } from "@/components/game/phone/PhoneAppLoader";
import { isSlowNetwork } from "@/lib/network-hint";
import { q, rpc, useGameAction } from "@/lib/game";
import { parseAppTileStyle } from "@/lib/app-tile-style";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { enterHomeFromAnywhere } from "@/lib/home-entry";
import { playGameSound } from "@/lib/game-audio";
import { useLiveClock } from "@/hooks/use-live-clock";
import { OSOGBO_TIME_ZONE } from "@/lib/osogbo-weather";
import {
  Component,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  lazy,
  Suspense,
  type ReactNode,
  useLayoutEffect,
} from "react";
import { type CommunityPhoneApp } from "@/components/game/CommunityPhoneApps";
import { PhoneComingSoonApp } from "@/components/game/phone/PhoneComingSoonApp";
import { OsunGistApp } from "@/components/game/phone/OsunGistApp";
import { PhoneMapApp } from "@/components/game/phone/PhoneMapApp";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  fullPageWorldApp,
  isFullPageWorldPath,
  handlePhoneLinkClick,
  reducePhoneNavigation,
} from "@/components/game/phone-navigation";
import "./phone.css";

// Start downloading the most-used phone app chunks early, so opening them is faster.
// Skipped when the visitor asked for less data or is on a slow connection.
function prefetchPhoneApps() {
  if (isSlowNetwork()) return;
  void Promise.allSettled([
    import("@/components/game/PlayerSocial"),
    import("@/components/game/phone/PhoneMarketApp"),
    import("@/components/game/phone/PhonePartyApp"),
    import("@/components/game/phone/PhoneBankApp"),
  ]);
}

// Lazy-loaded app views for performance on mobile and low-end Android
const PlayerSocial = lazy(() =>
  import("@/components/game/PlayerSocial").then((m) => ({ default: m.PlayerSocial })),
);
const PhoneMarketApp = lazy(() => import("@/components/game/phone/PhoneMarketApp"));
const PhonePartyApp = lazy(() => import("@/components/game/phone/PhonePartyApp"));
const PhoneBankApp = lazy(() => import("@/components/game/phone/PhoneBankApp"));
const SettingsPage = lazy(() =>
  import("@/routes/_authenticated/_game/settings").then((module) => ({
    default: module.SettingsPage,
  })),
);
const PropertyPage = lazy(() =>
  import("@/routes/_authenticated/_game/property").then((m) => ({ default: m.PropertyPage })),
);
const RealEstatePage = lazy(() =>
  import("@/routes/_authenticated/_game/real-estate").then((m) => ({
    default: m.RealEstatePage,
  })),
);
const GamesApp = lazy(() =>
  import("@/components/game/mini-games/GamesApp").then((m) => ({ default: m.GamesApp })),
);
const PhoneJobList = lazy(() =>
  import("@/routes/_authenticated/_game/jobs").then((m) => ({ default: m.PhoneJobList })),
);
const CareerLifeApp = lazy(() =>
  import("@/components/game/CareerLifeApp").then((m) => ({ default: m.CareerLifeApp })),
);
const EducationPage = lazy(() =>
  import("@/routes/_authenticated/_game/education").then((m) => ({ default: m.EducationPage })),
);
const SupportApp = lazy(() =>
  import("@/components/game/phone/SupportApp").then((m) => ({ default: m.SupportApp })),
);
const BusinessInvestmentApp = lazy(() =>
  import("@/components/game/BusinessInvestmentApp").then((m) => ({
    default: m.BusinessInvestmentApp,
  })),
);
const BillboardAdApp = lazy(() =>
  import("@/components/game/BillboardAdApp").then((m) => ({ default: m.BillboardAdApp })),
);
const CommunityPhoneApps = lazy(() =>
  import("@/components/game/CommunityPhoneApps").then((m) => ({
    default: m.CommunityPhoneApps,
  })),
);
const PhoneCommunityServices = lazy(() => import("@/components/game/phone/PhoneCommunityServices"));
const CityServicesApp = lazy(() => import("@/components/game/phone/CityServicesApp"));
const CameraApp = lazy(() => import("@/components/game/phone/CameraApp"));
const NestaApp = lazy(() =>
  import("@/components/game/phone/NestaApp").then((m) => ({ default: m.NestaApp })),
);
const GigWorkApp = lazy(() =>
  import("@/components/game/phone/GigWorkApp").then((m) => ({ default: m.GigWorkApp })),
);
const VitalStatApp = lazy(() =>
  import("@/components/game/phone/VitalStatApp").then((m) => ({ default: m.VitalStatApp })),
);
const PropertyExchangeApp = lazy(() => import("@/components/game/phone/PropertyExchangeApp"));

type PhoneAppDefinition = {
  label: string;
  icon: LucideIcon;
  tone: string;
  /** important: bright, layered tile. utility: flat, desaturated tile. */
  emphasis?: "important" | "utility";
};

const PHONE_APPS: readonly PhoneAppDefinition[] = [
  { label: "Bank", icon: Landmark, tone: "phone-app-blue", emphasis: "important" },
  { label: "Billboards", icon: PanelsTopLeft, tone: "phone-app-gold" },
  { label: "Businesses", icon: Building2, tone: "phone-app-green" },
  { label: "Calendar", icon: CalendarDays, tone: "phone-app-blue", emphasis: "utility" },
  { label: "Camera", icon: Camera, tone: "phone-app-blue", emphasis: "important" },
  { label: "Career Life", icon: BriefcaseBusiness, tone: "phone-app-gold", emphasis: "important" },
  { label: "City Services", icon: HeartPulse, tone: "phone-app-green", emphasis: "important" },
  { label: "Contribution", icon: HandCoins, tone: "phone-app-gold" },
  { label: "Education", icon: GraduationCap, tone: "phone-app-blue" },
  { label: "Food Delivery", icon: UtensilsCrossed, tone: "phone-app-coral" },
  { label: "Games", icon: Gamepad2, tone: "phone-app-coral" },
  { label: "Gig Work", icon: Wrench, tone: "phone-app-gold" },
  { label: "Invest", icon: ChartNoAxesCombined, tone: "phone-app-gold" },
  { label: "Leaderboard", icon: Trophy, tone: "phone-app-gold" },
  { label: "Map", icon: MapPinned, tone: "phone-app-blue", emphasis: "important" },
  { label: "Market", icon: Store, tone: "phone-app-coral", emphasis: "important" },
  { label: "Messages", icon: MessageCircleCheck, tone: "phone-app-green", emphasis: "important" },
  { label: "Missions", icon: Target, tone: "phone-app-gold", emphasis: "important" },
  { label: "Nesta", icon: House, tone: "phone-app-blue", emphasis: "important" },
  { label: "Okada Rides", icon: Bike, tone: "phone-app-green" },
  { label: "Osun Gist", icon: Megaphone, tone: "phone-app-blue" },
  { label: "Party", icon: PartyPopper, tone: "phone-app-coral" },
  { label: "Property", icon: HousePlus, tone: "phone-app-green" },
  { label: "Property Exchange", icon: Handshake, tone: "phone-app-gold", emphasis: "important" },
  { label: "Real Estate", icon: KeyRound, tone: "phone-app-green" },
  { label: "Settings", icon: Settings2, tone: "phone-app-muted" },
  { label: "Support", icon: MessageCircle, tone: "phone-app-blue", emphasis: "utility" },
  { label: "Town News", icon: Newspaper, tone: "phone-app-blue" },
  { label: "VitalStat", icon: Activity, tone: "phone-app-green" },
] as const;

// Fallback rows per page before the launcher has been measured.
const STANDARD_LAUNCHER_ROWS = 4;
const COMPACT_LAUNCHER_ROWS = 3;
const COMPACT_LAUNCHER_QUERY =
  "(max-width: 360px), (orientation: landscape) and (max-height: 500px)";

function subscribeCompactLauncher(onChange: () => void) {
  const media = window.matchMedia(COMPACT_LAUNCHER_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function isCompactLauncher() {
  return window.matchMedia(COMPACT_LAUNCHER_QUERY).matches;
}

const COMMUNITY_APPS = new Set<CommunityPhoneApp>(["Leaderboard", "Town News"]);

/** Apps restyled to the Settings design (cards, sections, rows). Others keep their current look. */
const SETTINGS_STYLE_APPS = new Set(["Support", "Town News", "Market", "Education", "Bank"]);

class PhoneAppBoundary extends Component<
  { appName: string; onHome: () => void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    // Keep the real failure visible to developers instead of only the friendly recovery card.
    console.error(`Phone app "${this.props.appName}" failed to render`, error, info.componentStack);
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="phone-app-recovery" role="alert">
        <strong>{this.props.appName} could not open here.</strong>
        <p>Return to the launcher and try opening the app again.</p>
        <div>
          <button type="button" onClick={this.props.onHome}>
            Back to apps
          </button>
        </div>
      </div>
    );
  }
}

export function PhoneLauncher({
  className,
  compact = false,
  trigger,
  shortcutEditor,
  open,
  onOpenChange,
  requestedNavigation,
  onNavigationChange,
}: {
  className?: string;
  compact?: boolean;
  trigger?: ReactNode;
  shortcutEditor?: ReactNode;
  /** Kept for callers; the navigation is no longer shown inside the phone. */
  dock?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  requestedNavigation?: PhoneHudTarget;
  onNavigationChange?: (target: PhoneHudTarget) => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(prefetchPhoneApps, 300);
    return () => window.clearTimeout(timer);
  }, []);

  const [navigation, dispatchNavigation] = useReducer(reducePhoneNavigation, {
    app: null,
    history: [],
  });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const href = useLocation({ select: (location) => location.href });
  const worldHref = gameWorldHref(href);
  const previousHref = useRef(worldHref);
  const [internalOpen, setInternalOpen] = useState(false);
  const [launcherPage, setLauncherPage] = useState(0);
  const launcherScrollRef = useRef<HTMLDivElement>(null);
  const [appSearch, setAppSearch] = useState("");
  const compactLauncher = useSyncExternalStore(
    subscribeCompactLauncher,
    isCompactLauncher,
    () => false,
  );
  // Rows are measured from the real screen height, so apps fill each page exactly and the
  // grid never scrolls vertically. The front page keeps the search row, so it holds fewer rows
  // than the other pages, which have that row's space for apps.
  const [measuredLayout, setMeasuredLayout] = useState<{
    cols: number;
    frontRows: number;
    fullRows: number;
  } | null>(null);
  const onFrontPage = launcherPage === 0;
  const searchRowRef = useRef<HTMLDivElement>(null);
  const searchRowHeight = useRef(0);
  // The notifications screen replaces the home screen; it never opens inside an app.
  const [notificationsView, setNotificationsView] = useState(false);
  useLayoutEffect(() => {
    const area = launcherScrollRef.current;
    if (!area || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const grid = area.querySelector<HTMLElement>(".phone-app-grid");
      if (!grid || !area.clientHeight) return;
      const searchRow = searchRowRef.current;
      if (searchRow && searchRow.offsetHeight) {
        const rowStyle = getComputedStyle(searchRow);
        searchRowHeight.current =
          searchRow.offsetHeight +
          (parseFloat(rowStyle.marginTop) || 0) +
          (parseFloat(rowStyle.marginBottom) || 0);
      }
      const style = getComputedStyle(grid);
      const cols = style.gridTemplateColumns.split(" ").filter(Boolean).length;
      const gap = parseFloat(style.rowGap) || 0;
      const padding = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
      const probe = document.createElement("div");
      probe.style.cssText =
        "position:absolute;visibility:hidden;height:calc(var(--launcher-tile-size) + 1.2rem);";
      grid.appendChild(probe);
      const rowHeight = probe.offsetHeight;
      probe.remove();
      if (!cols || !rowHeight) return;
      const rowsIn = (height: number) =>
        Math.max(1, Math.floor((height - padding + gap) / (rowHeight + gap)));
      const frontHeight = onFrontPage
        ? area.clientHeight
        : area.clientHeight - searchRowHeight.current;
      const fullHeight = onFrontPage
        ? area.clientHeight + searchRowHeight.current
        : area.clientHeight;
      const next = { cols, frontRows: rowsIn(frontHeight), fullRows: rowsIn(fullHeight) };
      setMeasuredLayout((previous) =>
        previous &&
        previous.cols === next.cols &&
        previous.frontRows === next.frontRows &&
        previous.fullRows === next.fullRows
          ? previous
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, [compactLauncher, onFrontPage]);
  const cols = measuredLayout?.cols ?? (compactLauncher ? 3 : 4);
  const frontRows =
    measuredLayout?.frontRows ?? (compactLauncher ? COMPACT_LAUNCHER_ROWS : STANDARD_LAUNCHER_ROWS);
  const fullRows = measuredLayout?.fullRows ?? frontRows;
  const rowsForPage = (pageIndex: number) => (pageIndex === 0 ? frontRows : fullRows);

  useEffect(() => {
    if (launcherScrollRef.current) launcherScrollRef.current.scrollLeft = 0;
    setLauncherPage(0);
  }, [compactLauncher]);
  const appSearchRef = useRef<HTMLInputElement>(null);
  const [messagePlayerId, setMessagePlayerId] = useState<string | undefined>();
  const dialogOpen = open ?? internalOpen;
  const requestedApp = requestedNavigation?.app;
  const requestedSearch = requestedNavigation?.search;
  useEffect(() => {
    if (dialogOpen && requestedApp !== undefined)
      dispatchNavigation({
        type: "restore",
        app: requestedApp,
        ...(requestedSearch ? { search: requestedSearch } : {}),
      });
  }, [dialogOpen, requestedApp, requestedSearch]);

  // Any bell in the game opens the phone on its home screen with the notifications showing.
  // An app that is open is closed first, so notifications never appear inside an app.
  useEffect(() => {
    const showNotifications = () => {
      setNotificationsView(true);
      if (navigation.app !== null) {
        dispatchNavigation({ type: "home" });
        onNavigationChange?.({ app: null });
      }
    };
    window.addEventListener(OPEN_PHONE_NOTIFICATIONS_EVENT, showNotifications);
    return () => window.removeEventListener(OPEN_PHONE_NOTIFICATIONS_EVENT, showNotifications);
  }, [navigation.app, onNavigationChange]);

  // Closing the phone returns it to the app grid the next time it opens.
  const wasDialogOpen = useRef(dialogOpen);
  useEffect(() => {
    if (wasDialogOpen.current && !dialogOpen) setNotificationsView(false);
    wasDialogOpen.current = dialogOpen;
  }, [dialogOpen]);
  const launcherApps: readonly PhoneAppDefinition[] = shortcutEditor
    ? [{ label: "Shortcuts", icon: SlidersHorizontal, tone: "phone-app-muted" }, ...PHONE_APPS]
    : PHONE_APPS;
  const searchWords = appSearch.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matchingApps = searchWords.length
    ? launcherApps.filter(({ label }) =>
        searchWords.every((word) => label.toLocaleLowerCase().includes(word)),
      )
    : launcherApps;
  const launcherPages: PhoneAppDefinition[][] = [];
  if (matchingApps.length) {
    const firstPageSize = cols * frontRows;
    const pageSize = cols * fullRows;
    launcherPages.push(matchingApps.slice(0, firstPageSize));
    for (let index = firstPageSize; index < matchingApps.length; index += pageSize) {
      launcherPages.push(matchingApps.slice(index, index + pageSize));
    }
  }

  function updateAppSearch(value: string) {
    const scrollArea = launcherScrollRef.current;
    if (scrollArea) {
      scrollArea.scrollLeft = 0;
      scrollArea.scrollTop = 0;
    }
    setLauncherPage(0);
    setAppSearch(value);
  }

  const scrollToLauncherPage = (page: number) => {
    const scrollArea = launcherScrollRef.current;
    if (!scrollArea) return;
    const nextPage = Math.max(0, Math.min(page, launcherPages.length - 1));
    scrollArea.scrollTo({
      left: nextPage * scrollArea.clientWidth,
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  };

  const setPhoneOpen = useCallback(
    (next: boolean) => {
      if (open === undefined) setInternalOpen(next);
      onOpenChange?.(next);
      if (!next) {
        dispatchNavigation({ type: "close" });
        setMessagePlayerId(undefined);
      }
    },
    [onOpenChange, open],
  );
  useEffect(() => {
    if (!dialogOpen) {
      dispatchNavigation({ type: "close" });
      setMessagePlayerId(undefined);
      setAppSearch("");
      setLauncherPage(0);
    }
  }, [dialogOpen]);

  const {
    data: missions,
    userId,
    characterId,
    isLoading: missionsLoading,
    isError: missionsError,
    refetch: refetchMissions,
  } = useMissions();
  const claimMission = useMissionClaim(userId, characterId);
  const { data: notifications } = useQuery(q.notifications());
  const { data: profile } = useQuery(q.profile());
  const tileStyle = parseAppTileStyle(profile?.app_tile_style);
  const markRead = useGameAction(rpc.markRead);
  const unreadCount = notifications?.filter((n) => !n.read_at).length ?? 0;

  const missionCount = (missions ?? []).filter(
    (mission) => mission.status === "in_progress" || mission.status === "completed",
  ).length;
  const claimableMissionCount = (missions ?? []).filter(
    (mission) => mission.status === "completed",
  ).length;

  const openWorld = useCallback(
    (href: string) => {
      setPhoneOpen(false);
      void navigate({ href });
    },
    [navigate, setPhoneOpen],
  );

  useEffect(() => {
    if (worldHref === previousHref.current) return;
    previousHref.current = worldHref;
    if (isFullPageWorldPath(worldHref.split(/[?#]/)[0]!)) setPhoneOpen(false);
  }, [worldHref, setPhoneOpen]);

  const openApp = useCallback(
    (appName: string, search?: string) => {
      playGameSound("ui");
      const worldPath = appName === "Map" ? undefined : fullPageWorldApp(appName);
      if (worldPath === "/house") {
        // The phone's House app enters the house on the server before opening it.
        void enterHomeFromAnywhere(queryClient).then((entered) => {
          if (entered) openWorld("/house");
        });
        return;
      }
      if (worldPath) {
        openWorld(worldPath + (search ?? ""));
        return;
      }
      dispatchNavigation({
        type: "open",
        app: appName,
        ...(search ? { search } : {}),
      });
      onNavigationChange?.({ app: appName, ...(search ? { search } : {}) });
    },
    [openWorld, queryClient, onNavigationChange],
  );

  useEffect(() => {
    const openRequestedApp = (event: Event) => {
      const detail = (event as CustomEvent<{ app?: string; search?: string }>).detail;
      if (!detail?.app) return;
      if (!fullPageWorldApp(detail.app)) setPhoneOpen(true);
      openApp(detail.app, detail.search);
    };
    window.addEventListener("osogbo-open-phone-app", openRequestedApp);
    return () => window.removeEventListener("osogbo-open-phone-app", openRequestedApp);
  }, [openApp, setPhoneOpen]);

  useEffect(() => {
    const openMessages = (event: Event) => {
      const playerId = (event as CustomEvent<{ playerId?: string }>).detail?.playerId;
      setMessagePlayerId(playerId);
      openApp("Messages");
      setPhoneOpen(true);
    };
    window.addEventListener("osogbo-open-messages", openMessages);
    return () => window.removeEventListener("osogbo-open-messages", openMessages);
  }, [openApp, setPhoneOpen]);

  const now = useLiveClock();
  const phoneTime = now
    ? new Intl.DateTimeFormat("en-NG", {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: OSOGBO_TIME_ZONE,
      }).format(now)
    : "--:--";
  const homeDate = now
    ? new Intl.DateTimeFormat("en-NG", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: OSOGBO_TIME_ZONE,
      }).format(now)
    : "";

  const goBack = () => {
    playGameSound("ui");
    const next = reducePhoneNavigation(navigation, { type: "back" });
    dispatchNavigation({ type: "back" });
    onNavigationChange?.({ app: next.app, ...(next.search ? { search: next.search } : {}) });
  };

  const returnHome = () => {
    playGameSound("ui");
    dispatchNavigation({ type: "home" });
    onNavigationChange?.({ app: null });
  };

  // Swipe-up gesture detection on home indicator
  const touchStartY = useRef<number | null>(null);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0]?.clientY ?? null;
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current !== null && e.touches[0]) {
      const deltaY = touchStartY.current - e.touches[0].clientY;
      if (deltaY > 25) {
        returnHome();
        touchStartY.current = null;
      }
    }
  };
  const handleTouchEnd = () => {
    touchStartY.current = null;
  };

  // Render each supported app within the phone dialog.
  const renderAppContent = (appName: string) => {
    // URL-driven Map HUD shows the existing directory; its full-city-map link still travels.
    if (appName === "Map") return <PhoneMapApp />;
    if (fullPageWorldApp(appName)) return null;

    if (appName === "Shortcuts") {
      return (
        <div className="p-3">
          {shortcutEditor ?? (
            <p className="text-xs text-muted-foreground">Configure quick-access shortcuts.</p>
          )}
        </div>
      );
    }

    if (appName === "Messages") {
      return (
        <PlayerSocial
          initialTab={messagePlayerId ? "players" : "messages"}
          initialPlayerId={messagePlayerId}
          phoneMode
        />
      );
    }

    if (appName === "People") return <PlayerSocial initialTab="players" phoneMode />;

    if (appName === "Market" || appName === "Market Stalls") {
      return <PhoneMarketApp />;
    }

    if (appName === "Property") return <PropertyPage />;
    if (appName === "Real Estate" || appName === "Find homes" || appName === "Housing")
      return <RealEstatePage />;

    if (appName === "Party Life" || appName === "Party") {
      return <PhonePartyApp />;
    }

    if (appName === "Education" || appName === "Courses") return <EducationPage phoneMode />;
    if (appName === "City Services") return <CityServicesApp />;
    if (appName === "Camera") return <CameraApp />;
    if (appName === "VitalStat") return <VitalStatApp />;
    if (appName === "Gig Work") return <GigWorkApp />;
    if (appName === "Nesta") return <NestaApp onOpenApp={(app) => openApp(app)} />;
    if (appName === "Property Exchange") return <PropertyExchangeApp />;

    if (appName === "Bank") {
      return <PhoneBankApp />;
    }

    if (appName === "Career Life" || appName === "Jobs")
      return <CareerLifeApp phone opportunities={<PhoneJobList />} />;

    if (appName === "Invest" || appName === "Company" || appName === "Businesses") {
      const mode = appName === "Invest" ? "invest" : "company";
      const HeroIcon = mode === "invest" ? ChartNoAxesCombined : Building2;
      return (
        <div className="phone-finance-shell">
          <section className="phone-finance-hero">
            <span className="phone-finance-hero-icon">
              <HeroIcon aria-hidden="true" />
            </span>
            <div>
              <h2>{mode === "invest" ? "Invest" : "Businesses"}</h2>
              <p>
                {mode === "invest"
                  ? "Put your simulated savings to work."
                  : "Own a company and manage what it sells."}
              </p>
            </div>
          </section>
          <BusinessInvestmentApp mode={mode} />
        </div>
      );
    }

    if (appName === "Billboards") {
      return <BillboardAdApp />;
    }

    if (COMMUNITY_APPS.has(appName as CommunityPhoneApp)) {
      return <CommunityPhoneApps app={appName as CommunityPhoneApp} />;
    }

    if (
      appName === "Calendar" ||
      appName === "Food Delivery" ||
      appName === "Okada Rides" ||
      appName === "Contribution"
    ) {
      return <PhoneCommunityServices app={appName} />;
    }

    if (appName === "Missions") {
      return (
        <div className="phone-sub-app missions-app">
          <div className="phone-card missions-panel">
            <h4 className="missions-heading">Active Missions in Osogbo</h4>
            <p className="missions-intro">
              Complete goals around town and collect in-game cash and XP.
            </p>
            {missionsLoading ? (
              <p className="missions-state" role="status">
                Loading missions...
              </p>
            ) : missionsError ? (
              <div role="alert" className="missions-state">
                <p>Could not load missions.</p>
                <button
                  type="button"
                  className="missions-retry"
                  onClick={() => void refetchMissions()}
                >
                  Try again
                </button>
              </div>
            ) : missions && missions.length > 0 ? (
              <div className="missions-list">
                {missions.map((m) => (
                  <div key={m.id} className="missions-card">
                    <div className="missions-card-top">
                      <span className="missions-title">{m.mission?.title ?? "Town Goal"}</span>
                      <span className="missions-badge" data-status={m.status}>
                        {m.status === "completed"
                          ? "Ready to claim"
                          : m.status === "claimed"
                            ? "Claimed"
                            : "In progress"}
                      </span>
                    </div>
                    <p className="missions-desc">{m.mission?.description}</p>
                    {m.status === "completed" && (
                      <button
                        type="button"
                        disabled={claimMission.isPending}
                        onClick={() => claimMission.mutate(m.id)}
                        className="missions-claim"
                      >
                        Claim Reward
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="missions-state">No active missions right now.</p>
            )}
          </div>
        </div>
      );
    }

    if (appName === "Settings") {
      return (
        <div className="phone-sub-app phone-settings-app">
          <SettingsPage embedded />
        </div>
      );
    }

    if (appName === "Games") return <GamesApp />;
    if (appName === "Osun Gist") return <OsunGistApp />;
    if (appName === "Support") return <SupportApp onHome={returnHome} />;

    // Fallback coming soon for any unbuilt or auxiliary app
    const appDef = PHONE_APPS.find((a) => a.label === appName);
    const Icon = appDef?.icon ?? Smartphone;
    return <PhoneComingSoonApp title={appName} icon={Icon} onHome={returnHome} />;
  };

  const phoneContent = (
    <>
      <DialogTitle className="sr-only">In-game phone</DialogTitle>
      <div
        className={cn("phone-screen", navigation.app === null && "phone-screen-home")}
        data-tile-style={tileStyle}
      >
        {/* Status Bar */}
        <div className="phone-status">
          <span className="phone-status-time">{phoneTime}</span>
          <span className="phone-status-camera" aria-hidden="true" />
          <span className="phone-status-actions">
            <span className="phone-status-indicators" aria-label="Game phone status">
              <span className="phone-signal" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="phone-battery" aria-hidden="true">
                <i />
              </span>
            </span>
          </span>
        </div>

        {/* Launcher Home Grid: visible when no app is active */}
        <div
          className="phone-launcher-home"
          style={{ display: navigation.app === null ? undefined : "none" }}
        >
          <div
            className="phone-home-head"
            style={notificationsView ? { display: "none" } : undefined}
          >
            <div className="phone-home-clock">
              <strong>{phoneTime}</strong>
              <span>{homeDate}</span>
            </div>
            <button
              type="button"
              className="phone-notification-button"
              aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
              onClick={() => setNotificationsView(true)}
            >
              <Bell size={20} aria-hidden="true" />
              {unreadCount > 0 && (
                <i className="phone-notification-badge">{unreadCount > 9 ? "9+" : unreadCount}</i>
              )}
            </button>
          </div>
          {notificationsView && (
            <section className="phone-notifications-screen" aria-label="Notifications">
              <div className="phone-notifications-top">
                <h4>Notifications</h4>
                <button
                  type="button"
                  className="phone-notifications-close"
                  aria-label="Close notifications"
                  onClick={() => setNotificationsView(false)}
                >
                  <X size={17} aria-hidden="true" />
                </button>
              </div>
              <p className="phone-notifications-sub">
                {unreadCount ? `${unreadCount} unread` : "All caught up"}
              </p>
              <button
                type="button"
                className="phone-notifications-readall"
                disabled={unreadCount === 0 || markRead.isPending}
                onClick={() => markRead.mutate()}
              >
                Mark all as read
              </button>
              {notifications && notifications.length > 0 ? (
                <ul className="phone-notifications-list">
                  {notifications.map((n) => (
                    <li
                      key={n.id}
                      className="phone-notifications-item"
                      data-unread={!n.read_at || undefined}
                    >
                      <strong>{n.title || n.kind.replace(/_/g, " ")}</strong>
                      <p>{n.body ?? "Notification update from Osogbo."}</p>
                      <time dateTime={n.created_at}>
                        {new Date(n.created_at).toLocaleString("en-NG", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </time>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="phone-notifications-empty">No notifications yet.</p>
              )}
            </section>
          )}
          <div
            ref={searchRowRef}
            aria-hidden={onFrontPage && !notificationsView ? undefined : true}
            style={onFrontPage && !notificationsView ? undefined : { display: "none" }}
          >
            <div className="phone-app-search">
              <Search size={17} aria-hidden="true" />
              <input
                ref={appSearchRef}
                type="search"
                inputMode="search"
                aria-label="Search apps"
                placeholder="Search apps"
                value={appSearch}
                onChange={(event) => updateAppSearch(event.currentTarget.value)}
              />
              {appSearch && (
                <button
                  type="button"
                  aria-label="Clear app search"
                  onClick={() => {
                    updateAppSearch("");
                    appSearchRef.current?.focus();
                  }}
                >
                  <X size={17} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
          <div
            ref={launcherScrollRef}
            className="phone-app-pages"
            style={notificationsView ? { display: "none" } : undefined}
            aria-label="Phone apps"
            data-compact-launcher={compactLauncher || undefined}
            onScroll={(event) => {
              const area = event.currentTarget;
              if (area.clientWidth && launcherPages.length) {
                const page = Math.min(
                  launcherPages.length - 1,
                  Math.max(0, Math.round(area.scrollLeft / area.clientWidth)),
                );
                setLauncherPage(page);
              }
            }}
          >
            {searchWords.length > 0 && (
              <p
                className={matchingApps.length ? "sr-only" : "phone-app-search-empty"}
                role="status"
              >
                {matchingApps.length
                  ? `${matchingApps.length} ${matchingApps.length === 1 ? "app" : "apps"} found`
                  : "No apps match your search."}
              </p>
            )}
            {launcherPages.map((apps, pageIndex) => (
              <div
                className="phone-app-grid"
                key={apps[0]?.label}
                aria-label={`App page ${pageIndex + 1}`}
                style={{
                  gridTemplateRows: `repeat(${rowsForPage(pageIndex)}, minmax(calc(var(--launcher-tile-size) + 1.2rem), 1fr))`,
                }}
              >
                {apps.map((app) => {
                  const Icon = app.icon;
                  const badge =
                    app.label === "Missions" && missionCount > 0
                      ? missionCount > 9
                        ? "9+"
                        : missionCount
                      : null;

                  return (
                    <button
                      type="button"
                      className="phone-app"
                      key={app.label}
                      onClick={() => openApp(app.label)}
                      aria-label={`Open ${app.label}`}
                    >
                      <span
                        className={cn(
                          "phone-app-icon",
                          app.tone,
                          app.emphasis && `phone-app-${app.emphasis}`,
                        )}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                        {badge ? (
                          <i
                            className="phone-app-badge"
                            aria-label={`${badge} active notifications`}
                          >
                            {badge}
                          </i>
                        ) : null}
                      </span>
                      <span>{app.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          {launcherPages.length > 1 && (
            <div className="phone-page-dots" aria-label="App pages">
              {launcherPages.map((apps, index) => (
                <button
                  key={apps[0]?.label}
                  type="button"
                  className="phone-page-dot"
                  aria-label={`Go to app page ${index + 1}`}
                  aria-current={launcherPage === index ? "page" : undefined}
                  onClick={() => scrollToLauncherPage(index)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Opened Apps: retain state when navigating back and forth */}
        {navigation.app &&
          (() => {
            const appName = navigation.app;
            return (
              <div key={appName} className="phone-app-view">
                <div className="phone-app-toolbar">
                  <button
                    type="button"
                    onClick={goBack}
                    className="phone-back-button"
                    aria-label={navigation.history.length ? "Go back" : "Back to apps"}
                  >
                    <ChevronLeft size={18} aria-hidden="true" />
                    <span>{navigation.history.length ? "Back" : "Apps"}</span>
                  </button>
                  <strong>{appName}</strong>
                  <div className="w-8" aria-hidden="true" />
                </div>
                <div
                  className={cn(
                    "phone-app-body",
                    SETTINGS_STYLE_APPS.has(appName) && "phone-app-body--sx",
                  )}
                  onClickCapture={(event) => handlePhoneLinkClick(event, openApp, openWorld)}
                >
                  <PhoneAppBoundary key={appName} appName={appName} onHome={returnHome}>
                    <Suspense
                      fallback={
                        <PhoneAppLoader title={`Opening ${appName}…`} onHome={returnHome} />
                      }
                    >
                      {renderAppContent(appName)}
                    </Suspense>
                  </PhoneAppBoundary>
                </div>
              </div>
            );
          })()}

        {/* Home indicator bar button with swipe-up support */}
        <button
          type="button"
          className="phone-home-bar-button"
          onClick={returnHome}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          aria-label="Return to phone apps"
          title="Home"
        >
          <span className="phone-home-indicator" aria-hidden="true" />
        </button>
      </div>
    </>
  );

  return (
    <Dialog
      open={dialogOpen}
      onOpenChange={(next) => {
        // Opening from the Phone button always starts on the app grid; apps opened by an event still open directly.
        if (next) {
          dispatchNavigation({ type: "home" });
          updateAppSearch("");
        }
        setPhoneOpen(next);
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <button
            type="button"
            className={cn("phone-launcher", compact && "phone-launcher-compact", className)}
            style={{ display: dialogOpen ? "none" : undefined }}
            aria-label="Open in-game phone"
          >
            <span className="phone-launcher-icon">
              <Smartphone size={19} aria-hidden="true" />
            </span>
            <span className={compact ? "phone-compact-label" : undefined}>Phone</span>
          </button>
        )}
      </DialogTrigger>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          className="phone-dialog-shell phone-dialog-shell-solo"
          style={{ zIndex: "var(--game-dialog-layer)" }}
          onOpenAutoFocus={(event) => {
            if (navigation.app !== null || requestedApp) return;
            // Focus the dialog without opening the mobile keyboard.
            event.preventDefault();
            appSearchRef.current?.closest<HTMLElement>('[role="dialog"]')?.focus();
          }}
        >
          <div className="phone-dialog phone-ui-refresh phone-dock-surface">{phoneContent}</div>
          <DialogClose
            type="button"
            className="phone-cancel-button"
            aria-label="Cancel and close phone"
          >
            <X size={18} aria-hidden="true" />
            <span>Cancel</span>
          </DialogClose>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}

export default PhoneLauncher;
