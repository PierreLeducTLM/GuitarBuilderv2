# Tasks

## 1. Look references

- [x] 1.1 Move the prototype stills (WebP) and the prototype page from this change's `look/` folder to `docs/design/guitar-3d-look/`, with a `README.md`.
  - Stills: Orchestra in three-quarter, front, side, back, headstock and bridge views; Dreadnought in three-quarter and side; the reflection-line checks.
  - The README lists each file and its view, the date and the owner's approval, and says the prototype is reference only.
  - Verify the folder is under 3 MB and every image named in the README exists.

## 2. Body depth

- [x] 2.1 In `@gb/geometry`, add the depths (design decision 1):
  - `depthNeck` and `depthTail` on the three shapes;
  - the two fields in `DESIGN_FIELDS` (Body group);
  - their `LIMITS` (60–130, 70–140);
  - the rule "Depth at tail must be at least the depth at the neck end" in `validateDesign`.
  - Verify unit tests on the Built-in Body Shapes depth values (95/100, 92/105, 100/124), each range at its bounds and just outside, and the rule at equal and smaller tail depths. Also verify that Body Length Keeps Proportions leaves the depths unchanged.
- [x] 2.2 Write the migration that adds `depth_neck_mm` and `depth_tail_mm` (nullable, backfilled by `body_shape`, then `not null`), with the range checks, `guitar_designs_tail_at_least_neck` and the insert and update grants.
  - Regenerate `packages/db/src/database.types.ts`.
  - Extend `migrationBounds.ts` and the limits comparison test.
  - Verify the pgTAP schema and access tests:
    - the bounds and just outside them, `NaN`;
    - the tail-at-least-neck check;
    - the backfill of one row per shape created before the migration;
    - the grants (both columns insertable and updatable by the owner, the owner and the guitar type still not);
  - then `pnpm test:db`, `pnpm --filter @gb/db test` and `limits.test.ts`.
- [x] 2.3 Add the two depth inputs to the Body group in `apps/web`: `FIELD_COLUMNS`, the form strings, save, create defaults, duplicate, and the fake Supabase server used by the end-to-end tests.
  - Add the `en` and `fr` messages: "Depth at neck end", "Depth at tail", "Profondeur côté manche", "Profondeur en bas de caisse", and the rule message in both languages.
  - Verify component tests:
    - the fields, their unit and range messages, and the rule message;
    - French labels;
    - read-only for administrators;
    - the depths replaced by "Change Body Shape" (100 and 124 for Dreadnought);
    - the plan and readouts unchanged by a depth change.
  - Extend `designs.spec.ts` with saving a depth and reloading it.

## 3. Model description in `@gb/geometry`

- [x] 3.1 Add `model.ts` with `guitarModel(design)` (design decision 2): `depthAt`, `backZ`, the closed outline polyline, and the 2D profiles of the soundhole, rosette, pickguard, fretboard, nut, bridge footprint and headstock paddle. Verify unit tests:
  - the Orchestra parts scenario: outline widths at 95, 188 and 352; soundhole 100 at 146; nut face at −357.8; saddle ends; bridge from 277.4 to 312.4 and ±76; fretboard end 92.2;
  - the depth 97.0 at 188;
  - the back rise of 4 mm at the centre and 0 at the edge;
  - polyline points on the outline within 0.01 mm.
- [x] 3.2 Add the placements:
  - frets (y = d(n), half-width), dots (the Construction scenario's positions, double at 12);
  - the headstock pivot, 14° tilt and 14 mm thickness, and the six tuner positions;
  - the neck sections (21 mm at the nut to 24 mm at the body, fretboard included, with the heel);
  - the six string paths, with the lowest string on the bass side ending at the bass post nearest the nut.

  Verify unit tests:
  - fret 12 at 322.60 for a 645.2 scale;
  - the dot list for 20 frets;
  - the headstock outline measured along the tilted face (44.5 at the nut, 76 from 25 to 175);
  - neck thickness at both ends;
  - the strings evenly spaced along the saddle line and ending at the expected posts.
- [x] 3.3 Add the outline tangent check (Reflection Lines Check). Verify unit tests:
  - for the three built-in shapes, the direction is equal on both sides of U, W and B, and square to the centreline at N and T;
  - a deliberately broken curve fails the check.
- [x] 3.4 Run `pnpm --filter @gb/geometry mutation` and add tests for surviving mutants in `model.ts`. Verify no mutant survives in `depthAt`, `backZ`, the fret and string placements and the tangent check, or each survivor is marked equivalent with a reason.

## 4. Finish tokens

- [x] 4.1 Add a `finish` token group to `@gb/ui`: the base and grain colours of spruce, rosewood, mahogany, ebony, bone, ivoroid, purfling and tortoise, and the colours of nickel, chrome, bronze, steel and abalone. Take the values from the prototype and tune them against the references. Verify a token test lists every material, and `pnpm check` finds no raw colour in `apps/web`.

## 5. Meshes and materials in `apps/web`

- [x] 5.1 Add `three` and `@types/three` to `apps/web`, pinned to their current releases. Verify `pnpm install` and `pnpm --filter web typecheck` pass and the designer route's first-load JavaScript does not grow (`pnpm build` output before and after). Done: three.js stays out of the first load (a separate 151 kB gzipped chunk); the first load grew 3.1 kB gzipped for the switch and the 3D view's wrapper (design decision 3).
- [x] 5.2 In `src/lib/designs/model3d/`, build the `BufferGeometry` of every part from `guitarModel`:
  - top with the soundhole;
  - sides in three bands (binding, rosewood, binding);
  - arched back;
  - binding and purfling rings;
  - rosette, pickguard;
  - fretboard, frets, dots, nut;
  - neck with heel;
  - headstock with face veneer and tuners;
  - bridge, saddle, pins, strings, strap button.

  Verify Vitest (Node, no WebGL):
  - the top's edge vertices within 0.01 mm of the outline;
  - the sides' lower edge at −depthAt(y);
  - fret meshes at d(n);
  - every geometry free of `NaN`;
  - a rebuild of the Orchestra defaults under 100 ms in the test environment (reported, not a hard fail on CI).
- [x] 5.3 Build the materials and lighting (design decision 4):
  - procedural canvas textures from the `finish` tokens, generated once;
  - clearcoat woods, metals, abalone;
  - the studio environment, spot key with shadows, fill and rim;
  - the striped mirror material for the reflection lines.

  Verify a unit test that every part maps to a material and every texture is created once across two rebuilds.

## 6. The 3D view in the designer

- [x] 6.1 Add the Plan / 3D switch above the drawing, kept in `?view=3d` with `history.replaceState`. Verify component tests:
  - the switch opens on Plan;
  - choosing 3D sets the parameter;
  - opening with `?view=3d` selects 3D;
  - unsaved changes and the "Unsaved changes" marker survive switching both ways;
  - the read-only designer offers the switch.
- [x] 6.2 Add the viewer client component, loaded with `React.lazy` after the first client render when 3D is chosen (design decisions 3 and 5):
  - "Loading 3D view...";
  - the WebGL check and "Your browser can't show the 3D view.";
  - the classical message;
  - context-loss handling;
  - rebuild on every valid design change with the camera kept;
  - "Fix input errors to update the 3D view" while invalid;
  - disposal on rebuild and unmount;
  - rendering on demand.

  Verify component tests with the viewer's renderer mocked: each message, the invalid marker, and disposal on unmount.
- [x] 6.3 Add the controls: the six preset views (opening on Three-quarter), "Reset view", "Reflection lines", orbit and zoom limits, arrow-key orbit, and no camera movement under reduced motion. Verify component tests:
  - the selected preset is marked;
  - Reset returns to Three-quarter;
  - the reflection toggle swaps only the body materials;
  - reduced motion jumps without a tween;
  - keyboard focus and Enter/Space on every control.
- [x] 6.4 Add the accessibility and layout:
  - canvas `role="img"`, "3D view of <name>", `aria-describedby` on the readouts;
  - the phone layout (above the inputs, at least 360 px tall);
  - focus indicators;
  - AA contrast of the controls' text in both themes.

  Verify component tests for the name and description, and a contrast test using `@gb/ui` themes as `PlanDrawing.test.tsx` does.
- [x] 6.5 Add every 3D view string to `messages/en.json` and `messages/fr.json`: the switch, presets ("Face", "Trois-quarts", "Profil", "Dos", "Tête", "Chevalet"), "Réinitialiser la vue", "Lignes de reflet", and the loading, unavailable, classical and invalid messages. Verify the message catalogue test (same keys in both languages) and a French component test of the Localization scenario.

## 7. End-to-end, review and docs

- [x] 7.1 Add `apps/web/e2e/designs-3d.spec.ts` (Chromium with SwiftShader WebGL). It covers:
  - switching to 3D and the address;
  - the canvas painting the model, with centre pixels different from the stage;
  - presets marking their selection;
  - the reflection toggle;
  - a depth change updating the model without moving the camera;
  - the invalid-input marker;
  - unsaved changes surviving the switch;
  - the classical message;
  - a context with WebGL disabled showing the fallback;
  - the phone layout (@phone);
  - French labels.

  Verify `pnpm test:e2e` passes, and the full suite still passes.
- [x] 7.2 Add a review capture script (Playwright, run by hand, not in CI). It saves the six presets and the reflection check for the Orchestra and Dreadnought defaults at 2× into `test-results/look/`. Verify it runs from a clean checkout with the command written in the README.
- [ ] 7.3 Owner review:
  - send the captures next to the references in `docs/design/guitar-3d-look/`, with the French terms and the default depths;
  - record the owner's answer in this change's design.md;
  - if the look was changed on purpose, replace the references in this change.

  Verify the recorded approval.
- [x] 7.4 Update the README's Designs section (the depths, the 3D view, how to run the capture script, the three.js dependency) and CLAUDE.md if the stack line changes. Verify the README commands run as written.
- [x] 7.5 Run `pnpm check`, `pnpm test:db`, `pnpm build` (with CI's placeholder Supabase variables), `pnpm test:e2e` and `openspec validate --all --strict`. Verify each passes.

## Workflow follow-up

- Archive the change with `/opsx:archive` after the owner's approval in 7.3.
- Update the roadmap in the archived design if the scope of steps 3 to 8 moved.
