# Proposal

## Why

A design and a build have lived apart: the designer draws the guitar, the build tracks making it, and the wood calculator starts from a fixed 500 × 380 mm plate. Step 8, the last step of the designer roadmap (`openspec/changes/archive/2026-12-12-guitar-design-core/design.md`), joins them: "A build points to a design; the wood calculator and simulator read from it". The owner decided on 2026-12-12 that a build can point to one design.

## What Changes

- **A build points to one of its owner's designs, or to none.** The build's Overview view gains a "Design" section:
  - the linked design's name, which opens the designer;
  - its type, body shape and main figures, including the air volume and sound hole area that the simulator uses;
  - "Open in wood calculator";
  - for the owner, "Choose design" or "Change", and "Unlink".
  - It notes when the design's guitar type differs from the build's.
- **The server checks the link.** A build can point only to a design of its own owner. Deleting the design empties the link. An administrator cannot change it.
- **The wood calculator reads a design.** `/wood-properties?design=<id>` opens with the target plate set from the design: body length by lower bout width. A note names the design.
- **Body acoustics in `@gb/geometry`.** `bodyAcoustics` gives a design's air volume (outline area times mean depth) and its sound hole area. These are the simulator's V and A_h. The simulator page is still a placeholder, so the build shows them for now.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `guitar-builds`:
  - "Build Overview Tab" gains the Design section;
  - "Persisted Build Attributes" stores the design;
  - adds "Build Design" and "Build Design Rules".
- `wood-panel-properties`: adds "Plate Size from a Design".

## Impact

- **Database:** a migration adds `builds.design_id` (on delete set null), a trigger refusing a design of another owner, and the update grant. pgTAP tests cover it.
- **Packages:** `@gb/geometry` gains `bodyAcoustics`; `@gb/db` types gain the column.
- **App:**
  - the build's Design section and its dialog;
  - the wood calculator's `design` parameter;
  - messages in English and French.
- **Tests:** unit, component, pgTAP and end-to-end. The fake Supabase server stores and checks the link.
- **Out of scope:**
  - the simulator page itself, which is still a placeholder (`guitar-simulator`);
  - masses and stiffnesses from the design's woods;
  - several designs per build.
