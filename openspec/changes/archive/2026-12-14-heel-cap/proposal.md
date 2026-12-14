## Why

Seen from the nut, the model's Square heel flares out over its bottom 18 mm and reads as a trumpet. On the owner's guitar the heel's sides run straight down and flare out only just above its cap. That cap is a separate piece of ebony, 5 mm thick, which the designer cannot show.

## What Changes

- The Square heel's foot flares out 3.5 mm on each side over the 10 mm just above the cap, instead of 6 mm over the bottom 18 mm. The cap's 5 mm keep the flared width with straight sides.
- A new "Heel cap" input in the Neck group: None or one of the eight veneer species, None by default. With a species, the heel's bottom 5 mm show that species on the 3D model.
- A new `heel_cap` column, checked by the database, saved with the design and copied by "Duplicate".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `neck-details`: Heel on the Model (the Square heel's flare), and a new Heel Cap requirement.

## Impact

- Migration `20261226120000_heel_cap.sql`, pgTAP test, `packages/db` types.
- `packages/geometry`: `NeckDetails.heelCap`, the heel's flare and cap band.
- `apps/web`: columns, the neck form, the Neck group's fields, the 3D meshes and materials, messages in English and French, tests, the fake server and end-to-end tests.
