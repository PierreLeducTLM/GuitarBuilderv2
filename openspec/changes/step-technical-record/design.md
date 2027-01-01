# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- Step state is one JSON list on `builds.sequence_state`, written only by `update_build_step`, one change at a time under a row lock. Its current version is in `20261104120000_spectrum_record_checks.sql`.
- That function rebuilds each entry from the fields it knows, so an unknown field is dropped at the next change.
- `get_build_story` picks the story's fields by name, and `story_step_keys` decides which steps are documented from notes, photos and measurements. Neither passes on a new field.
- `StepStore` delays saving only for notes, with one draft per step.

## Goals / Non-Goals

**Goals:** facts that a later summary can quote exactly, with their unit; no loss when typing in several fields or on two devices; privacy that does not depend on the screen.

**Non-Goals:** the summary's prompt or storage; comparing values between builds.

## Decisions

### 1. An optional `record` in the step's entry

```
record: {
  values:  { <field key>: number | text },
  others:  [ { id, name, value, unit } ],
  remarks: text
}
```

It gains the existing ownership rule, row lock, hidden-step behaviour and deletion with the build. `record` is absent until something is recorded, and again once everything is removed, so existing entries and their tests keep their shape.

*Alternative:* a table with one row per value. Rejected: it needs its own policies, loading and save queue, and nothing queries values across builds yet.

### 2. One change per value

`update_build_step` gains `set_record_value {field, value | null}`, `put_record_other {other}` (adds, or replaces the one with the same id in place), `remove_record_other {id}` and `set_record_remarks {remarks}`. Sending the whole record would let two devices overwrite each other.

### 3. The list of suggested values lives in the app

`apps/web/src/lib/sequence/recordFields.ts` holds fields and steps, labels are in the message catalogs, and a unit test compares both with the spec, as `template.test.ts` does for the steps. The server checks the key's format, types and limits, not whether the step suggests the field, as it already does for step keys. Changing the list therefore needs no migration.

Keys are permanent: a field whose unit or meaning must change gets a new key. A field withdrawn from a step stays defined, and its stored value is still shown there, so nothing recorded disappears.

### 4. Numbers as numbers, other values as text

Suggested numbers are stored as JSON numbers, so the next change can put them in a table without interpreting prose. Other values are text, because "0.10–0.15" or "two turns" are legitimate there.

No plausible range is enforced per field. A wrong limit would block a real measurement at the bench.

### 5. Drafts per field in the store

`StepStore` drafts become keyed by step and field (notes, remarks, one per suggested value), with the same delay, flush and failure rules. `flushNotes` becomes `flushDrafts`. Text that is not a number never becomes a draft; the field keeps it locally with its message.

### 6. Privacy is tested, not only assumed

The story functions need no change. pgTAP tests pin that no part of `record` is in `get_build_story`, and that a record alone neither documents a step nor prepares an announcement.

## Risks / Trade-offs

- [The app is deployed before the migration] → saving a record fails with "Failed to save changes" and nothing is lost. Apply the migration first.
- [The function is rolled back after records exist] → the older version drops a step's record at its next change. Roll back the app only.
- [Longer step screen on a phone] → suggested values sit two to a row where they fit, and no step suggests more than six.
- [Owners type private details in Notes out of habit] → the section says that it is private.
- [Administrators can read records] → same read-only access as for the rest of a build; stated in the spec.

## Migration Plan

1. Apply the migration, which replaces `update_build_step` and converts no data.
2. Deploy the app.
