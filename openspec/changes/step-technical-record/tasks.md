# Tasks

## 1. Database

- [ ] 1.1 Migration: new version of `update_build_step`, from the one in `20261104120000_spectrum_record_checks.sql`, that keeps `record` and adds the four record changes with their limits. Verify with pgTAP tests for each change, each limit, removal of an empty record, unchanged existing entries, and refusal for another user, an administrator and an anonymous visitor (`pnpm test:db`)
- [ ] 1.2 pgTAP tests that `get_build_story` returns no part of a record, for a completed and an incomplete step, and that a record alone neither adds a timeline step nor prepares an announcement (`pnpm test:db`)
- [ ] 1.3 `StepEntry` and `StepChange` types in `packages/db`; verify with `pnpm check`

## 2. Suggested values

- [ ] 2.1 `recordFields.ts` with the fields and the values per step, and labels and units in `en` and `fr`; verify with a unit test that compares fields, labels, units and every step with the spec

## 3. Step state

- [ ] 3.1 Lenient reading of `record` and applying the four changes locally; verify with unit tests, including malformed records and entries without one
- [ ] 3.2 Drafts per field in `StepStore`; verify that the existing notes tests still pass, with new tests for several fields typed quickly, leaving at once, and a failed save
- [ ] 3.3 Reading typed numbers with a comma or a point and showing them per language; verify with unit tests

## 4. Step screen

- [ ] 4.1 "Technical record" section with suggested values and remarks; verify with component tests for entry, clearing, "Enter a number", a step without suggested values, and both languages
- [ ] 4.2 Other values: add, edit and delete dialog, and the limit of 50; verify with component tests
- [ ] 4.3 Read-only view for administrators; verify with component tests

## 5. Integration

- [ ] 5.1 End-to-end test: record values on a phone viewport, leave at once, reload, and check that the shared story shows none of them (`pnpm test:e2e`)
- [ ] 5.2 Look at the section on a phone and a desktop, in both themes and languages, and run `pnpm check`
