## Why

The owner compared the 3D model with their own guitar. The model's heel is a sloped hump and its volute a rounded dome. On their guitar the heel leaves the neck's back in a concave curve and drops nearly straight to its cap, with flat sides that flare out just above the cap; the volute rises from the shaft in a concave curve to a crest under the nut, and the headstock's back veneer runs over it and ends at that crest.

## What Changes

- The heel's side profile becomes a concave fillet from the neck's back into a near-vertical face down to the cap, for every style. The styles differ in plan: Rounded has a rounded face narrowing slightly to the cap, Pointed narrows to a point at its cap, Square has a flat face with rounded corners, flat sides and a foot that flares out above the cap.
- The heel's cap is the heel's flat bottom, facing the back.
- The volute rises from the shaft in a concave curve to a crest at the nut and blends from the crest into the headstock's back.
- With a back veneer and a volute, the veneer covers the volute up to its crest.
- No new setting, column or message: the existing heel style, heel length, heel gap, volute and back veneer drive the new shapes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `neck-details`: Heel on the Model, Volute on the Model and Headstock Veneers on the Model change their shapes.

## Impact

- `packages/geometry`: the heel's profile and surface (new `heel.ts`), the volute's profile in `neck-details.ts` and `model.ts`.
- `apps/web/src/lib/designs/model3d/geometry.ts`: the neck, heel, cap and veneer meshes.
- Tests, the neck look captures and the README.
