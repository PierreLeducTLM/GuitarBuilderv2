## Context

The heel is a sweep along its profile (archive `2026-12-14-neck-shape-from-photos`). Its last section is horizontal, at the cap's depth. The Square style widened its sections by 6 mm × (1 − h/18)², h being the height above the cap, so the widening began 18 mm up and grew over the whole foot.

## Decisions

### 1. A cap band of 5 mm

`heelSurface` always places a section exactly 5 mm above the bottom (`HEEL_CAP_THICKNESS`) and returns its index, `capRow`. The sections below it are the cap band. The Square flare is full width through the band, so the cap's sides are straight, and above it the flare is 3.5 mm × (1 − h′/10)², h′ being the height above the cap's top. That is a tight concave fillet into a cap slightly wider than the heel, as on the owner's guitar.

### 2. The cap is its own part

A new part, `heelCapVeneer`, holds the cap band, the side panels below the band's top and the bottom face, when the design has a heel cap. Without one, those stay in `neck` and `heelCap` as before. The stage gives `heelCapVeneer` the species' veneer material, like the headstock veneers, whatever the Neck part's species.

### 3. The same species list

The heel cap takes the eight veneer species (`VENEER_SPECIES`), so the database check, the select's options and the French names are those of the veneers.

## Risks / Trade-offs

- With a large gap and a short heel, the face can be shorter than 5 mm. The band then starts on the fillet, at the first section 5 mm or less above the bottom.
