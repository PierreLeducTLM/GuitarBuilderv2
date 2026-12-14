## Why

The owner does not want the Square heel to flare at all: its sides should run straight down to the cap, as on their guitar.

## What Changes

- The Square heel has no flare: its flat sides keep the neck's width at the body all the way down to its cap, the heel cap included.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `neck-details`: Heel on the Model (the Square heel's sides).

## Impact

- `packages/geometry/src/heel.ts`: the flare is removed (`heelFlare`, `HEEL_FLARE_HEIGHT` and the styles' `flare`), with its tests.
- `apps/web`: the mesh test's width comparison, README.
