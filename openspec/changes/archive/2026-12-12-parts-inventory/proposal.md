# Proposal

## Why

The owner asked to assemble a guitar "like a Lego model" from a parts inventory with photos. Step 3 of the designer roadmap (archived in `2026-12-12-guitar-design-core/design.md`) is that inventory: a catalogue of the wood and hardware a luthier has on the bench, each with photos, its dimensions and, for wood, the measured panel it was tested as. Step 4 applies these parts to the 3D model and checks that they fit, so the inventory has to record the species and sizes it will need.

## What Changes

- **A parts library at `/parts`,** under Tools, between Designs and Wood panels:
  - the user's parts, most recently changed first, each card with its cover photo, name, category, species and dimensions;
  - a category filter;
  - "New Part" asks for a name and a category, then opens the part.
- **A part page at `/parts/<id>`:**
  - name, category, species (for wood parts), length, width and thickness in mm, the number of pieces (a bookmatched top or back is two pieces), a linked wood panel (for wood parts) and notes;
  - explicit "Save", with the unsaved-changes guard of the designer;
  - up to 8 photos, added from files or the camera, viewed full size and deleted one by one;
  - "Delete Part", which also deletes its photos.
- **Fifteen categories:** seven wood categories (Top, Back, Sides, Neck, Fretboard, Bridge, Binding) and eight others (Tuners, Nut, Saddle, Bridge pins, Pickguard, Rosette, Strings, Other).
- **Nine species** for wood parts: Spruce, Cedar, Mahogany, Rosewood, Maple, Koa, Walnut, Ebony, Other wood.
- **Private photos.** Unlike step photos, part photos are not public. They live in a private Storage bucket and are shown through links signed for one hour.
- **Access rules on the server:**
  - only the owner reads, creates, changes or deletes a part and its photos; administrators have no access to other users' parts;
  - a part links only to one of its owner's own wood panels;
  - the server refuses out-of-range values, a species or panel on a non-wood part, more than 8 photos, and files that are not JPEG, PNG or WebP images up to 10 MB.
- **No stock quantities or prices,** as the owner decided on 2026-12-12.

## Capabilities

### New Capabilities

- `parts-inventory`: the parts library, the part page, categories and species, dimensions, the wood panel link, private photos, and who may read or change a part.

### Modified Capabilities

- `app-shell`: Tools gains Parts, at `/parts`, between Designs and Wood panels. This changes "Application Sections and URLs", "Desktop Sidebar" and "Tools Page".

## Impact

- **Database:** a new migration with `public.parts`, its value checks, the `updated_at` trigger, the owner-only policies and column grants, the private `part-photos` bucket and its Storage policies; pgTAP tests for every rule.
- **Packages:** `@gb/db` gains the table's types and the bucket name.
- **App:**
  - pages under `apps/web/src/app/(shell)/parts/`;
  - components under `apps/web/src/components/parts/`;
  - validation and queries under `apps/web/src/lib/parts/`;
  - the route gate and the navigation learn `/parts`;
  - new `parts.*` message keys in both catalogs.
- **Tests:** unit and component tests; the fake Supabase server learns the table, the private bucket, signed links and the listing the app needs, for end-to-end tests on desktop and phone viewports.
- **No new runtime dependency.**
- **Documentation:** `README.md` gains a Parts section.
