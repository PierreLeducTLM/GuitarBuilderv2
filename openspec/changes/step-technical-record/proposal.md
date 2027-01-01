# Proposal

## Why

The owner wants the app to write a technical summary of a finished guitar with AI later (2027-01-01). A step can only hold free-form notes today. Notes are shown to clients in the public build story, and numbers typed in prose are easily forgotten or ambiguous. The details must be recorded at the bench, while the build is under way, or they are lost.

## What Changes

- Each step screen gains a "Technical record" section, separate from Notes, with three parts:
  - **suggested values** chosen for that step, with a fixed unit (for example thickness at the centre in mm on "Plane to thickness cut outline"). All are optional, and steps with nothing useful to record have none;
  - **other values** that the builder adds: a name, a value and a unit;
  - **remarks**: free text on what was done differently, what went wrong, and why.
- The record saves automatically, like notes.
- The record is private: it never reaches the public story, and a step that has only a record does not appear there.
- Notes do not change and stay the text for clients.

Out of scope: the AI summary itself, which is the next change and will read these records with the linked design, the measurements and the notes; prefilling values from the design; exporting records; choosing one's own suggested values.

## Capabilities

### New Capabilities

- `step-technical-record`: the private technical record of a build step: its suggested values per step, other values, remarks, saving, storage and access.

### Modified Capabilities

- `build-sequence`: Step Screen and Step State Persistence include the technical record; Hidden Step Data keeps it.
- `build-story-sharing`: Story Hidden Information and Anonymous Story Access exclude the technical record.

## Impact

- `supabase/migrations`: a new version of `update_build_step`; pgTAP tests. No new table, and stored data is not converted.
- `packages/db`: step entry and step change types.
- `apps/web`: a catalogue of suggested values, the step state and step store, the step screen, messages in English and French.
- No new dependency, environment variable or outside service.
