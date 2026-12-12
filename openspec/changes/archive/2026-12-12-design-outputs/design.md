# Design

## Context

This is step 7 of the designer roadmap (`openspec/changes/archive/2026-12-12-guitar-design-core/design.md`): "Printable fret table and 1:1 templates".

The geometry already exists in `@gb/geometry`, in mm:
- the outline;
- frets, fretboard and nut;
- the bridge, its shape and the saddle;
- the headstock.

The plan drawing (`PlanDrawing`) draws it scaled to the screen. The designer already shows a fret table (`FretTable`). The owner is not available for this change, so the decisions that would normally be theirs are listed under "Decided without the owner".

## Goals / Non-Goals

**Goals:**
- Templates a luthier can print on a home printer and trust to the millimetre.
- The same numbers as the designer: one geometry implementation.
- No server work: the page reads the design with the existing access rules.

**Non-Goals:**
- Generating PDF or DXF files in the app. The browser's print dialog already saves a PDF.
- Templates for sides, back, bracing, neck profile or inventory parts.

## Decisions

### 1. A print page, printed by the browser

`/designs/<id>/print` is a page of the shell. On screen it shows the options, the fret table and a preview of each template with its page count. In print it shows only the sheets. Each sheet is an element of exactly the paper's size: `@page { margin: 0 }`, and the sheet pads itself by the 10 mm margin.

Named pages (`@page gb-portrait`, `@page gb-landscape`) give each template its orientation. The browser's dialog then prints, or saves a PDF.

Why not a PDF library? It would duplicate the drawing code and add weight. The browser prints SVG in mm exactly when the scale is 100 %.

### 2. Sizes in mm, so 1:1 is exact

Each printed page is an `<svg>` with `width` and `height` in mm, and a `viewBox` that is the page's printable area in drawing coordinates, also in mm. One drawing unit is then one millimetre on paper.

The first sheet of each template carries a 100 mm bar and the instruction to print at "Actual size" or "100 %", so the scale can be checked with a ruler before cutting.

### 3. Tiling

`tileSheets(box, paper)` covers the template's box (its drawing plus 10 mm all round) with pages:
- **Printable area:** the paper less a 10 mm margin on every side.
- **Overlap:** neighbouring pages overlap by 10 mm. The pages are centred on the drawing.
- **Orientation:** the one that needs fewer pages, portrait on a tie.
- **Labels:** pages are labelled by column letter and row number ("A1", "B1", …) and numbered row by row.
- **Registration crosses** sit in the middle of each overlap: on each row's or column's centre line, and where two overlaps cross. Each cross prints on every page it falls on, so neighbours are aligned by laying one cross over the other.

Worked example: an orchestra-defaults steel-string body is 401 × 512 mm with its padding. On A4 portrait it takes 3 columns by 2 rows: 6 pages.

### 4. What the templates hold

**Body:**
- the outline;
- the centreline;
- the soundhole;
- the bridge, with its shape's corners and ridges, and the saddle line;
- the part of the fretboard over the body;
- dashed lines across the upper bout, waist and lower bout, labelled with their widths.

A half template keeps only the treble side, x ≥ 0. Its edge is the centreline, labelled to flip there.

**Neck:**
- the fretboard;
- the nut;
- every fret, numbered on the bass side;
- the headstock;
- the centreline;
- a dashed line labelled "Body" where the body's neck end crosses the fretboard.

### 5. Print in the light theme

The tokens gain an `@media print` block that sets the light theme's values whatever `data-theme` says. The drawing uses `currentColor` in the ink colour, so templates are black lines on white paper.

The shell hides the sidebar, the tab bar and its padding in print. The print page hides its own controls.

### 6. SVG download

"Download SVG" serialises one full-size SVG per template:
- its `width` and `height` are in mm;
- the drawing has no page tiling;
- the lines are black;
- it has no CSS variables.

The file is named "<design name> - body.svg" or "<design name> - neck.svg", with characters that file systems refuse replaced by "-".

## Decided without the owner

- **Papers:** A4 and Letter. The default is Letter when the browser's language region is US, CA, MX, CL, CO, PH, VE or PR, and A4 otherwise. The choice is remembered on the device.
- **Margins:**
  - 10 mm margin;
  - 10 mm overlap;
  - 10 mm padding round each template;
  - a 100 mm calibration bar.
- **A half body template** is offered because many luthiers cut a half template and flip it. Whole is the default.
- **The page prints the stored design.** With unsaved changes, the designer asks first with the usual "Discard changes?" dialog.
- **An administrator** can open the print page of a design they can see, read-only, like the designer.
- **Fret numbers** are printed on every fret, on the bass side.

## Risks / Trade-offs

- **[The printer scales the page ("Fit to page")]** The template is then not 1:1. → The first sheet states the setting and carries the 100 mm bar to check.
- **[Named pages are not supported (old browsers)]** Orientation falls back to the paper's default. Pages then may cut a landscape tile. → Chromium, Firefox and Safari support them; the e2e test prints a PDF in Chromium and checks the page count.
- **[A printer cannot print within its margin]** 10 mm is wider than common home printers' unprintable edge (3 to 5 mm).
