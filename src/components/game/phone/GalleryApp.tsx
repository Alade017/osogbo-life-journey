import { useEffect, useMemo, useState } from "react";
import { Download, Images, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { deletePhoto, listPhotos, type CapturedPhoto } from "@/lib/camera-gallery";
import "./gallery-app.css";

const WHEN = {
  timeZone: "Africa/Lagos",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
} as const;

function whenLabel(createdAt: number) {
  return new Date(createdAt).toLocaleString("en-NG", WHEN);
}

/** Captures taken with the camera button on the game screen, kept on this device. */
export function GalleryApp() {
  const [photos, setPhotos] = useState<CapturedPhoto[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const refresh = () => {
    void listPhotos().then(setPhotos);
  };

  useEffect(() => {
    let cancelled = false;
    void listPhotos().then((items) => {
      if (!cancelled) setPhotos(items);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const urls = useMemo(() => {
    if (typeof URL.createObjectURL !== "function" || !photos) return {};
    return Object.fromEntries(photos.map((photo) => [photo.id, URL.createObjectURL(photo.blob)]));
  }, [photos]);

  useEffect(
    () => () => {
      for (const url of Object.values(urls)) URL.revokeObjectURL(url);
    },
    [urls],
  );

  const open = photos?.find((photo) => photo.id === openId) ?? null;
  const count = photos?.length ?? 0;

  const remove = async (id: string) => {
    await deletePhoto(id);
    setOpenId(null);
    setConfirming(false);
    refresh();
  };

  return (
    <section className="gallery-app" aria-label="Gallery">
      <header className="gallery-header">
        <span className="gallery-header-icon" aria-hidden="true">
          <Images />
        </span>
        <div>
          <strong>Gallery</strong>
          <p>Screens you captured in Osogbo</p>
        </div>
        <span className="gallery-count" aria-label={`${count} captures`}>
          {count}
        </span>
      </header>

      {photos === null && <p className="gallery-status">Loading captures…</p>}

      {photos !== null && photos.length === 0 && (
        <div className="gallery-empty">
          <Images aria-hidden="true" />
          <strong>No captures yet</strong>
          <p>Tap the camera button on the game screen to save what you see here.</p>
        </div>
      )}

      {photos && photos.length > 0 && (
        <ul className="gallery-grid">
          {photos.map((photo) => (
            <li key={photo.id}>
              <button
                type="button"
                className="gallery-tile"
                aria-label={`Open capture from ${whenLabel(photo.createdAt)}`}
                onClick={() => {
                  setConfirming(false);
                  setOpenId(photo.id);
                }}
              >
                {urls[photo.id] ? (
                  <img src={urls[photo.id]} alt="" />
                ) : (
                  <span className="gallery-tile-placeholder" aria-hidden="true" />
                )}
                <span className="gallery-tile-time">{whenLabel(photo.createdAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={open !== null}
        onOpenChange={(next) => {
          if (!next) {
            setOpenId(null);
            setConfirming(false);
          }
        }}
      >
        <DialogContent className="gallery-viewer">
          {open && (
            <>
              <DialogTitle className="sr-only">
                Capture from {whenLabel(open.createdAt)}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Full view of a screen you captured.
              </DialogDescription>
              {urls[open.id] && <img src={urls[open.id]} alt="Captured game screen" />}
              <footer className="gallery-viewer-bar">
                <span>{whenLabel(open.createdAt)}</span>
                <div className="gallery-viewer-actions">
                  {urls[open.id] && (
                    <a
                      className="gallery-action"
                      href={urls[open.id]}
                      download={`osogbo-capture-${open.id.slice(0, 8)}.png`}
                    >
                      <Download size={15} aria-hidden="true" />
                      Save
                    </a>
                  )}
                  <button
                    type="button"
                    className={confirming ? "gallery-action is-danger" : "gallery-action"}
                    onClick={() => (confirming ? void remove(open.id) : setConfirming(true))}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    {confirming ? "Confirm delete" : "Delete"}
                  </button>
                </div>
              </footer>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

export default GalleryApp;
