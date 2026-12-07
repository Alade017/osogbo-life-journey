import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, LogOut, MapPin, ShieldCheck, WalletCards } from "lucide-react";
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
        content: "Create your character and build a life in an Osogbo-inspired Nigerian world.",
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
    <main className={`entry ${character ? "entry-has-character" : "entry-new-player"}`}>
      <header className="entry-brand-stage">
        <Link to="/" aria-label="OSUN LIFE home" className="entry-brand">
          <Logo small />
          <span className="entry-brand-name">OSUN LIFE</span>
        </Link>
        <p className="entry-tagline">Live your Osogbo story.</p>
      </header>

      <section className="entry-world-hero" aria-label="Explore the OSUN LIFE world">
        <div className="entry-world-backdrop">
          <EntryTownPreview
            focusLandmarkId={focusLandmarkId}
            focusLabel={location?.name ?? null}
            activeSlugs={
              locationsQuery.data ? new Set(locationsQuery.data.map((place) => place.slug)) : null
            }
          />
        </div>
        <div className="entry-world-vignette" aria-hidden="true" />
        {location && (
          <span className="entry-world-location">
            <MapPin aria-hidden="true" /> {location.name}
          </span>
        )}
        <div className="entry-player-panel">
          {character ? (
            <>
              <div className="entry-player-identity">
                <span className="entry-player-avatar" aria-hidden="true">
                  {character.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="entry-player-details">
                  <strong>{character.name}</strong>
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
              <Button asChild size="lg" className="entry-cta entry-continue-button">
                <Link to={action.to}>
                  Continue your life <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <p className="entry-panel-footnote">Your story is saved. Pick up where you left off.</p>
            </>
          ) : (
            <>
              <div className="entry-panel-welcome">
                <span className="entry-panel-kicker">YOUR NEXT CHAPTER STARTS HERE</span>
                <h1>Build a life of your own in Osogbo.</h1>
                <p>Create your character, find work, make a home and explore a living Nigerian world.</p>
              </div>
              <Button asChild size="lg" className="entry-cta entry-continue-button">
                <Link to={action.to}>
                  Start your story <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Link to="/login" className="entry-panel-login">I already have an account</Link>
            </>
          )}
        </div>
      </section>

      <footer className="entry-footer">
        <div className="entry-footer-links">
          <Link to="/login" className="entry-footer-link">
            <ShieldCheck aria-hidden="true" /> Secure player account
          </Link>
          <span className="entry-footer-divider" aria-hidden="true" />
          <span><CheckCircle2 aria-hidden="true" /> Free to play</span>
          <span className="entry-footer-divider" aria-hidden="true" />
          <span><MapPin aria-hidden="true" /> Inspired by Osun State</span>
        </div>
        {signedIn && (
          <button type="button" className="entry-signout-link" disabled={signingOut} onClick={() => void signOut()}>
            <LogOut aria-hidden="true" /> {signingOut ? "Signing out…" : "Log out"}
          </button>
        )}
      </footer>
    </main>
  );
}
