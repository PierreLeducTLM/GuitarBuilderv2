# Proposal

## Why

The owner wants to assemble a guitar "like a Lego model" from the parts on the bench. Step 3 gave each part a category, a species, its sizes and the number of pieces. Step 4 of the designer roadmap (`openspec/changes/archive/2026-12-12-guitar-design-core/design.md`) puts those parts on the design: the 3D model shows the woods the luthier really has, and the designer says whether each piece is big enough for the design.

## What Changes

- **A "Woods" section in the designer,** below the inputs, with seven choices that match the seven wood categories: Top, Back, Sides, Neck, Fretboard, Bridge and Binding.
  - Each choice offers "Default" and the owner's parts of that category.
  - The choices are saved with "Save", count as unsaved changes, and are copied by "Duplicate".
- **The 3D model shows the chosen woods.** A chosen part's species replaces the default wood of that part of the model. A two-piece top or back is bookmatched, and a one-piece one is not. "Other wood", or no species, keeps the default.
- **Four new wood finishes:** cedar, maple, koa and walnut, added to the `finish` tokens next to spruce, rosewood, mahogany and ebony.
- **A fit check for each chosen part,** against the size the design needs:
  - for example "Needs 492 × 190.5 × 2.5 mm" for an Orchestra top in two pieces;
  - "Fits", or the dimension that is too small, such as "Too short: 480 mm, needs 492 mm";
  - or the dimension that was not measured.
- **Access rules on the server:**
  - a design can only use its owner's parts, each in its own category;
  - deleting a part, or moving it to another category, removes it from the designs that use it.

## Capabilities

### New Capabilities

- `design-woods`: the Woods section, the parts each slot accepts, the sizes a design needs, the fit check, saving and duplicating the choices, and the server rules.

### Modified Capabilities

- `guitar-3d-view`: "Default Finish" now applies to the parts without a chosen wood. The species of a chosen part replaces it.

## Impact

- **Database:**
  - a migration adds seven nullable part columns to `public.guitar_designs`;
  - a trigger checks that each part belongs to the design's owner and to the right category;
  - a trigger on `public.parts` clears a part that changes category;
  - pgTAP tests for each rule.
- **Packages:**
  - `@gb/geometry` gains the wood slots and the sizes a design needs, with tests against the worked examples;
  - `@gb/ui` gains four finish tokens;
  - `@gb/db` gains the new column types.
- **App:**
  - the designer page also loads the owner's wood parts;
  - the designer gains the Woods section;
  - the 3D stage applies a material for each chosen species;
  - new messages in English and French.
- **Tests:**
  - unit tests (sizes, fit check, species textures);
  - component tests;
  - end-to-end tests on desktop and phone;
  - the fake Supabase server learns the new columns and rules.
- **Out of scope:**
  - hardware (tuners, nut, saddle, pins, pickguard, rosette, strings) on the model;
  - showing a part's photos on the model;
  - marking a part as used, or reserved, by a design.
