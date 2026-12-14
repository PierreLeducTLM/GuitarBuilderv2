## Context

The heel-cap change kept a 3.5 mm flare above the Square heel's cap. The owner wants none.

## Goals / Non-Goals

**Goals:** straight Square sides down to the cap. **Non-Goals:** any change to Rounded, Pointed, the fillet or the heel cap.

## Decisions

- Remove the flare rather than set it to zero: no style uses it, so `heelFlare`, `HEEL_FLARE_HEIGHT` and the `flare` field go. The face keeps its finer sampling near the cap, which the cap band needs.

## Risks / Trade-offs

- None: the heel only gets narrower at its foot, still as wide as the neck at the body.
