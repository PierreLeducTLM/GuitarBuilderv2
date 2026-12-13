// @vitest-environment jsdom
import type { Motif, TrimSlot } from "@gb/geometry";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { PartPhoto } from "@/lib/parts/types";
import { renderWithIntl } from "@/test/intl";
import { MotifDialog } from "./MotifDialog";

const PHOTOS: PartPhoto[] = [
  { name: "1700000000000_abcdefgh.jpg", url: "https://example.test/a.jpg" },
  { name: "1700000000001_bcdefghi.png", url: "https://example.test/b.png" },
];

function renderDialog(
  kind: TrimSlot,
  { motif = null, photos = PHOTOS }: { motif?: Motif | null; photos?: PartPhoto[] } = {},
) {
  const onSave = vi.fn(async () => true);
  const onRemove = vi.fn(async () => true);
  const onOpenChange = vi.fn();
  renderWithIntl(
    <MotifDialog
      open
      onOpenChange={onOpenChange}
      kind={kind}
      photos={photos}
      motif={motif}
      onSave={onSave}
      onRemove={onRemove}
    />,
  );
  return { onSave, onRemove, onOpenChange };
}

/** The photo loads at 1000 × 800 pixels, shown at the same size. */
function loadPhoto(width = 1000, height = 800) {
  const photo = screen.getByTestId("motif-photo");
  const image = photo.querySelector("img") as HTMLImageElement;
  Object.defineProperty(image, "naturalWidth", { value: width, configurable: true });
  Object.defineProperty(image, "naturalHeight", { value: height, configurable: true });
  fireEvent.load(image);
  photo.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width, height, right: width, bottom: height, x: 0, y: 0 }) as DOMRect;
  return photo;
}

const click = (photo: HTMLElement, x: number, y: number) =>
  fireEvent.click(photo, { clientX: x, clientY: y });
const saveButton = () => screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;

describe("Preparing a Rosette Photo", () => {
  it("marks the centre and both edges and saves them with the diameter", async () => {
    const user = userEvent.setup();
    const { onSave, onOpenChange } = renderDialog("rosette");
    expect(screen.getByText("Mark the rosette's centre.")).toBeTruthy();
    const photo = loadPhoto();
    click(photo, 500, 400);
    expect(screen.getByText("Mark the inner edge of the rosette.")).toBeTruthy();
    click(photo, 800, 400);
    expect(screen.getByText("Mark the outer edge of the rosette.")).toBeTruthy();
    click(photo, 900, 400);
    expect(screen.getByText("Enter the outer diameter, then save.")).toBeTruthy();
    expect(saveButton().disabled).toBe(true);
    await user.type(screen.getByRole("spinbutton", { name: "Outer diameter" }), "120");
    expect(screen.getByTestId("motif-inner").textContent).toBe("Inner diameter: 90 mm");
    await user.click(saveButton());
    expect(onSave).toHaveBeenCalledWith({
      kind: "rosette",
      photo: PHOTOS[0]?.name,
      size: [1000, 800],
      neck: "top",
      centre: [500, 400],
      inner: 300,
      outer: 400,
      diameter: 120,
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("keeps the side of the photo the neck points to", async () => {
    const user = userEvent.setup();
    const { onSave } = renderDialog("rosette");
    const photo = loadPhoto();
    const side = screen.getByRole("combobox", {
      name: "Neck side of the photo",
    }) as HTMLSelectElement;
    expect(side.value).toBe("top");
    await user.selectOptions(side, "Right");
    expect(screen.getByTestId("motif-neck").className).toContain("right-2");
    click(photo, 500, 400);
    click(photo, 800, 400);
    click(photo, 900, 400);
    await user.type(screen.getByRole("spinbutton", { name: "Outer diameter" }), "120");
    await user.click(saveButton());
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ neck: "right" }));
  });

  it("refuses a diameter out of range", async () => {
    const user = userEvent.setup();
    renderDialog("rosette");
    const photo = loadPhoto();
    click(photo, 500, 400);
    click(photo, 800, 400);
    click(photo, 900, 400);
    await user.type(screen.getByRole("spinbutton", { name: "Outer diameter" }), "30");
    expect(screen.getByText("Outer diameter must be from 40 to 250 mm")).toBeTruthy();
    expect(saveButton().disabled).toBe(true);
  });

  it("says when the edges are the wrong way round", async () => {
    const user = userEvent.setup();
    renderDialog("rosette");
    const photo = loadPhoto();
    click(photo, 500, 400);
    click(photo, 900, 400);
    click(photo, 800, 400);
    await user.type(screen.getByRole("spinbutton", { name: "Outer diameter" }), "120");
    expect(screen.getByRole("alert").textContent).toContain("outside the inner edge");
    expect(saveButton().disabled).toBe(true);
  });

  it("places marks with Enter and moves them with the arrow keys", async () => {
    const user = userEvent.setup();
    const { onSave } = renderDialog("rosette");
    const photo = loadPhoto();
    photo.focus();
    await user.keyboard("{Enter}{Enter}{Enter}");
    const centre = screen.getByRole("button", { name: "Centre" });
    centre.focus();
    await user.keyboard("{ArrowRight}{Shift>}{ArrowDown}{/Shift}");
    await user.type(screen.getByRole("spinbutton", { name: "Outer diameter" }), "100");
    await user.click(saveButton());
    // Centre in the middle, then moved 1 right and 10 down; edges at 580 and 660 px across.
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ centre: [501, 410], inner: 79.6, outer: 159.3 }),
    );
  });

  it("starts from the stored marks and removes them", async () => {
    const user = userEvent.setup();
    const motif: Motif = {
      kind: "rosette",
      photo: PHOTOS[1]?.name as string,
      size: [500, 400],
      neck: "top",
      centre: [250, 200],
      inner: 150,
      outer: 200,
      diameter: 120,
    };
    const { onRemove } = renderDialog("rosette", { motif });
    expect(screen.getByRole("button", { name: "Photo 2" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    loadPhoto();
    // The photo is now twice the size it was marked on: the marks follow it.
    expect(screen.getByTestId("motif-inner").textContent).toBe("Inner diameter: 90 mm");
    expect(screen.getByRole("button", { name: "Outer edge" }).style.left).toBe("90%");
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(onRemove).toHaveBeenCalled();
  });

  it("starts afresh on another photo", async () => {
    const user = userEvent.setup();
    renderDialog("rosette");
    const photo = loadPhoto();
    click(photo, 500, 400);
    await user.click(screen.getByRole("button", { name: "Photo 2" }));
    expect(screen.queryByRole("button", { name: "Centre" })).toBeNull();
    expect(screen.getByText("Mark the rosette's centre.")).toBeTruthy();
  });
});

describe("Preparing a Pickguard Photo", () => {
  it("asks for at least 3 points, undoes and saves the outline", async () => {
    const user = userEvent.setup();
    const { onSave } = renderDialog("pickguard", { photos: [PHOTOS[0] as PartPhoto] });
    const photo = loadPhoto(600, 900);
    await user.type(screen.getByRole("spinbutton", { name: "Length" }), "150");
    click(photo, 10, 10);
    click(photo, 500, 40);
    expect(
      screen.getByText("Click at least 3 points around the pickguard's outline."),
    ).toBeTruthy();
    expect(saveButton().disabled).toBe(true);
    click(photo, 550, 800);
    click(photo, 60, 850);
    click(photo, 300, 300);
    expect(screen.getByTestId("motif-count").textContent).toBe("5 points");
    await user.click(screen.getByRole("button", { name: "Undo last point" }));
    expect(screen.getByTestId("motif-count").textContent).toBe("4 points");
    await user.click(saveButton());
    expect(onSave).toHaveBeenCalledWith({
      kind: "pickguard",
      photo: PHOTOS[0]?.name,
      size: [600, 900],
      neck: "top",
      outline: [
        [10, 10],
        [500, 40],
        [550, 800],
        [60, 850],
      ],
      length: 150,
    });
  });

  it("refuses a length out of range and starts over", async () => {
    const user = userEvent.setup();
    renderDialog("pickguard");
    const photo = loadPhoto();
    click(photo, 10, 10);
    click(photo, 500, 40);
    click(photo, 550, 700);
    await user.type(screen.getByRole("spinbutton", { name: "Length" }), "401");
    expect(screen.getByText("Length must be from 30 to 400 mm")).toBeTruthy();
    expect(saveButton().disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Start over" }));
    expect(screen.getByTestId("motif-count").textContent).toBe("No points");
  });

  it("says when saving fails and stays open", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => false);
    const onOpenChange = vi.fn();
    renderWithIntl(
      <MotifDialog
        open
        onOpenChange={onOpenChange}
        kind="pickguard"
        photos={PHOTOS}
        motif={null}
        onSave={onSave}
        onRemove={vi.fn(async () => true)}
      />,
    );
    const photo = loadPhoto();
    click(photo, 10, 10);
    click(photo, 500, 40);
    click(photo, 550, 700);
    await user.type(screen.getByRole("spinbutton", { name: "Length" }), "150");
    await user.click(saveButton());
    expect(screen.getByText("Failed to save. Please try again.")).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});

describe("French", () => {
  it("asks for the marks in French", () => {
    renderWithIntl(
      <MotifDialog
        open
        onOpenChange={vi.fn()}
        kind="rosette"
        photos={PHOTOS}
        motif={null}
        onSave={vi.fn(async () => true)}
        onRemove={vi.fn(async () => true)}
      />,
      { locale: "fr" },
    );
    expect(screen.getByText("Marquez le centre de la rosace.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Préparer pour le modèle 3D" })).toBeTruthy();
  });
});
