# Proposal

## Why

A design is only useful in the workshop once it is on paper. Step 7 of the designer roadmap (`openspec/changes/archive/2026-12-12-guitar-design-core/design.md`) adds the outputs:
- a printable fret table;
- full-size (1:1) templates of the body and of the neck and headstock.

A luthier cuts a template from them, marks the frets and places the bridge. An ordinary printer must be able to make them: a body is larger than any home paper, so a template is split over pages that are taped together.

## What Changes

- **A print page** at `/designs/<id>/print`, opened from the designer's "More actions" menu with "Print and templates". It prints the stored design.
- **Options:**
  - Paper: A4 or Letter.
  - What to print: the fret table, the body template and the neck and headstock template.
  - The body template whole or as a half (the treble side, flipped on the centreline).
- **The fret table sheet**: the design's neck values and every fret's distance from the nut and from the previous fret, in mm with 2 decimals.
- **The templates:**
  - The body: outline, centreline, soundhole, bridge and saddle, the fretboard's end, and the bout and waist widths.
  - The neck: fretboard, nut, every fret with its number, headstock, centreline, and where the body's neck end crosses the fretboard.
  - Each is printed at 1:1 on as many pages as needed, with overlaps and registration crosses. A first sheet shows the page map and a 100 mm bar to check the printer's scale.
- **"Download SVG"** saves each template as one full-size SVG file, for a plotter, a print shop or a laser cutter.
- **Printing is always black on white**, whatever the theme, and without the app's navigation.

## Capabilities

### New Capabilities

- `design-outputs`: the print page, its options, the printable fret table, the body and neck templates, page tiling, SVG download and print styling.

### Modified Capabilities

- `guitar-design`: "Designer Page": the "More actions" menu gains "Print and templates", which a read-only designer also shows.

## Impact

- **Packages:** `@gb/geometry` gains `templates.ts`: `bodyTemplate`, `neckTemplate`, `tileSheets` and the paper sizes. `@gb/ui` tokens gain a print block that uses the light theme.
- **App:**
  - the route `/designs/[id]/print`;
  - the print components;
  - the designer's menu item;
  - print styles in the shell;
  - messages in English and French.
- **Database:** none. The page reads the design with the existing policies.
- **Tests:** geometry unit tests, component tests and end-to-end tests, including a PDF printed by the browser, whose page count is checked.
- **Out of scope:**
  - DXF or PDF files made by the app;
  - side, back or bracing templates;
  - neck profiles;
  - templates of parts from the inventory.
