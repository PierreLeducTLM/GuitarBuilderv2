// @vitest-environment jsdom
import {
  BODY_SHAPES,
  type BodyShapeId,
  type GuitarType,
  NECK_DEFAULTS,
  newDesignValues,
} from "@gb/geometry";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NavigationGuardProvider } from "@/components/shell/NavigationGuard";
import { defaultShapes, NO_TRIM, NO_WOODS } from "@/lib/designs/columns";
import type { StoredDesign } from "@/lib/designs/types";
import { renderWithIntl, type TestLocale } from "@/test/intl";
import { svgFileName } from "./download";
import { PrintOutputs } from "./PrintOutputs";
import { defaultPaper, PAPER_KEY } from "./paper";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/designs/d1/print",
}));

function stored(type: GuitarType, shape: BodyShapeId, name = "OM #1"): StoredDesign {
  const { guitarType: _type, curve: _curve, ...values } = newDesignValues(type, shape);
  return {
    id: "d1",
    ownerId: "u1",
    name,
    guitarType: type,
    bodyShape: shape,
    curve: BODY_SHAPES[shape].curve,
    values,
    woods: NO_WOODS,
    trim: NO_TRIM,
    shapes: defaultShapes(type),
    neck: NECK_DEFAULTS,
    createdAt: "2026-12-12T00:00:00Z",
    updatedAt: "2026-12-12T00:00:00Z",
  };
}

function renderPage(design = stored("steel_string", "orchestra"), locale: TestLocale = "en") {
  return renderWithIntl(
    <NavigationGuardProvider>
      <PrintOutputs design={design} />
    </NavigationGuardProvider>,
    { locale },
  );
}

const sheets = () => screen.getByTestId("print-sheets").querySelectorAll("section.gb-sheet");

let language: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  window.localStorage.clear();
  language = vi.spyOn(window.navigator, "language", "get").mockReturnValue("fr-FR");
});
afterEach(() => vi.restoreAllMocks());

describe("Print Page", () => {
  it("shows the title, the design, the instructions, the fret table and both previews", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Print and templates" })).toBeTruthy();
    expect(screen.getAllByText("OM #1").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "OM #1" }).getAttribute("href")).toBe("/designs/d1");
    expect(
      within(screen.getByTestId("print-screen")).getByText(
        "Print at 100 % (Actual size), not Fit to page. Check the 100 mm bar with a ruler before cutting.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Fret positions" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Body template" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Neck and headstock template" })).toBeTruthy();
  });
});

describe("Print Options", () => {
  it("defaults the paper from the browser language", () => {
    expect(defaultPaper("en-US")).toBe("letter");
    expect(defaultPaper("fr-CA")).toBe("letter");
    expect(defaultPaper("en")).toBe("letter");
    expect(defaultPaper("fr-FR")).toBe("a4");
    expect(defaultPaper("fr")).toBe("a4");
    expect(defaultPaper("not a language")).toBe("a4");
  });

  it("selects Letter for fr-CA and remembers a choice", async () => {
    const user = userEvent.setup();
    language.mockReturnValue("fr-CA");
    const { unmount } = renderPage();
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Letter" }).checked).toBe(true);
    await user.click(screen.getByRole("radio", { name: "A4" }));
    expect(window.localStorage.getItem(PAPER_KEY)).toBe("a4");
    unmount();
    renderPage();
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "A4" }).checked).toBe(true);
  });

  it("disables Print while nothing is checked, and prints otherwise", async () => {
    const user = userEvent.setup();
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    renderPage();
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Print" });
    await user.click(button);
    expect(print).toHaveBeenCalledOnce();
    for (const name of ["Fret table", "Body template", "Neck and headstock template"]) {
      await user.click(screen.getByRole("checkbox", { name }));
    }
    expect(button.disabled).toBe(true);
  });
});

describe("Printable Fret Table", () => {
  it("lists every fret of a 650 mm scale with 2 decimals", () => {
    renderPage(stored("classical", "classical", "Classical #1"));
    const table = screen.getByRole("table");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(19);
    expect(within(rows[11] as HTMLElement).getAllByRole("cell")[0]?.textContent).toBe("325.00");
    expect(within(rows[1] as HTMLElement).getAllByRole("cell")[1]?.textContent).toBe("34.43");
    const onScreen = within(screen.getByTestId("print-screen"));
    expect(onScreen.getByText("Scale length")).toBeTruthy();
    expect(onScreen.getByText("650.0 mm")).toBeTruthy();
    expect(onScreen.getByText("Classical #1 · Classical")).toBeTruthy();
  });
});

describe("Templates", () => {
  it("draws the bout widths and the saddle on the body", () => {
    renderPage();
    const body = screen.getByTestId("body-template");
    expect(body.querySelectorAll('[data-part="station"]')).toHaveLength(3);
    expect(within(body).getByText("Lower bout 381.0 mm")).toBeTruthy();
    expect(within(body).getByText("Centreline")).toBeTruthy();
    expect(body.querySelector('[data-part="outline"]')).toBeTruthy();
    expect(body.getAttribute("viewBox")).toBe("-200.5 -10 401 512");
  });

  it("draws a traced bridge's outline on the body (traced-bridge)", () => {
    const design = stored("steel_string", "orchestra");
    renderPage({
      ...design,
      shapes: {
        ...design.shapes,
        bridgeShape: "traced",
        bridgeOutline: {
          width: 160,
          depth: 30,
          points: [
            [0, 0],
            [1, 0],
            [1, 0.5],
            [0.5, 0.6],
            [0, 1],
          ],
        },
      },
    });
    const bridge = screen.getByTestId("body-template").querySelector('[data-part="bridge"]');
    expect(bridge?.tagName.toLowerCase()).toBe("polygon");
    expect(bridge?.getAttribute("points")?.split(" ")).toHaveLength(8);
  });

  it("draws a half body clipped at the centreline", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("radio", { name: "Half" }));
    const body = screen.getByTestId("body-template");
    expect(within(body).getByText("Centreline: flip here")).toBeTruthy();
    expect(body.querySelector("clipPath rect")?.getAttribute("x")).toBe("0");
  });

  it("numbers every fret of the neck", () => {
    renderPage();
    const neck = screen.getByTestId("neck-template");
    const frets = neck.querySelectorAll('[data-part="fret"]');
    expect(frets).toHaveLength(20);
    expect(within(neck).getByText("20")).toBeTruthy();
    expect(within(neck).getByText("Body")).toBeTruthy();
  });
});

describe("Page Tiling and Printed Output", () => {
  it("tiles an orchestra body on 6 A4 pages and prints 12 sheets", () => {
    renderPage();
    expect(screen.getByTestId("body-pages").textContent).toBe("6 pages (3 × 2), A4 portrait");
    expect(screen.getByTestId("neck-pages").textContent).toBe("3 pages (1 × 3), A4 portrait");
    expect(sheets()).toHaveLength(12);
  });

  it("labels the pages and puts the calibration bar on each template's first sheet", () => {
    renderPage();
    const all = [...sheets()];
    const cover = all[1] as HTMLElement;
    expect(within(cover).getByTestId("page-count").textContent).toBe("6 pages (3 × 2)");
    expect(within(cover).getByTestId("calibration-bar").getAttribute("width")).toBe("101mm");
    const b1 = all[3] as HTMLElement;
    expect(within(b1).getByTestId("tile-label").textContent).toBe(
      "B1 · Page 2 of 6 · Body template · OM #1",
    );
    const svg = b1.querySelector("svg[data-tile]");
    expect(svg?.getAttribute("width")).toBe("190mm");
    expect(svg?.getAttribute("height")).toBe("277mm");
    expect(b1.querySelectorAll('[data-part="registration"]').length).toBeGreaterThan(0);
  });

  it("prints only the checked outputs, landscape tiles on the landscape page", async () => {
    const user = userEvent.setup();
    renderPage(stored("steel_string", "dreadnought"));
    await user.click(screen.getByRole("radio", { name: "Letter" }));
    await user.click(screen.getByRole("radio", { name: "Half" }));
    await user.click(screen.getByRole("checkbox", { name: "Fret table" }));
    await user.click(screen.getByRole("checkbox", { name: "Neck and headstock template" }));
    expect(screen.getByTestId("body-pages").textContent).toBe("3 pages (1 × 3), Letter landscape");
    const all = [...sheets()];
    expect(all).toHaveLength(4);
    expect(all.map((sheet) => sheet.getAttribute("data-sheet"))).toEqual([
      "portrait",
      "landscape",
      "landscape",
      "landscape",
    ]);
    expect((all[1] as HTMLElement).style.width).toBe("279.4mm");
  });

  it("sets the page size of the chosen paper", async () => {
    const user = userEvent.setup();
    const { container } = renderPage();
    await user.click(screen.getByRole("radio", { name: "Letter" }));
    const rules = container.ownerDocument.querySelector("style")?.textContent ?? "";
    expect(rules).toContain("@page { size: 215.9mm 279.4mm; margin: 0; }");
    expect(rules).toContain("@page gb-landscape { size: 279.4mm 215.9mm; margin: 0; }");
  });
});

describe("SVG Download", () => {
  it("names the file after the design, without refused characters", () => {
    expect(svgFileName("OM #1", "body")).toBe("OM #1 - body.svg");
    expect(svgFileName('A/B:C*?"<>|\\', "neck")).toBe("A-B-C------- - neck.svg");
  });

  it("saves the whole body at 1:1, in mm", async () => {
    const user = userEvent.setup();
    let saved: Blob | undefined;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      saved = blob;
      return "blob:template";
    });
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe("OM #1 - body.svg");
    });
    renderPage();
    const region = screen.getByRole("region", { name: "Body template" });
    await user.click(within(region).getByRole("button", { name: "Download SVG" }));
    expect(click).toHaveBeenCalledOnce();
    const text = (await saved?.text()) ?? "";
    expect(text).toContain('width="401mm"');
    expect(text).toContain('height="512mm"');
    expect(text).toContain('viewBox="-200.5 -10 401 512"');
    expect(text).toContain('color="black"');
    expect(text).not.toContain("class=");
  });
});

describe("Outputs Localization", () => {
  it("speaks French", () => {
    renderPage(stored("steel_string", "orchestra"), "fr");
    expect(screen.getByRole("heading", { level: 1, name: "Impression et gabarits" })).toBeTruthy();
    const b1 = sheets()[3] as HTMLElement;
    expect(within(b1).getByTestId("tile-label").textContent).toBe(
      "B1 · Page 2 sur 6 · Gabarit de caisse · OM #1",
    );
    expect(within(screen.getByTestId("body-template")).getByText("Hanches 381,0 mm")).toBeTruthy();
  });
});
