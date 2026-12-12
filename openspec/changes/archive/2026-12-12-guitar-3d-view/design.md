# Design

## Context

See proposal.md for the motivation and the owner's choices. Step 1 (`guitar-design-core`, archived 2026-12-12) left the following in place:

- **`@gb/geometry`**:
  - the built-in shapes, the type defaults and `LIMITS`;
  - the outline spans, fret distances and the saddle line;
  - fretboard corners, bridge and headstock outlines;
  - `validateDesign`, and the plan as drawing primitives.
  - It is pure TypeScript with no DOM, tested against the spec's worked examples, and mutation-tested.
- **`public.guitar_designs`**:
  - one typed column per value, with range checks and table checks;
  - owner-only RLS with administrator read access;
  - column grants that keep the owner, the guitar type and the timestamps server-side.
  - `apps/web/src/lib/designs/limits.test.ts` compares `LIMITS` with the bounds in the migration.
- **`Designer`** holds the inputs as typed strings and the last valid parsed design. It recomputes the plan, readouts and warnings on every change.
- **The throwaway prototype** (`docs/design/guitar-3d-look/prototype.html`):
  - plain three.js r147 from a CDN, fed with the real `@gb/geometry` output for the Orchestra and Dreadnought defaults;
  - its stills are the look references.
  - It is reference material like the legacy code: read it for the look and the part list; do not port it line by line.

Lessons from the prototype that shape this design:
- A directional key light turns a whole flat gloss surface (headstock face, bridge top) white at the mirror angle. A spot light at a finite distance gives a highlight instead.
- A generic bright "room" environment washes the dark woods out. A dim studio dome with three softboxes keeps the rosewood and ebony dark and the gloss visible.
- With a depth range of 10 to 20 000 mm, surfaces 0.05 mm apart (rings on the top) z-fight. A near plane of 100 mm with offsets of 0.05 mm or more is clean.
- The neck in the prototype was 26.5 mm thick with the fretboard. The spec uses 21 mm at the nut and 24 mm at the body, which is typical.

## Goals / Non-Goals

**Goals:**
- **Exact placement.** Every dimension placed by the spec (outline, depths, frets, nut, saddle, bridge footprint, fretboard, headstock) is computed in `@gb/geometry` and tested there against the spec's numbers.
- **Cost.** The 3D code costs nothing until "3D" is chosen.
- **Rebuild speed.** A rebuild after an input change takes under 100 ms on a mid-range laptop, so typing stays fluid without a debounce. Goal, not a test.
- **Look.** The look is reviewed against the approved stills, captured from the real designer by a repeatable script.

**Non-Goals:**
- No classical model, cutaway, arched top, bracing, other headstocks or other bridges. Those are roadmap steps 6 and later.
- No choice of woods. Step 4 applies inventory parts.
- No export of the model (glTF, STL) and no 3D printing outputs.
- No pixel-exact visual regression test. GPU output differs between machines; the look is approved by the owner from captures.

## Decisions

### 1. Body depth: two typed columns and a linear profile

- **Migration:** `depth_neck_mm` and `depth_tail_mm` (`double precision`) are added to `public.guitar_designs`.
  - Added nullable, backfilled from `body_shape` (classical 95/100, orchestra 92/105, dreadnought 100/124), then set `not null`.
  - Range checks: 60–130 and 70–140, in the same `x >= min and x <= max` form.
  - Table check `guitar_designs_tail_at_least_neck` (`depth_tail_mm >= depth_neck_mm`).
  - Both columns join the insert and update grants.
- **`@gb/geometry`:**
  - the shapes gain `depthNeck` and `depthTail`;
  - `DESIGN_FIELDS` gains the two fields in the Body group;
  - `LIMITS` gains their ranges, and `validateDesign` gains the rule.
  - `migrationBounds.ts` and the limits comparison test cover the new columns.
- **Why typed columns:** they match the table's style, and the server refuses bad depths with plain checks.
- **Why linear:** two numbers are what luthiers quote and what the Body group can hold.
  - Alternative: a depth at each of the five outline points. Rejected for now: it adds five inputs for a refinement few designs need. It can be added later without migrating these two.
- **Backfill by `body_shape`:** a stored design keeps the shape it started from. The spec says designs stored before depths take their shape's defaults.

### 2. The model is described in `@gb/geometry`, meshed in the app

`@gb/geometry` gains `model.ts`, a pure function `guitarModel(design)`. It returns numbers in mm in the plan's frame: x across, y down the centreline from the body's neck end, and z up from the top's plane. It returns:
- **`depthAt(y)`** and **`backZ(x, y)`**: the body profile of the spec;
- **the closed outline polyline:** both sides, sampled by arc length, every 2 mm or finer;
- **2D profiles** for the soundhole, rosette rings, pickguard, fretboard, nut, bridge footprint and headstock paddle;
- **placements:**
  - the y of each fret and its half-width;
  - the dot positions;
  - the saddle line;
  - the headstock pivot at the nut, its 14° tilt and its 14 mm thickness;
  - the neck sections, as half-width and depth by y;
  - the six string paths (pin, saddle, nut, post) and the tuner positions;
- **the outline tangent check** used by the Reflection Lines scenario.

`apps/web/src/lib/designs/model3d/` turns that description into three.js `BufferGeometry`:
- `ShapeGeometry` and `ExtrudeGeometry` for the profiles;
- a ruled band around the outline for the sides;
- a grid for the back and the neck.

three.js runs in Node, so Vitest can check without WebGL that:
- the top's edge vertices lie on the outline within 0.01 mm;
- the sides' lower edge is at `−depthAt(y)`;
- the frets sit at `d(n)`.

- **Why split:** the exact numbers stay in the package that is tested and mutation-tested against the spec. The package stays free of the three.js dependency and of the DOM rule. Triangulation is not reimplemented: three.js already does it well.
- **Alternative:** build `BufferGeometry` inside `@gb/geometry`. Rejected because it would make three.js a dependency of a package that the legacy import and later outputs also use.

### 3. Plain three.js, loaded on demand

- **Packages:** `three` and `@types/three` are added to `apps/web`, pinned to exact versions like every other dependency.
- **Loading:** the viewer is a client component imported with `React.lazy` only when the view is "3D", and rendered only after the first client render (WebGL exists only in the browser). This is what `next/dynamic` with `ssr: false` does; `next/dynamic` was the first plan, but its loader added about 1.5 kB gzipped to the designer's first load.
  - Measured with `pnpm build`: three.js and the viewer are a separate chunk of 151 kB gzipped, fetched only when "3D" is chosen. The designer route's first-load JavaScript went from 137.5 kB to 140.6 kB gzipped. The 3.1 kB are the Plan / 3D switch and the 3D view's wrapper and messages, which the plan view must load to offer the switch.
- **Controls:** `OrbitControls` from `three/addons`, with damping, distance limits and a polar limit that stops the camera from going under the stage.
- **Lifecycle:** a React effect owns the renderer, the scene and the controls. It rebuilds the guitar group when the parsed design changes, keeps the camera, and disposes geometries, materials and textures on rebuild and unmount.
- **Rendering on demand:** a frame is rendered on control changes, during a camera move and after a rebuild, not in a constant loop. This saves battery on a page that is mostly read.
- **Why not React Three Fiber:** R3F and drei add two dependencies and a reconciler for a scene with one group and a handful of materials. The prototype's imperative build maps directly onto an effect.

### 4. Finish and lighting

- **Wood textures** are generated at load on a canvas: grain lines, bookmatching, the centre strip and tortoise blotches, as in the prototype. There are no image assets to license or download. They are generated once per page and reused across rebuilds.
- **Finish tokens.** The base and grain colours of each material come from a new `finish` token group in `@gb/ui`:
  - spruce, rosewood, mahogany, ebony, bone, ivoroid, purfling, tortoise;
  - nickel, chrome, bronze, steel, abalone.
  - This keeps the "design tokens only" rule. The tokens are the same in both themes because wood does not change with the theme.
- **The stage** uses existing surface tokens through CSS behind a transparent canvas.
- **Materials:**
  - `MeshPhysicalMaterial` with clearcoat for the gloss woods;
  - metalness for the hardware;
  - iridescence for the abalone and the pearl dots.
- **Lighting**, retuned for the current three.js light units (r155 and later use physical units; the prototype used r147's legacy units):
  - a spot key light from the upper left front that casts the string and hardware shadows;
  - a hemisphere fill;
  - a rim light;
  - a PMREM environment built from a small studio scene: a dark graded dome and three softboxes.
- **Tone mapping:** ACES filmic, sRGB output.
- **Preset view directions** avoid mirror angles of the key softbox, which hide the wood on flat gloss parts (the prototype moved Headstock and Bridge to the bass side for this).
- **Reflection lines:** the body meshes swap to a mirror material whose environment is a striped equirectangular texture. The other parts keep theirs.

### 5. The switch, the address and the designer

- **The switch** is a two-option segmented control. Its state is read from the `view` search parameter and written with `history.replaceState`, which the App Router keeps in step with `useSearchParams`. It neither adds history entries, nor fetches the page again from the server, nor triggers the unsaved-changes guard. (`router.replace` was the first plan; it made a server round trip on every switch.)
- **Plan and 3D read the same last valid parsed design**, so live update and the "Fix input errors" marker follow the existing logic.
- **The read-only designer** (administrator) shows the same view; nothing in the 3D view writes.
- **Classical designs:** the "3D" option is still offered. Choosing it shows the steel-string-only message, so the user learns why rather than meeting a disabled control.
- **WebGL check:** before creating the renderer, the viewer tries to get a `webgl2` context. On failure it renders the "can't show" message. The plan never depends on it.

### 6. Accessibility

- The canvas has `role="img"`, an `aria-label` from `designs.view3d.label`, and `aria-describedby` pointing at the readouts list, as the plan does.
- Dragging is not the only way to see the model: the six preset buttons and "Reset view" give every view from the keyboard.
- The canvas also takes focus, and the arrow keys orbit it through `OrbitControls`' key listener.
- `prefers-reduced-motion` turns the camera tween into a jump.

### 7. Tests and review captures

- **`@gb/geometry` model tests** check the spec's numbers:
  - the Orchestra parts placement;
  - depth 97.0 at the waist position;
  - the back rise;
  - fret positions;
  - headstock outline along the tilted face;
  - string ends;
  - tangent continuity at the five points for the three shapes.
- Stryker runs on the package as before.
- **App unit tests (Vitest, no WebGL):**
  - meshes from the model description;
  - the switch and its search parameter;
  - the classical and no-WebGL messages;
  - the French labels;
  - the depth fields and their validation.
- **Playwright end-to-end tests** run on Chromium with SwiftShader WebGL, which the prototype captures proved works headless:
  - switch to 3D;
  - the address;
  - the canvas paints the model (pixels in the centre differ from the stage);
  - presets mark the selection;
  - the reflection toggle;
  - unsaved changes survive the switch;
  - phone layout;
  - the classical message;
  - a page with WebGL disabled shows the fallback.
- **pgTAP tests** cover the depth checks, the grants and the backfill.
- **Review captures:** a Playwright script, run by hand and not in CI, captures the six presets and the reflection check for the Orchestra and Dreadnought defaults at 2× into `test-results/look/`. The owner compares them with `docs/design/guitar-3d-look/`.

**Owner review, 2026-12-12: approved.** The owner compared the captures from the real designer with the references in `docs/design/guitar-3d-look/`, for the six presets and the reflection check of the Orchestra and Dreadnought defaults. The review covered the French terms and the default depths (Classical 95/100 mm, Orchestra 92/105, Dreadnought 100/124). Approved as captured. These differences from the prototype were deliberate and accepted:
- the slimmer neck the spec gives;
- visible binding and purfling lines;
- the tall stage of the designer's drawing column.

The look was not changed on purpose, so the references stay as they are.

### 8. The library card keeps the body outline

Step 1 left open whether the card should show the whole instrument once 3D exists. Decided: it keeps the outline.
- A WebGL context per card is costly, and browsers cap the number of live contexts.
- At card size the outline is what tells designs apart.
- Alternative: a rendered still per design, stored as an image when the design is saved. It can be added later without changing these specs.

## Risks / Trade-offs

- **[Look is subjective]** → Fixed references in the repo, captures from the real designer by script, and an owner-approval task before archive. When the look changes on purpose, the references are replaced in the same change.
- **[three.js light units changed since the prototype]** → Expect to retune intensities. Compare captures with the references rather than copying numbers.
- **[Bundle size]** → three.js is about 150 kB gzipped. It is loaded only when "3D" is chosen, and the plan never pays for it. Checked in the build output during the implementation.
- **[Low-end GPUs and phones]** →
  - pixel ratio capped at 2;
  - shadow map 2048 for the key light only;
  - rendering on demand;
  - one shared texture set.
  - If a phone is still slow, a lower shadow resolution is the first lever.
- **[WebGL context loss]** (tab in background on mobile) → Handle `webglcontextlost` by showing the "can't show" message and recreating the viewer on `webglcontextrestored`.
- **[Curvature beyond G1]** → The Bézier model guarantees matching directions at the joints, not matching curvature. The reflection lines may show a gentle bend in a stripe at a joint. The prototype's stripes ran smoothly on both shapes. A visible kink would be a curve-constant change, recorded with the owner.
- **[French terms]** ("Profondeur côté manche", "Profondeur en bas de caisse", "Lignes de reflet") → Owner review task, as in step 1. "Talon" was avoided because it names the neck heel, at the opposite end.
- **[Default depths are content choices]** → They are typical published depths for the three body styles, rounded. They are reviewed with the stills.

## Migration Plan

- **Forward:** one additive migration. Add the two columns nullable, backfill by `body_shape`, set `not null`, add the checks, extend the grants. Then regenerate `@gb/db` types.
- **Rollback:** drop the two columns and the table check. Remove the 3D view and the `three` dependency.
- No other table changes, and the 3D view stores nothing.
