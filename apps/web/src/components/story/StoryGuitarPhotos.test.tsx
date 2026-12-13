// @vitest-environment jsdom
import { newDesignValues } from "@gb/geometry";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NO_MODEL_TRIM } from "@/lib/designs/model3d/woods";
import type { StoryGuitar } from "@/lib/story/guitar";
import { renderWithIntl, type TestLocale } from "@/test/intl";
import { type ShootPhotos, StoryGuitarPhotos } from "./StoryGuitarPhotos";

const webgl = vi.hoisted(() => ({ ok: true }));
vi.mock("@/lib/designs/model3d/support", () => ({ supportsWebGL: () => webgl.ok }));

const TOKEN = "dddddddd-0000-4000-8000-00000000000d";
const GUITAR: StoryGuitar = {
  design: newDesignValues("steel_string", "orchestra"),
  woods: {},
  trim: NO_MODEL_TRIM,
};
const URLS = ["blob:1", "blob:2", "blob:3", "blob:4", "blob:5"];

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (reason: unknown) => void = () => {};
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

const revoke = vi.fn();
beforeEach(() => {
  webgl.ok = true;
  revoke.mockReset();
  Object.assign(URL, { revokeObjectURL: revoke });
});

function renderSection(shoot: ShootPhotos, locale: TestLocale = "en") {
  return renderWithIntl(
    <StoryGuitarPhotos token={TOKEN} name="OM #3" guitar={GUITAR} shoot={shoot} />,
    { locale },
  );
}

const viewer = () => screen.getByRole("dialog");

describe("StoryGuitarPhotos", () => {
  it("prepares the photos, then shows the five views", async () => {
    const shot = deferred<string[]>();
    const shoot = vi.fn<ShootPhotos>(() => shot.promise);
    renderSection(shoot);
    expect(screen.getByRole("heading", { name: "The Guitar" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Preparing the photos…");
    expect(shoot).toHaveBeenCalledWith(GUITAR);
    await act(async () => shot.resolve(URLS));
    const list = screen.getByRole("list", { name: "Photos of the guitar" });
    const images = within(list).getAllByRole("img");
    expect(images.map((image) => image.getAttribute("alt"))).toEqual([
      "OM #3, Three-quarter view",
      "OM #3, Front view",
      "OM #3, Back view",
      "OM #3, Headstock view",
      "OM #3, Playing position view",
    ]);
    expect(images.map((image) => image.getAttribute("src"))).toEqual(URLS);
    expect(screen.queryByRole("status")).toBeNull();
    // The playing position lies landscape across two cells; the others stand.
    expect(images[4]?.className).toContain("aspect-[4/3]");
    expect(images[0]?.className).toContain("aspect-[3/4]");
  });

  it("links to the 3D viewer", () => {
    renderSection(() => new Promise(() => {}));
    expect(screen.getByRole("link", { name: "Open the 3D viewer" }).getAttribute("href")).toBe(
      `/story/${TOKEN}/guitar`,
    );
  });

  it("opens a view full size and goes on with next", async () => {
    renderSection(async () => URLS);
    await userEvent.click(await screen.findByRole("button", { name: "Open the Front photo" }));
    expect(within(viewer()).getByRole("img").getAttribute("src")).toBe("blob:2");
    await userEvent.click(within(viewer()).getByRole("button", { name: "Next photo" }));
    expect(within(viewer()).getByRole("img").getAttribute("alt")).toBe("OM #3, Back view");
    expect(within(viewer()).getByText("3 / 5")).toBeTruthy();
    await userEvent.click(within(viewer()).getByRole("button", { name: "Close photo" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("goes round from the first view to the last", async () => {
    renderSection(async () => URLS);
    await userEvent.click(
      await screen.findByRole("button", { name: "Open the Three-quarter photo" }),
    );
    await userEvent.click(within(viewer()).getByRole("button", { name: "Previous photo" }));
    expect(within(viewer()).getByRole("img").getAttribute("alt")).toBe(
      "OM #3, Playing position view",
    );
    expect(within(viewer()).getByRole("img").getAttribute("src")).toBe("blob:5");
    expect(within(viewer()).getByText("5 / 5")).toBeTruthy();
  });

  it("says the 3D view is unavailable without WebGL, and renders nothing", () => {
    webgl.ok = false;
    const shoot = vi.fn<ShootPhotos>();
    renderSection(shoot);
    expect(screen.getByTestId("model-unavailable")).toBeTruthy();
    expect(shoot).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Open the 3D viewer" })).toBeTruthy();
  });

  it("says so when rendering fails", async () => {
    renderSection(async () => {
      throw new Error("context lost");
    });
    expect(await screen.findByTestId("model-unavailable")).toBeTruthy();
  });

  it("gives the photos back when it leaves", async () => {
    const { unmount } = renderSection(async () => URLS);
    await screen.findByRole("list", { name: "Photos of the guitar" });
    unmount();
    expect(revoke.mock.calls.map(([url]) => url)).toEqual(URLS);
  });

  it("speaks French", async () => {
    renderSection(async () => URLS, "fr");
    expect(screen.getByRole("heading", { name: "La guitare" })).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Ouvrir la photo Dos" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ouvrir la vue 3D" })).toBeTruthy();
  });
});
