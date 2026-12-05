import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PerspectiveCamera } from "three";
import { ArtCraftGalleryCamera, ArtCraftGalleryScene } from "@/components/3d/ArtCraftGalleryScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import {
  artCraftGallery,
  fieldStudyQuestion,
  fieldStudySupports,
  galleryAreas,
  galleryExhibits,
  galleryFloor,
  galleryPassages,
  routeThroughGallery,
  type GalleryArea,
  type GalleryExhibit,
  type GalleryPassage,
} from "@/game/art-craft-gallery";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import { uniosunCampus } from "@/game/uniosun-campus";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const pointAt = ([x, z]: WalkPoint, area: GalleryArea): [number, number, number] => [
  x,
  galleryFloor(area) + 0.04,
  z,
];

export function ArtCraftGalleryVenue({ localVisit = false }: { localVisit?: boolean }) {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const appearance = useMemo(
    () => parseSavedAppearance(character?.appearance),
    [character?.appearance],
  );
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const camera = useMemo(() => new PerspectiveCamera(42, 1, 0.1, 180), []);
  const walker = useVenueMovement(
    artCraftGallery.slug,
    pointAt(artCraftGallery.spawn, "courtyard"),
    4.5,
  );
  const movingBetween = useRef(false);
  const [area, setArea] = useState<GalleryArea>("courtyard");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<GalleryExhibit>();
  const [observations, setObservations] = useState<readonly string[]>([]);
  const [answer, setAnswer] = useState<number>();
  const [message, setMessage] = useState("");
  const canAnswer = fieldStudySupports.every((id) => observations.includes(id));

  function path(destination: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    const steps = routeThroughGallery(area, [x, z], destination);
    if (!steps) setMessage("Choose a clear spot or an exhibit marker.");
    return steps?.map((step) => pointAt(step, area));
  }

  async function walk(destination: WalkPoint, exhibit?: GalleryExhibit) {
    if (movingBetween.current || failed) return;
    const route = path(destination);
    if (!route) return;
    setSelected(undefined);
    setMessage("");
    if (!(await walker.walk(route))) return;
    setSelected(exhibit);
    if (exhibit)
      setObservations((seen) => (seen.includes(exhibit.id) ? seen : [...seen, exhibit.id]));
  }

  async function pass(passage: GalleryPassage) {
    if (movingBetween.current || failed) return;
    const route = path(passage.approach);
    if (!route) return;
    movingBetween.current = true;
    setBusy(true);
    setMessage("");
    setSelected(undefined);
    try {
      if (!(await walker.walk(route))) return;
      const destination = pointAt(passage.arrival, passage.to);
      if (passage.stair && !(await walker.walk([destination]))) {
        walker.place(pointAt(passage.approach, area));
        return;
      }
      walker.place(destination);
      setArea(passage.to);
    } finally {
      movingBetween.current = false;
      setBusy(false);
    }
  }

  const inspect = (exhibit: GalleryExhibit) => void walk(exhibit.point, exhibit);

  return (
    <section className="destination-venue-root" aria-label={artCraftGallery.name}>
      <header>
        <h2 className="font-bold">{artCraftGallery.name}</h2>
        <span className="text-xs text-muted-foreground">{galleryAreas[area]}</span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={() => setFailed(true)}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.5]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={() => setFailed(true)}
            aria-label={galleryAreas[area]}
            fallback={<p>The 3D gallery is unavailable on this device.</p>}
          >
            <color attach="background" args={["#e0d7c0"]} />
            <hemisphereLight args={["#fff2de", "#818674", 1.9]} />
            <directionalLight position={[7, 16, 10]} intensity={2.2} color="#ffebc9" />
            <ArtCraftGalleryCamera area={area} />
            <ArtCraftGalleryScene
              area={area}
              {...(selected && { active: selected.id })}
              onWalk={(point) => void walk(point)}
              onExhibit={inspect}
              onPassage={(passage) => void pass(passage)}
            />
            {character && (
              <WorldCharacter
                position={walker.position}
                facing={walker.facing}
                animation={walker.walking ? "walk" : "idle"}
                name={character.name}
                gender={character.gender}
                appearance={appearance}
                equipment={outfit}
              />
            )}
          </WorldCanvas>
        </VenueSceneBoundary>
      </div>
      <div data-venue-controls>
        {failed && <p role="alert">The 3D gallery could not load.</p>}
        {localVisit && <p className="text-xs text-muted-foreground">Local gallery visit</p>}
        <nav className="venue-waypoints" aria-label="Gallery doors and stairs">
          {galleryPassages[area].map((passage) => (
            <Button
              key={passage.to}
              size="sm"
              variant="secondary"
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void pass(passage)}
            >
              {passage.label}
            </Button>
          ))}
        </nav>
        <details>
          <summary className="mt-2 text-sm">Find an exhibit or room</summary>
          <nav className="venue-waypoints" aria-label="Gallery exhibits and rooms">
            {galleryExhibits[area].map((exhibit) => (
              <Button
                key={exhibit.id}
                size="sm"
                variant="ghost"
                className="rounded-full"
                disabled={busy || failed}
                aria-pressed={selected?.id === exhibit.id}
                onClick={() => inspect(exhibit)}
              >
                {exhibit.title}
              </Button>
            ))}
          </nav>
        </details>
        {selected && (
          <div>
            <h3 className="text-sm font-bold">{selected.title}</h3>
            <p className="text-xs">{selected.note}</p>
            {selected.id === "study" && (
              <div className="mt-2">
                {!canAnswer ? (
                  <p className="text-xs">
                    Observe the Adire and woodcarving displays downstairs first.
                  </p>
                ) : (
                  <>
                    <h4 className="text-xs font-bold">{fieldStudyQuestion.prompt}</h4>
                    <div className="venue-waypoints">
                      {fieldStudyQuestion.choices.map((choice, i) => (
                        <Button
                          key={choice}
                          size="sm"
                          variant="ghost"
                          className="rounded-full"
                          aria-pressed={answer === i}
                          onClick={() => setAnswer(i)}
                        >
                          {choice}
                        </Button>
                      ))}
                    </div>
                    {answer !== undefined && (
                      <p role="status" className="text-xs">
                        {answer === fieldStudyQuestion.answer
                          ? "Field study complete. " + fieldStudyQuestion.explanation
                          : "Take another look at the Adire observation."}
                      </p>
                    )}
                  </>
                )}
                <Link
                  className="text-xs font-semibold underline"
                  to="/location/$slug"
                  params={{ slug: uniosunCampus.slug }}
                >
                  Open UNIOSUN Main Campus
                </Link>
              </div>
            )}
          </div>
        )}
        {localVisit && (
          <Link to="/map" className="text-xs font-semibold underline">
            Back to Osogbo map
          </Link>
        )}
        <p role="status" className={message ? "text-xs" : "sr-only"}>
          {message}
        </p>
      </div>
    </section>
  );
}
