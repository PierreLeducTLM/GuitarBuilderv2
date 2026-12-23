# Guitar Builder

Build, measure and voice your instruments. Guitar Builder helps luthiers in five ways:
- follow a 132-step build process, with notes, photos and measurements for each step;
- capture tap tones and analyze them;
- compute tonewood properties and target plate thickness;
- simulate a guitar body's response;
- ask questions of an AI assistant grounded in a reference library.

This repository is a rewrite of [the original app](https://github.com/PierreLeducTLM/GuitarBuilder).

## Where things are

| Path | What it holds |
|---|---|
| `openspec/specs/` | The behavior of every capability, in [OpenSpec](https://github.com/Fission-AI/OpenSpec) format. This is the source of truth. |
| `apps/web/` | The Next.js app (App Router): shell, sign-in, builds, the build sequence, the guitar designer, the parts inventory and the wood panel calculator; the assistant and simulator are placeholders |
| `packages/ui/` | Oscilloscope design tokens (`src/tokens/themes.ts`), Tailwind theme and components |
| `packages/db/` | Database types for the Supabase schema |
| `packages/dsp/` | Signal processing shared by the acoustic features (pure TypeScript) |
| `packages/geometry/` | Guitar design geometry: the built-in body shapes, the outline curve, frets, saddle, readouts, design validation and the description of the 3D model (pure TypeScript) |
| `supabase/` | Local Supabase config, migrations, pgTAP tests and email templates |
| `openspec/config.yaml` | Project context: stack, design direction and spec-writing rules |
| `openspec/changes/` | Work in progress, one folder per change |
| `docs/rewrite/` | Why the rewrite exists, the owner's decisions, and an audit of the legacy app |
| `docs/reference-data/` | Measured tonewood data used as test fixtures |

## Working on it

Changes follow the OpenSpec workflow: propose a change, implement it, then archive it into the specs. With Claude Code, use `/opsx:propose`, `/opsx:apply` and `/opsx:archive`. Engineering conventions are in [`CLAUDE.md`](CLAUDE.md).

## Getting started

Requirements: Node.js 22.18 or later and pnpm 10 (`corepack enable` picks the version pinned in `package.json`). A local Supabase stack additionally needs the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) and Docker.

```sh
pnpm install
supabase start                                  # local Postgres, Auth, API and Storage; prints the URL and keys
cp apps/web/.env.example apps/web/.env.local    # then paste the API URL and publishable key
pnpm dev                                        # http://localhost:3000
```

The app refuses to start without `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the legacy name `NEXT_PUBLIC_SUPABASE_ANON_KEY` is also accepted for the key); they are the only configuration that reaches the browser. The first account to sign up on an empty database becomes the administrator.

## Commands

Run from the repository root.

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the web app in development mode |
| `pnpm build` | Production build of the web app (needs the two public variables) |
| `pnpm check` | Typecheck, lint (Biome) and unit tests (Vitest) for every package; run before every commit |
| `pnpm format` | Applies Biome formatting and safe fixes |
| `pnpm test:db` | Database policy tests (pgTAP), see below |
| `pnpm test:e2e` | Playwright end-to-end tests, see below |
| `pnpm --filter @gb/ui tokens` | Regenerates `packages/ui/src/styles/tokens.css` after editing `themes.ts` |
| `pnpm --filter @gb/db gen-types` | Regenerates the database types from a running local stack |

### Database tests

The pgTAP files live in `supabase/tests/database`. In CI they run with `supabase db start` and `supabase test db`. Locally, `pnpm test:db` runs them without Docker: it starts a throwaway Postgres cluster, loads a small shim of the Supabase pieces the migrations use (`scripts/test-db/supabase-shim.sql`), applies the migrations, runs the files with `prove`, then two-session race tests for the first-admin rule and for "Load Default Panels" copying the reference panels once. The shim includes the Supabase `storage` tables, grants and delete protection that the step-photo rules apply to, copied from the Supabase image. It needs the Postgres 16 server binaries (`PG_BIN`, default `/usr/lib/postgresql/16/bin`), Perl's `prove`, and [pgTAP](https://pgtap.org) installed into that Postgres (`make && make install` from the [PGXN release](https://pgxn.org/dist/pgtap/)). With Docker and the Supabase CLI, `supabase db start` followed by `supabase test db` runs the same files against the real image, as CI does.

### End-to-end tests

`pnpm test:e2e` builds the app into `apps/web/.next-e2e` with test configuration, starts it with a small fake of the Supabase endpoints the app calls (`apps/web/e2e/fake-supabase.ts`: Auth, the builds, profiles and wood panel REST calls, the step-change, photo-path and default-panel functions, and Storage upload, remove and public read; it computes the wood panel results with `@gb/dsp`, as the database does), and runs the specs on a desktop and a phone viewport. `@playwright/test` is pinned to the version of the installed browsers; run `pnpm --filter @gb/web exec playwright install chromium` once on a new machine, or set `PW_CHROMIUM_EXECUTABLE` to a Chromium binary.

The tap-tone specs (`apps/web/e2e/tap-tone*.spec.ts`, and `wood-plate.spec.ts` for the wood calculator's plate measurement) use synthetic recordings in `apps/web/e2e/fixtures/`. Chromium plays `body.wav` or `silence.wav` as the microphone (`--use-file-for-fake-audio-capture`), and the other files are uploaded:
- `taps.wav`: three plate taps;
- `clipped.wav`: the same with tap 2 clipped;
- `mobile.wav`: the 134.8 Hz phone artifact.

The files are generated deterministically, so regenerating them gives identical bytes:

```bash
pnpm --filter @gb/web fixtures:tap-tone
```

## Mutation tests

`@gb/dsp` runs Stryker through its command runner (the Vitest plugin does not support Vitest 5 yet): `pnpm --filter @gb/dsp mutation`, or `pnpm --filter @gb/dsp exec stryker run --mutate "src/tapTone/peaks.ts"` for one file. `@gb/geometry` uses the same setup (`pnpm --filter @gb/geometry mutation`). `@gb/web` uses the same setup; its suite is large, so narrow the tests to the ones covering the file with `STRYKER_TESTS`: `STRYKER_TESTS="src/components/wood" pnpm --filter @gb/web exec stryker run --mutate "src/components/wood/WoodInputs.tsx"`. The decay Q Monte Carlo check (T18) runs only with `DSP_NIGHTLY=1 pnpm --filter @gb/dsp test`.

## Step photos

Photos attached to build steps live in the public Storage bucket `step-photos`, created by the migration `supabase/migrations/20261102120000_builds_and_steps.sql`. Each file is stored as `<build id>/<step key>/<upload time>_<random>.<extension>`:
- anyone with a photo's URL can open it, so the public build story can show it;
- only the build's owner can upload, list or delete its files, and nobody can list the bucket anonymously;
- the bucket accepts images only.

The app sets no size limit of its own, but the project-wide upload limit in Supabase (Storage settings, 50 MB by default) still applies; a larger file fails like any other upload. Deleting a build removes its photo files first.

## Navigation and URLs

The app has four destinations (`app-shell`). On screens 1024 px wide or more a sidebar holds them, the five most recently changed builds and, for administrators, References and Admin; narrower screens have a four-item bottom tab bar instead. Each page draws its own page bar; there is no global header.

| Destination | URLs |
|---|---|
| Builds | `/builds`; a build's Steps view `/builds/<id>`, Map `/builds/<id>/map`, a part flow `/builds/<id>/map/<group>`, Overview `/builds/<id>/overview` and a step screen `/builds/<id>/steps/<step key>` |
| Tools | `/tools`, listing Designs (`/designs`, a design `/designs/<id>`), Parts (`/parts`, a part `/parts/<id>`), Wood panels (`/wood-properties`) and Simulator (`/simulator`) |
| Assistant | `/chat` |
| You | `/you`: account, language, theme, the admin entries for administrators, and Sign Out |

A build's process is shown three ways (`build-sequence`): the Steps checklist (what is ready now, then the 15 template groups), the build map (the 15 groups as tiles, showing which feed which), and one part flow per group, drawn top to bottom. A step opens on its own screen, full screen on a phone and beside the checklist on a desktop, with Previous, Next and "Done, next step". The proxy (`apps/web/src/proxy.ts`) only lets these URL shapes through; the build pages check step and group keys against the template and the build's variant.

## Designs

"Designs" (`/designs`, under Tools) is the guitar designer (`guitar-design`): a library of the user's designs, each started from a built-in body shape (Classical, Orchestra or Dreadnought) and a guitar type, and a designer at `/designs/<id>` with the Body, Soundhole, Neck, Bridge and Headstock inputs, a plan drawing to scale, the readouts, the design warnings and the fret table. All the geometry is in `packages/geometry` (`@gb/geometry`), shared by the app, the fake Supabase server of the end-to-end tests and the drawing. Designs live in `public.guitar_designs` (migration `supabase/migrations/20261212120000_guitar_designs.sql`), which checks every range and rule between fields itself; a unit test (`apps/web/src/lib/designs/limits.test.ts`) fails when the migration's bounds and `LIMITS` in `@gb/geometry` disagree. The browser's Back button leaves the designer without the "Discard changes?" dialog, and unsaved changes are lost (recorded in `apps/web/e2e/designs.spec.ts`); the page bar, the shell navigation, a reload and closing the tab all ask first.

Each design also has two body depths, measured from the top to the back at the body's edge: at the neck end and at the tail (Classical 95 and 100 mm, Orchestra 92 and 105, Dreadnought 100 and 124). They are stored in `guitar_designs` (migration `supabase/migrations/20261213120000_guitar_design_depths.sql`) and only shape the 3D view; the plan drawing ignores them.

The Plan / 3D switch above the drawing (`guitar-3d-view`) shows a steel-string design as a 3D instrument, rebuilt from the design on every valid change: spruce top, rosewood back and sides, mahogany neck, ebony fretboard and bridge. The view is kept in the address as `?view=3d`. It has eight preset views, "Reset view", a "Reflection lines" check that mirrors the body in a striped studio so a bump in the outline shows as a kink in the stripes, and arrow-key orbit. Two of the presets (`view-presets`) are "Rosette", a close view of the soundhole and its rosette, and "Playing position". Playing position lays the guitar down as an audience sees a right-handed player hold it: body on the left, neck to the right and 12° up. Every other preset, and "Reset view", stands it upright again. "Full screen" (`model-full-screen`) gives the model the whole screen, with the presets, "Reset view" and "Reflection lines" in a bar along its bottom; Escape or "Exit full screen" returns to the page, keeping the current view. `@gb/geometry` describes the model in millimetres (`guitarModel`); `apps/web/src/lib/designs/model3d/` turns it into [three.js](https://threejs.org) meshes, with the wood and metal colours from the `finish` tokens in `@gb/ui`. three.js is loaded only when 3D is chosen, as its own chunk. Classical designs show a message instead, for now. The end-to-end tests draw the model with SwiftShader WebGL (`apps/web/e2e/designs-3d.spec.ts`).

The reference images for the look are in `docs/design/guitar-3d-look/`. To compare after a change, the capture script saves the six presets and the reflection check for the Orchestra and Dreadnought defaults at 2× into `apps/web/test-results/look/`. It is run by hand, not in CI, and builds and starts the app as the end-to-end tests do:

```bash
pnpm --filter @gb/web look
```

It also saves an Orchestra in each set of chosen species (see below); `docs/design/design-woods/` holds a contact sheet of them.

### Tracing a sketch

"Trace from photo" in the Body group (`sketch-tracing`) turns a photo of a drawing into the design's body shape: a small sketch, a full-size template, a half outline or a tracing of a real guitar. The user marks the neck end and the tail end of the body on the photo and gives the body length, which sets the scale. A fixed algorithm, not AI, traces the ink line through the marks and fits it to the designer's outline model. `traceSketch` and `fitOutline` in `@gb/geometry` give three widths, three positions and eight curve constants. The dialog shows the traced line and the fitted outline over the photo, the values, and the largest gap between them. "Use this outline" sets the shape to "Traced" (`body_shape = 'traced'`, migration `supabase/migrations/20261216120000_traced_shape.sql`) as an unsaved change; the soundhole, depths, neck, bridge, headstock and woods are kept.

The photo is read in the browser (`apps/web/src/lib/designs/trace/photo.ts`), scaled to at most 1200 px and turned grey; it is never uploaded or stored. The tracer's accuracy is tested on drawn sketches of the three built-in shapes, a half outline, a thick line, a broken line, a dark table edge and an upside-down photo (`packages/geometry/src/trace.test.ts`, drawn with `src/test-support/sketch.ts`); the end-to-end tests upload such a drawing (`apps/web/e2e/sketch-tracing.spec.ts`).

### Headstock and bridge shapes

The Headstock group has a "Headstock shape" (`headstocks-bridges`):
- Paddle, the default;
- Tapered, narrower towards the nut;
- Crowned, with an arched end;
- Traced.

The Bridge group has a "Bridge shape":
- Belly, the steel-string default;
- Rectangle, the classical default;
- Pyramid;
- Traced.

The shapes change the outline in the plan and in the 3D view. The headstock's width and length, and the bridge's footprint, stay the inputs, so readouts and warnings do not change. The shapes are in `@gb/geometry`: `headstock`, `headstockHalfWidth`, `bridgeShapeOf`, `bridgeLines` and `bridgeCornerRadius`.

"Trace headstock from photo" opens the trace dialog in a headstock mode. The marks are the middle of the nut and the tip, and the headstock length sets the scale. `traceHeadstock` uses the body tracer's line finding: rows up to 85 % of the length, rays to the tip. It keeps the half outline as at most 64 points, within 0.25 mm of the trace, as fractions of half the width and of the length. "Use this headstock" sets the shape to "Traced", with that outline, width and length. A traced headstock always starts at the nut width: the difference between the nut and the outline's first point fades out over the first 25 mm, so a photo whose neck is wider or narrower than the nut leaves no step.

"Trace bridge from photo" in the Bridge group opens the trace dialog in a bridge mode (`traced-bridge`). The marks are the middle of the front edge (neck side) and of the back edge, and the bridge width sets the scale. `traceBridge` casts rays from between the marks round each side; one side alone is mirrored. It keeps the half outline as at most 96 points, as fractions of half the width and of the depth (15 to 80 mm). "Use this bridge" sets the shape to "Traced": the plan, the print template, the 3D model, the wood needed and the readouts use the traced outline, its front edge 10 mm ahead of the scale line. A warning says when an end of the saddle line is off the bridge. Leaving a traced bridge asks first.

The shapes are the columns `headstock_shape`, `headstock_outline`, `bridge_shape` and `bridge_outline` of `guitar_designs` (migrations `supabase/migrations/20261217120000_part_shapes.sql` and `20261222120000_traced_bridge.sql`). The server refuses:
- an unknown shape;
- an invalid outline;
- an outline without the traced shape, or the reverse.

Existing designs were given a paddle headstock and their type's bridge, keeping their last-change time; `scripts/test-db/part-shapes-backfill.sh` replays that backfill. Captures of every shape are in `docs/design/headstocks-bridges/`.

### Print and templates

"Print and templates" in the designer's "More actions" opens `/designs/<id>/print` (`design-outputs`), for the owner or an administrator. It prints the stored design; with unsaved changes the designer asks first. The page offers:
- Paper: A4 or Letter. The default comes from the browser's language region (Letter for US, CA, MX, CL, CO, PH, VE and PR) and the choice is remembered on the device;
- what to print: the fret table, the body template and the neck and headstock template;
- the body template whole or as a half, to flip on the centreline.

"Print" uses the browser's print dialog, which can also save a PDF. Print at 100 % ("Actual size"): every template has a first sheet with a page map and a 100 mm bar to check with a ruler.

The templates are drawn at 1:1 from `@gb/geometry` (`bodyTemplate`, `neckTemplate`). `tileSheets` splits each one over pages: a 10 mm margin, 10 mm of overlap, the orientation needing fewer pages, pages labelled A1, B1, … and registration crosses in the overlaps. "Download SVG" saves a whole template as one SVG sized in mm, for a plotter, a print shop or a laser cutter. Printing always uses the light theme and leaves out the navigation. Captures are in `docs/design/design-outputs/`.

### Woods

The "Woods" group below the designer's inputs (`design-woods`) puts the owner's own parts on the design, one per wood slot: Top, Back, Sides, Neck, Fretboard, Bridge and Binding, the wood categories of Parts. An empty slot is the default wood. Under each choice the designer shows the size a part must at least have for the design (`woodNeed` in `@gb/geometry`, from the body length, the lower bout width, the side length, the depth at the tail, the headstock and the fretboard) and whether the part's measured length, width and thickness reach it (`checkFit`). The 3D view shows the chosen species, bookmatched for a two-piece top or back. Choices are saved with "Save", count as unsaved changes and are copied by "Duplicate"; administrators viewing someone else's design see no Woods group, and the page loads no parts for them.

When the part chosen for the Top, Back or Sides has photos, the 3D view shows its cover photo (its first photo) on that surface instead of the species (`design-woods`: Part Photos on the Model). The photo is turned so that its long side runs along the board's grain. It covers the surface without being stretched, and the excess is cropped. A two-piece part is bookmatched: one half shows the photo and the other its mirror image. The species finish shows while the photo loads, and stays if the photo can't be loaded. The Neck, Fretboard, Bridge and Binding keep the species. The designer page signs a one-hour link to the cover photo of each of the owner's wood parts; administrators get none. Review captures are in `docs/design/part-photos-on-model/`.

Under the Back choice, "Back centre strip" (on by default) turns the ivoroid and black strip down a two-piece back on or off (`design-woods`: Back Centre Strip; `guitar_designs.no_back_strip`, migration `supabase/migrations/20261225120000_no_back_strip.sql`). Without it, the back is bookmatched alone, whether it shows the default wood, a species or a part's photo, in the designer and on the story. A one-piece Back part has no strip, and the switch is then disabled.

Part photos are of bare, sanded boards, so the model shows them as under blonde shellac, the finish of the finished instrument (`design-woods`: Finished Look of Part Photos, `apps/web/src/lib/designs/model3d/shellac.ts`). The finish wets the wood: each pixel is darkened with a Kubelka–Munk model whose strength grows with the pixel's darkness, then given the shellac's pale amber. Spruce changes little, (222, 206, 170) becoming (213, 190, 141); rosewood deepens, (140, 95, 75) becoming (95, 55, 39), and dark figure gains contrast. The photo itself is unchanged in the parts inventory, and the species finishes, already drawn as finished wood, are unchanged.

A rosette and a pickguard can also come from the parts inventory (`design-trim`, migrations `supabase/migrations/20261219120000_design_trim.sql` and `20261219130000_design_trim_neck.sql`). On a Rosette or Pickguard part with photos, "Prepare for the 3D model" opens a dialog on one of its photos:
- **Rosette:** mark the centre, the inner edge and the outer edge, and enter the outer diameter in mm. The outer circle may take in an off-centre motif, such as an arc with inlays.
- **Pickguard:** click around its outline and enter its length, its largest distance across, in mm.
- **Both:** choose which side of the photo the neck points to.

The marks are stored with the part (`parts.motif`, in photo pixels), checked by the database, and cleared when their photo is removed or the category changes. In the designer, "Rosette and pickguard" offers the owner's parts of each category. A prepared part shows on the 3D model at its real size: the rosette as a ring of the photo round the soundhole, fading into the top at its edge, and the pickguard as the traced shape. The pickguard can be moved with Across, Along and Rotation, or removed completely: "None" in the Pickguard choice leaves the model without one (`guitar_designs.no_pickguard`, migration `20261220120000_no_pickguard.sql`; the database refuses it together with a pickguard part). Warnings say when the pickguard passes the body's edge, covers the soundhole or overlaps the rosette, and when the rosette's inner edge is inside the soundhole. `look/capture.look.ts` saves a review capture; `LOOK_ROSETTE_PHOTO` may name a real 1024 × 768 rosette photo to review without adding it to the repository.

The neck's heel, a volute and the headstock veneers are set in the designer's Neck and Headstock groups (`neck-details`, migration `supabase/migrations/20261221120000_neck_details.sql`). The heel is Rounded, Pointed or Square, 40 to 120 mm long, and stops 0 to 40 mm above the back. The volute, a carving up to 5 mm deep behind the nut, is 20 to 80 mm long. The face veneer (Default or a species) and the back veneer (None or a species) are shown on the headstock in their species' grain. On the model, the heel leaves the neck's back in a concave curve, a quarter circle of 55 % of its length, and drops in a straight face to its flat cap (`packages/geometry/src/heel.ts`): Rounded has a rounded face narrowing slightly to the cap, Pointed narrows to a point, Square has a flat face and flat sides running straight down to the cap, without flaring. A heel cap (None or a species, migration `supabase/migrations/20261226120000_heel_cap.sql`) makes the heel's bottom 5 mm a separate piece in its species' grain, such as the usual ebony cap. The volute rises from the shaft in a concave curve to a nearly flat crest at the nut and flattens from there into the headstock's back, its centre sooner than its sides, so that seen from the back its end is a smile; a back veneer covers it nearly to the neck's edges, ending in a smile at the crest. The neck details are shown only on the 3D model. They are saved with "Save" and copied by "Duplicate", and the database checks their ranges and species. The ranges are also in `packages/geometry/src/neck-details.ts`, and `apps/web/src/lib/designs/neck-details.test.ts` checks that the two agree.

The slots are the columns `top_part_id` … `binding_part_id` of `guitar_designs` (migration `supabase/migrations/20261215120000_design_woods.sql`). Two triggers keep them right whatever the client sends:
- `guitar_designs_check_woods` refuses a part that is missing, belongs to someone else or is of another category (error 23514);
- `parts_clear_moved` empties the slots that hold a part whose category changes; deleting a part empties them through `on delete set null`.

### A build's design

A build can point to one of its owner's designs (`guitar-builds`: Build Design). The build's Overview has a Design section after Construction: the design's name (a link to the designer), its type and shape, and its figures: scale length, body length, lower bout width, the air volume (outline area × mean depth, `bodyAcoustics` in `@gb/geometry`) and the sound hole area, the V and A_h of the body-response simulator. A note says when the design is for the other guitar type. The owner uses "Choose design", "Change" and "Unlink"; an administrator sees the design without them. The database checks the link (`builds_check_design`): only the owner's own designs, and deleting a design empties it.

"Open in wood calculator" opens `/wood-properties?design=<id>`, which starts the calculator with the design's body length and lower bout width as the target plate (`wood-panel-properties`: Plate Size from a Design). "Reset to defaults" or opening a saved panel removes the note.

### The guitar on a build's story

While a build is shared, its share dialog offers "Show the guitar" (`builds.share_design`, migration `supabase/migrations/20261223120000_story_guitar.sql`). It is off by default, needs a linked design, and only the owner can change it. With it on and a steel-string design, the public story shows "The Guitar" between the progress and the timeline: five views (Three-quarter, Front, Back, Headstock, and Playing position in landscape) rendered in the visitor's browser by `shootGuitar` (`apps/web/src/lib/designs/model3d/shoot.ts`) with the design's woods, part photos, rosette and pickguard. "Open the 3D viewer" opens `/story/<token>/guitar`, the designer's 3D viewer on a page of its own, without the app's navigation.

`get_story_guitar(token)` gives the guitar to anyone with the token: the design without its id, owner, name, dates or part ids, and for each part the model shows only its species, pieces, marks and the one photo it uses. The story's server signs those photos for one hour with `SUPABASE_SECRET_KEY` (or the legacy `SUPABASE_SERVICE_ROLE_KEY`), a server-only variable (`apps/web/src/lib/story/guitarServer.ts`). Without it, the guitar shows its wood species instead of the part photos.

### Story notifications

A visitor who turns on "Get Updates" is notified when the timeline gains a step, with the story open or closed (`build-story-sharing`: Story Update Notifications). It works like this (migration `supabase/migrations/20261227120000_story_push.sql`):
1. the story page subscribes the browser and stores its address with `subscribe_to_story(token, ...)`. Nobody can read these addresses through the API; turning sharing off deletes them;
2. when a change adds a step to a shared build's timeline, a trigger leaves an announcement due;
3. after saving a completed step, the owner's app calls `POST /builds/<id>/announce`, which checks the owner's session, takes the announcement and sends it through the browsers' push services (`apps/web/src/lib/story/push.ts`);
4. the story's service worker (`apps/web/public/story/sw.js`) shows it.

It needs `SUPABASE_SECRET_KEY` and a key pair, created once with `pnpm --filter @gb/web exec web-push generate-vapid-keys` and set as `STORY_PUSH_PUBLIC_KEY` and `STORY_PUSH_PRIVATE_KEY`. Without them, notifications arrive only while the story page is open. iPhones and iPads (iOS 16.4 or later) notify only from a story added to the Home Screen; "Get Updates" explains how.

### A story's language

A story's labels (headings, progress, dates, buttons) are in English or French; the owner's notes and the build name are shown as written. The share dialog offers "Story language" (`builds.share_locale`, migration `supabase/migrations/20261224120000_story_language.sql`), French by default, including for builds shared before it existed; only the owner changes it. Visitors get it through `get_story_locale(token)`. The story's header has an EN/FR switch: a visitor's choice is kept in the `gb-story-locale` cookie for every story and its 3D viewer, wins over the story language, and leaves the app's own language (`gb-locale`) alone (`apps/web/src/lib/story/locale.ts`, `apps/web/src/components/story/StoryIntl.tsx`).

## Parts

"Parts" (`/parts`, under Tools) is the user's inventory of wood and hardware (`parts-inventory`): each part has a name, one of fifteen categories, a species and a linked wood panel for the seven wood categories, optional length, width and thickness in mm, one or two pieces, notes and up to eight photos. Parts are private to their owner, administrators included. They live in `public.parts` (migration `supabase/migrations/20261214120000_parts.sql`), which checks every value rule itself; a unit test (`apps/web/src/lib/parts/catalog.test.ts`) fails when the migration's categories, species and ranges and `apps/web/src/lib/parts/catalog.ts` disagree. Deleting a wood panel clears the parts linked to it.

Part photos live in the **private** Storage bucket `part-photos`, created by the same migration, as `<part id>/<upload time>_<random>.<jpg|png|webp>`:
- only the part's owner can upload, read, list or delete them; the path policy (`public.is_own_part_photo_path`) checks that the part exists and is theirs;
- the bucket accepts JPEG, PNG and WebP up to 10 MB, and the part's row holds at most eight names;
- the app shows them through links signed for one hour (`apps/web/src/lib/parts/queries.ts`), created on the server when a page loads.

A new photo is uploaded first and then recorded on the part; if the record fails, the new files are removed. Deleting a photo takes it off the part, then removes the file. Deleting a part removes its files first, while the path policy can still see the part, then the row. A file can still be left behind when a removal fails; nobody else can see it. To find such files, run this in the SQL editor, then delete the listed paths from the bucket with the Storage API (the dashboard's Storage page, or `supabase.storage.from("part-photos").remove(paths)` with the service role key), since Storage does not allow deleting rows of `storage.objects` directly:

```sql
select o.name
from storage.objects o
where o.bucket_id = 'part-photos'
  and not exists (
    select 1 from public.parts p
    where p.id::text = split_part(o.name, '/', 1)
      and split_part(o.name, '/', 2) = any (p.photos)
  );
```

## Wood panels

"Wood panels" (`/wood-properties`, under Tools) is the tonewood calculator: the ten sample and plate inputs, the results computed as you type (`woodProperties` in `@gb/dsp`), "Measure plate" with the tap-tone reader in Plate mode, the user's saved panels and a PDF report of the loaded panel. Panels live in `public.wood_panels` (migration `supabase/migrations/20261104130000_wood_panels.sql`). The database computes each panel's results snapshot itself, in generated columns, from the same formulas.

**Reference panels.** "Load Default Panels" copies the shared reference set (`public.default_wood_panels`) into an empty library, once. Until `admin-console` adds a curation screen, the set is filled in SQL, or by the legacy import (`legacy-data-migration`). In the Supabase SQL editor, which runs as the database owner, or with `psql` on the local stack:

```sql
insert into public.default_wood_panels
  (name, sample_length_mm, sample_width_mm, sample_thickness_mm, sample_mass_g,
   freq_longitudinal_hz, freq_cross_grain_hz, freq_diagonal_hz,
   plate_length_mm, plate_width_mm, stiffness_parameter)
values
  ('Sitka spruce', 605, 238, 4.0, 228, 61.6, 105.0, 38.2, 500, 380, 75);
```

An administrator's session may also insert, change and delete reference panels; other users can only read them. Users who already copied the set keep their copies.

**PDF fonts.** The report embeds subsets of static Space Grotesk Regular and Bold (words) and JetBrains Mono Regular and Bold (numbers and symbols, including "ρ", which Space Grotesk lacks). The TTF files are in `apps/web/public/fonts/pdf/`, fetched only when a report is generated. Both are under the SIL Open Font License 1.1 (`apps/web/public/fonts/pdf/OFL.txt`). Sources: [floriankarsten/space-grotesk](https://github.com/floriankarsten/space-grotesk) at `03507d0` (`fonts/ttf/static`) and [JetBrains/JetBrainsMono](https://github.com/JetBrains/JetBrainsMono) `v2.304` (`fonts/ttf`).

## Authentication settings

Sign-up, email verification and session lifetimes are Supabase Auth settings: `supabase/config.toml` for the local stack, and the dashboard (Authentication) for a hosted project. Production needs:

- **Site URL**: the app's public address, used in verification emails.
- **Redirect URLs**: `https://<your domain>/auth/confirm`.
- **Confirm email**: on to require verification before the first sign-in; off to sign new accounts in immediately.
- **Allow new users to sign up**: the operator switch for open sign-ups. Because the first account becomes administrator, consider keeping it off on a fresh deployment and creating the owner's account from the dashboard (Authentication → Add user); the database trigger makes that first account the administrator. Turn sign-ups on afterwards if wanted.
- **Minimum password length**: 6. **JWT expiry**: 3600 seconds. **Refresh token rotation**: on.
- **Confirm signup email template**: the content of `supabase/templates/confirmation.html`, whose link works on any device.

## Moving data from the first version

`pnpm legacy:import` (`packages/legacy-import`, `legacy-data-migration`) copies the first version's data into this project. Run with no options, it does a dry run that writes only a report; with `--apply`, it imports. Running it again updates what it imported earlier instead of duplicating it. It never writes to the first-version project.

**What it imports:**

- **Accounts:** same identifiers, emails, password hashes and confirmation state, so everyone signs in with their usual email and password. Sessions and MFA factors are not copied, so users sign in again. Roles are kept, and an account without a first-version profile becomes a user. An account whose email already belongs to a different account here is skipped, together with its builds and panels.
- **Builds:** same identifiers and share links (a token is kept only when sharing was on), step completion, notes, photos and measurements. Each build gets a BOBO neck and a guitar type inferred from its steps; the report lists the builds whose type couldn't be inferred. Model name, width and length are dropped, and the report lists them.
- **Step photos:** copied into the `step-photos` bucket. A photo whose file is missing is reported and left out.
- **Wood panels and default panels:** the name and the ten inputs. The database recomputes the results with the corrected cross-grain formula, and the report lists every panel whose E_C, target thickness or estimated mass changed. Saved spectra are attached to their frequencies. A spectrum over 1024 points is reduced by keeping the loudest point of each run, so peaks don't move, and any other invalid spectrum is left out. Panels without an owner are skipped.
- **Not yet:** saved FFT results, the analysis prompt template, reference documents and conversations. The report counts their rows.

**Settings** (the deploy workflow uses the same token name):

| Variable | Value |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | A personal access token (Supabase dashboard → Account → Access Tokens) with access to both projects. Secret. |
| `LEGACY_SUPABASE_PROJECT_REF` | The first-version project's ref, the `<ref>` in `https://<ref>.supabase.co`. |
| `SUPABASE_PROJECT_REF` | This project's ref. |

The command talks to both projects over HTTPS only: `api.supabase.com` for SQL and the API key, and both `<ref>.supabase.co` hosts for photo files. In a sandboxed environment, allow those three hosts in its network settings. The target project needs every migration in `supabase/migrations`, including `20261106120000_keep_updated_at_for_import.sql`.

**Running it:**

1. `pnpm legacy:import` runs a dry run. Review `reports/legacy-import/<time>-dry-run.md`: the counts, the administrators, the skipped accounts, the builds without a guitar type, the missing photos and the corrected panels.
2. `pnpm legacy:import --apply` runs the import. Its report ends with a post-apply check of what the project now holds. The command exits with 1 if any record failed; run it again to retry them.

The reports (Markdown, plus JSON for scripts) contain email addresses. `reports/` is git-ignored; keep them out of commits and chats. The terminal shows counts only.

**Rolling back:** the import only adds or updates records under their first-version identifiers, and the JSON report lists every one of them. Deleting the imported accounts removes their profiles, builds and panels with them. In the SQL editor:

```sql
delete from auth.users where id in ('<account id>', ...);
delete from public.default_wood_panels where id in ('<default panel id>', ...);
```

Then delete the photo folders `<build id>/` from the `step-photos` bucket (Storage in the dashboard).

**Rehearsal.** `scripts/legacy-import/rehearse.sh` runs the whole import against throwaway local stacks. It starts a first-version stack from that repository's migrations and a fresh v2 stack, seeds accounts, builds, photos and panels, then runs a dry run, an apply and a second apply. It checks sign-in with the first-version passwords, roles, steps, photos, spectra, corrected panels, the skipped email conflict, the absence of duplicates and the untouched source. It finishes by opening the imported build and panel in the app with Playwright. It needs Docker, the Supabase CLI, `psql`, `jq` and the first-version checkout:

```sh
LEGACY_REPO_DIR=~/path/to/GuitarBuilder bash scripts/legacy-import/rehearse.sh
```

The same command runs between any two local stacks with `LEGACY_DATABASE_URL`, `LEGACY_SUPABASE_URL`, `TARGET_DATABASE_URL`, `TARGET_SUPABASE_URL` and `TARGET_SERVICE_KEY` set instead of the three settings above.

## Deployment

- **Web app:** a Vercel project imported from this repository with **Root Directory** `apps/web` and the environment variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for Production and Preview (Supabase's Vercel integration creates both). The server-only `SUPABASE_SECRET_KEY` signs the part photos of a guitar shown on a story; without it the story shows the wood species. `STORY_PUSH_PUBLIC_KEY` and `STORY_PUSH_PRIVATE_KEY`, also server-only, turn on push notifications (see "Story notifications"). Every pull request gets a preview deployment.
- **Database:** `.github/workflows/deploy-db.yml` applies new migrations to the hosted Supabase project when they reach `main`. It needs the repository secrets `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF` and `SUPABASE_DB_PASSWORD`, and skips itself until they are set. It can also be run by hand from the Actions tab.
- **Auth redirects:** in Supabase, Authentication → URL Configuration, set the Site URL to the production address and allow `http://localhost:3000/**` and the Vercel preview addresses.
