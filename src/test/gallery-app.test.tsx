import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { GalleryApp } from "@/components/game/phone/GalleryApp";
import { deletePhoto, listPhotos, savePhoto } from "@/lib/camera-gallery";

afterEach(async () => {
  for (const photo of await listPhotos()) await deletePhoto(photo.id);
});

it("explains how to fill the gallery when there are no captures", async () => {
  render(<GalleryApp />);
  expect(await screen.findByText("No captures yet")).toBeVisible();
  expect(screen.getByLabelText("0 captures")).toBeVisible();
});

it("lists saved captures and lets the player open and delete one", async () => {
  await savePhoto(new Blob(["png"], { type: "image/png" }), "Screen");
  render(<GalleryApp />);
  expect(await screen.findByLabelText("1 captures")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /^Open capture from/ }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
  await waitFor(() => expect(screen.getByText("No captures yet")).toBeVisible());
});
