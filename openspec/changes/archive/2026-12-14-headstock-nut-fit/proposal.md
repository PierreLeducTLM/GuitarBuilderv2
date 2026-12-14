## Why

A traced headstock keeps the width its photo had at the nut. When that photo's neck is wider or narrower than the design's nut, the headstock's lower end does not match the nut: it steps out or in from the neck on the plan and the 3D model. The owner wants the headstock's lower part to follow the nut width automatically.

## What Changes

- A traced headstock is fitted to the nut: the difference between the nut's half width and the outline's first point is added to the outline, fading linearly to nothing 25 mm from the nut (the paddle's flare). Beyond 25 mm the traced shape is unchanged. The stored outline does not change, so a new nut width refits it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `guitar-design`: Bridge and Headstock Shapes (the traced headstock at the nut).

## Impact

- `packages/geometry/src/neck.ts` (`headstock`, `headstockHalfWidth`, so the plan, the 3D model and tuner places); tests; README.
