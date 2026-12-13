## Why

The 3D model always draws an ivoroid and black centre strip down a two-piece back. Not every back has one: the owner wants to build without it and see the model as built.

## What Changes

- A design can have no back centre strip: a "Back centre strip" switch under the Back choice in the designer's Woods section, on by default, so every design keeps its strip.
- With it off, the model's two-piece back is bookmatched without a strip, whether it shows the default wood, a species or a part's photo. A one-piece back never has one; the switch is then disabled and says so.
- The choice is saved with the design and shown wherever the model is: the designer, an administrator's read-only view, the story's photos and 3D viewer.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `design-woods`: adds Back Centre Strip.

## Impact

- Database: `guitar_designs.no_back_strip` (default false, owner write grants like `no_pickguard`); pgTAP test; generated types. `get_story_guitar` gives it with the design's other columns.
- App: `DesignTrim.noBackStrip` (`columns.ts`, `types.ts`, `story/guitar.ts`), `ModelTrim`, the stage's back material, `woods.ts` (strip as part of the material's key), `DesignWoods` switch, Designer state and save; messages en/fr; tests.
