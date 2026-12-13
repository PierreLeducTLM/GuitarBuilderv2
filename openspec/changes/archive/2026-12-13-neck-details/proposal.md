## Why

The owner asked on 2026-12-13 to adjust the neck heel's shape, to add a volute behind the nut, and to choose wood veneers for the headstock's face and back. Today the 3D model has one fixed rounded heel, no volute, a rosewood face veneer and no back veneer. The owner chose:
- **Heel:** a style (Rounded, Pointed, Square) plus its sizes in mm.
- **Volute:** on or off, plus its length in mm.
- **Veneers:** a species chosen from a list, not from the parts inventory.

## What Changes

- **Neck group.** New inputs:
  - "Heel style": Rounded (the current heel), Pointed or Square.
  - "Heel length", from 40 to 120 mm, 80 by default.
  - "Heel gap above the back", from 0 to 40 mm, 2 by default.
  - "Volute", off by default, and its "Volute length", from 20 to 80 mm, 45 by default.
- **Headstock group.** New inputs:
  - "Face veneer": Default (the current rosewood face) or one of the eight species.
  - "Back veneer": None or one of the eight species.
- **3D model.** The heel follows its style and sizes. A volute shows behind the nut when it is on. The veneers show on the headstock's face and back.
- **Saving.** The new values are saved with the design like the other inputs, copied by "Duplicate" and checked by the database.

## Capabilities

### New Capabilities

- `neck-details`: the heel's style and sizes, the volute and the headstock veneers, their inputs, storage and look on the 3D model.

### Modified Capabilities

None.

## Impact

- **Database:** a migration adds seven columns to `guitar_designs` with their checks, defaults and grants. pgTAP tests.
- **`@gb/geometry`:** `Design` gets optional heel and volute settings; `guitarModel` shapes the neck from them. Unit tests.
- **Web app:**
  - the design columns, types and form state; the Neck and Headstock groups; saving, the dirty check and "Duplicate";
  - the 3D view's heel, volute and veneer meshes and materials;
  - messages in English and French;
  - unit, component and end-to-end tests, the fake Supabase server and a review capture.
