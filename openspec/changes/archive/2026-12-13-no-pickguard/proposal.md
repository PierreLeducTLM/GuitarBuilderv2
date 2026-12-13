## Why

The owner asked on 2026-12-13 to "make sure the pickguard can be removed completely". Today the Pickguard choice offers only "Default" or one of the owner's Pickguard parts, so the 3D model always shows a pickguard. Many guitars have none: classical guitars and many steel-string ones.

## What Changes

- **"None" for the pickguard.** The Pickguard choice in "Rosette and pickguard" offers "None" after "Default". The choice is offered even when the owner has no Pickguard parts.
- **The model without a pickguard.** With "None", the 3D model shows no pickguard. The pickguard position inputs and the pickguard warnings do not apply.
- **Saved with the design.** "None" is saved with "Save", copied by "Duplicate", counts as an unsaved change, and shows on read-only views of the design.
- **Server rule.** A design cannot have both "None" and a pickguard part; the database refuses it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `design-trim`: adds the "None" pickguard choice.

## Impact

- **Database:** a migration adds `guitar_designs.no_pickguard` (boolean, default false), a check that it is not set with a pickguard part, and the insert and update grants. pgTAP tests.
- **`@gb/geometry`:** `guitarModel` takes `noPickguard` and then has no pickguard outline.
- **Web app:** the design columns and types, the "Rosette and pickguard" group, the designer's state, saving and dirty check, the 3D stage, messages in English and French, unit, component and end-to-end tests, and the fake Supabase server.
