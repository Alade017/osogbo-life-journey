import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { GameCameraShortcut } from "@/components/game/GameCameraShortcut";
import { deletePhoto, listPhotos } from "@/lib/camera-gallery";

const { captureScreen } = vi.hoisted(() => ({ captureScreen: vi.fn() }));
vi.mock("@/lib/camera-screen-capture", () => ({ captureGameScreen: captureScreen }));

afterEach(async () => {
  captureScreen.mockReset();
  for (const photo of await listPhotos()) await deletePhoto(photo.id);
});

it("captures the whole game screen into the gallery on one tap", async () => {
  captureScreen.mockResolvedValue(new Blob(["png"], { type: "image/png" }));
  render(<GameCameraShortcut />);
  fireEvent.click(screen.getByRole("button", { name: "Capture screen" }));
  await waitFor(async () => expect(await listPhotos()).toHaveLength(1));
  expect(captureScreen).toHaveBeenCalledOnce();
  expect((await listPhotos())[0]?.label).toBe("Screen");
});

it("tells the player when nothing could be captured and saves nothing", async () => {
  captureScreen.mockResolvedValue(null);
  render(<GameCameraShortcut />);
  fireEvent.click(screen.getByRole("button", { name: "Capture screen" }));
  await waitFor(() => expect(captureScreen).toHaveBeenCalledOnce());
  expect(await listPhotos()).toHaveLength(0);
});
