import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Compass,
  Gamepad2,
  House,
  LogOut,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
  WalletCards,
} from "lucide-react";
import { EntryTownPreview } from "@/components/game/EntryTownPreview";
import { findLandmarkForSlug } from "@/components/game/entry-town-preview";
import { Logo } from "@/components/game/Logo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatNaira, q } from "@/lib/game";
import { entryAction, type EntrySession } from "@/lib/entry-action";
import "@/components/game/home-entry.css";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "OSUN LIFE — A Nigerian life simulation game" },
      {
        name: "description",
        content: "Create your character, explore Osogbo, find work and build a home in a living Nigerian world.",
      },
      { property: "og:title", content: "OSUN LIFE — A Nigerian life simulation game" },
      {
        property: "og:description",
        content: "Start a new story or return to your saved life in OSUN LIFE.",
      },
      { name: "robots", content: "index, follow" },
    ],
  }),
  component: EntryPage,
});

type SessionState = EntrySession;

async function readSessionState(): Promise<SessionState> {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) return "error";
    return data.session ? "signed-in" : "signed-out";
  } catch {
    return "error";
  }
}

function EntryPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [sessionState, setSessionState] = useState<SessionState>("checking");
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    const { data } = supabase.auth.onAuthStateChange((_event, session) =>
      setSessionState(session ? "signed-in" : "signed-out"),
    );
    void readSessionState().then((state) => {
      if (active) setSessionState(state);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signedIn = sessionState === "signed-in";
  const characterQuery = useQuery({ ...q.character(), enabled: signedIn, staleTime: 30_000 });
  const character = characterQuery.data;
  const walletQuery = useQuery({ ...q.wallet(), enabled: !!character, staleTime: 30_000 });
  const locationsQuery = useQuery({ ...q.locations(), staleTime: 300_000 });
  const location = locationsQuery.data?.find(
    (place) => place.id === character?.current_location_id,
  );
  const focusLandmarkId = findLandmarkForSlug(location?.slug)?.id ?? null;
  const action = entryAction(sessionState, Boolean(character));

  async function signOut() {
    setSigningOut(true);
    const { error } = await supabase.auth.signOut();
    if (!error) {
      queryClient.clear();
      setSessionState("signed-out");
      await navigate({ to: "/" });
    }
    setSigningOut(false);
  }

  return (
    <main className="entry">
      <header className="entry-header">
        <div className="entry-brand-lockup">
          <Link to="/" aria-label="OSUN LIFE home" className="entry-brand">
            <Logo small />
            <span>OSUN LIFE</span>
          </Link>
          <span className="entry-brand-caption">A NIGERIAN LIFE SIMULATION</span>
        </div>

        <nav className="entry-nav" aria-label="Main navigation">
          <a href="#the-world">The world</a>
          <a href="#how-to-play">How it works</a>
          {signedIn ? (
            <button
              type="button"
              className="entry-nav-logout"
              disabled={signingOut}
              onClick={() => void signOut()}
            >
              <LogOut aria-hidden="true" />
              {signingOut ? "Signing out…" : "Log out"}
            </button>
          ) : (
            <>
              <Link to="/login" className="entry-nav-login">Log in</Link>
              <Link to="/signup" className="entry-nav-create">Create account</Link>
            </>
          )}
        </nav>
      </header>

      <section className="entry-hero" id="the-world">
        <div className="entry-hero-copy">
          <span className="entry-eyebrow">
            <Sparkles aria-hidden="true" />
            A WORLD INSPIRED BY OSUN STATE
          </span>
          <p className="entry-kicker">WELCOME TO OSUN LIFE</p>
          <h1 className="entry-title">
            Make a life
            <br />
            of your own <span>in Osogbo.</span>
          </h1>
          <p className="entry-description">
            Create your character, find work, make a home and meet people as your story unfolds
            in a living Nigerian world.
          </p>

          {character && (
            <div className="entry-return-card">
              <span className="entry-player-avatar" aria-hidden="true">
                {character.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="entry-player-details">
                <strong>Welcome back, {character.name}</strong>
                <span>
                  Level {character.level}
                  {location ? ` · ${location.name}` : " · Your Osogbo story"}
                </span>
              </span>
              <span className="entry-player-wallet">
                <WalletCards aria-hidden="true" />
                {walletQuery.data ? formatNaira(walletQuery.data.balance) : "…"}
              </span>
            </div>
          )}

          <div className="entry-hero-actions">
            <Button asChild size="lg" className="entry-primary-action">
              <Link to={action.to}>
                {character ? "Continue your life" : "Start your story"}
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            {!character && (
              <Link to="/login" className="entry-secondary-action">
                I already have an account
              </Link>
            )}
          </div>

          <div className="entry-trust-row" aria-label="Game information">
            <span><CheckCircle2 aria-hidden="true" /> Free to play</span>
            <span><ShieldCheck aria-hidden="true" /> Your story, your choices</span>
            <span><MapPin aria-hidden="true" /> Inspired by Osun State</span>
          </div>
        </div>

        <div className="entry-scene-card">
          <div className="entry-scene-topline">
            <span className="entry-scene-status"><span aria-hidden="true" /> THE WORLD IS WAITING</span>
            {location && <span className="entry-scene-location"><MapPin aria-hidden="true" /> {location.name}</span>}
          </div>
          <div className="entry-scene-viewport">
            <EntryTownPreview
              focusLandmarkId={focusLandmarkId}
              focusLabel={location?.name ?? null}
              activeSlugs={
                locationsQuery.data ? new Set(locationsQuery.data.map((place) => place.slug)) : null
              }
            />
          </div>
          <div className="entry-scene-caption">
            <span className="entry-scene-caption-icon"><Compass aria-hidden="true" /></span>
            <span>
              <strong>Explore your world</strong>
              <small>Discover neighbourhoods, places and new possibilities.</small>
            </span>
          </div>
        </div>
      </section>

      <section className="entry-features" id="how-to-play">
        <div className="entry-section-heading">
          <span className="entry-section-kicker">YOUR STORY STARTS WITH YOU</span>
          <h2>There’s more than one way to live your life.</h2>
          <p>Shape your everyday experience, one choice at a time.</p>
        </div>
        <div className="entry-feature-grid">
          <article className="entry-feature-card">
            <span className="entry-feature-icon"><Gamepad2 aria-hidden="true" /></span>
            <h3>Create your character</h3>
            <p>Build a character that represents you and begin your own journey.</p>
          </article>
          <article className="entry-feature-card">
            <span className="entry-feature-icon"><BriefcaseBusiness aria-hidden="true" /></span>
            <h3>Find your path</h3>
            <p>Discover work, activities and opportunities across the city.</p>
          </article>
          <article className="entry-feature-card">
            <span className="entry-feature-icon"><House aria-hidden="true" /></span>
            <h3>Make a place yours</h3>
            <p>Find a home, furnish your space and create a life that feels like yours.</p>
          </article>
          <article className="entry-feature-card">
            <span className="entry-feature-icon"><Users aria-hidden="true" /></span>
            <h3>Meet other players</h3>
            <p>Share the world with other people and make your stories part of the city.</p>
          </article>
        </div>
      </section>

      <footer className="entry-footer">
        <Link to="/" className="entry-footer-brand"><Logo small /> OSUN LIFE</Link>
        <span>Inspired by Osun State, Nigeria.</span>
        <Link to="/login" className="entry-footer-account">Player account <ArrowRight aria-hidden="true" /></Link>
      </footer>
    </main>
  );
}
