## Why

Seen from the back, the model's volute reads as a dome: a rounded hump on the headstock's back, and the back veneer ends in a nearly straight edge across it. On the owner's guitar it reads as a smile: the ridge spans the neck's back, and the ebony over it ends in a curve that is lowest at the centre and rises towards both sides.

## What Changes

- Behind the nut, the volute's centre blends into the headstock's back over 40 % of the distance its sides take, so its end on the headstock is a smile rather than a dome.
- The neck's back is nearly flat at the crest (85 %), so the ridge spans the neck's width.
- The back veneer over the volute covers it nearly to the neck's edges and ends in a smile: at the crest at the centre, 8 mm behind it at the sides.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `neck-details`: Volute on the Model, Headstock Veneers on the Model.

## Impact

- `packages/geometry`: `voluteWeight` across the section, `VOLUTE_SMILE`, `VOLUTE_CREST_FLAT`, `NeckSection.sideDepth`; tests.
- `apps/web`: `neckPoint` and the volute's veneer tab; mesh tests; README.
