# Proposal

## Why

The owner wants to design a guitar in the app before building it: choose a body shape, adjust its dimensions, set the scale length, and later see it in 3D with the woods from an inventory. Builds lost their model name, width and length on 2026-11-01, so nothing in the app describes the instrument itself. This change is the first of eight (the roadmap is in design.md). It delivers the exact flat geometry that every later step is generated from, and a usable designer on its own.

## What Changes

- **A designs library at `/designs`,** under Tools:
  - the user's designs, most recently changed first, each with a small drawing of its outline;
  - "New Design" asks for a name, a guitar type and a body shape;
  - rename, duplicate and delete.
- **Three built-in body shapes:** Classical, Orchestra and Dreadnought. They are generic shapes with generic names, not copies of any maker's model. Each brings default dimensions and its own curve.
- **A designer at `/designs/<id>`:**
  - body: length, the three widths (upper bout, waist, lower bout) and where each sits along the body. Changing one width leaves the other two unchanged, and the outline meets the typed dimensions exactly;
  - soundhole: diameter and position;
  - neck: scale length, the fret where the neck joins the body (12, 13 or 14), fret count, nut width and fretboard width at the 12th fret;
  - bridge: saddle compensation on the treble and bass sides, and string spacing at the saddle;
  - headstock: length and width of a plain paddle;
  - explicit "Save", with a warning before unsaved changes are lost.
- **A live plan drawing:** the front view, redrawn as the user types. It shows the outline, centreline, soundhole, fretboard and frets, nut, bridge, saddle line and headstock.
- **Exact derived numbers:**
  - every fret's distance from the nut;
  - where the saddle lands on the body;
  - outline area and the length of each side;
  - overall length;
  - the gap between the fretboard and the soundhole.
- **Design warnings** when the numbers put a part in an impossible place, for example the bridge above the waist or the fretboard over the soundhole. Warnings never block saving.
- **Access rules on the server:**
  - only the owner creates, changes or deletes a design;
  - an administrator reads any design but changes none;
  - the server refuses out-of-range values.
- **Deferred to later changes** (see the roadmap in design.md):
  - the 3D model;
  - the parts inventory and wood photos;
  - tracing a photographed sketch;
  - a choice of headstock and bridge shapes;
  - body depth;
  - printable templates;
  - linking a build to a design.

## Capabilities

### New Capabilities

- `guitar-design`: the designs library, the built-in body shapes, the designer's inputs and their validation, the plan drawing, the derived numbers and warnings, and who may read or change a design.

### Modified Capabilities

- `app-shell`: Tools gains Designs, at `/designs`, as its first tool. This changes "Application Sections and URLs", "Navigation Entry Presentation", "Desktop Sidebar" and "Tools Page".

## Impact

- **Database:** a new migration with `public.guitar_designs`, its value checks, the `updated_at` trigger, the row-level security policies and column grants; pgTAP tests for every rule.
- **Packages:**
  - a new `packages/geometry` (`@gb/geometry`, pure TypeScript, no DOM) for the outline, fret, saddle and readout math and the built-in shapes;
  - `@gb/db` gains the table's types.
- **App:**
  - pages under `apps/web/src/app/(shell)/designs/`;
  - components under `apps/web/src/components/designs/`;
  - validation and queries under `apps/web/src/lib/designs/`;
  - the route gate (`apps/web/src/lib/routes.ts`) and the navigation learn `/designs`;
  - new `designs.*` message keys in both catalogs.
- **No new runtime dependency.** The plan is SVG drawn with the existing tokens.
- **Tests:**
  - geometry unit tests on the spec's worked examples;
  - the fake Supabase server learns the table, for end-to-end tests on desktop and phone viewports.
- **Documentation:** `README.md` and `CLAUDE.md` list the new package and capability.
- **Later changes build on this one:** the 3D view generates its meshes from this geometry; the sketch capture writes its outline into the same design; the outputs print these numbers.
