# Design

## Context

This is step 3 of the guitar designer roadmap (`openspec/changes/archive/2026-12-12-guitar-design-core/design.md`). The owner's decision of 2026-12-12 set its scope: "A parts catalogue with photos; a top or back can link to its measured wood panel. No stock quantities or prices." Step 4 will apply inventory parts to the 3D model and check that they fit, so this change records what step 4 needs: a category that maps to a model part, a species that maps to a finish, and the dimensions to check.

The owner asked for this step to be built without waiting for answers. The choices the owner would normally make are listed under "Decided without the owner", for review after the fact.

### What exists

- **Library and detail patterns.** The designs library (`guitar-design`) and the wood panel calculator are the nearest precedents:
  - typed columns with value checks;
  - owner policies;
  - a Server Component page reading the data;
  - a client component holding the inputs as typed strings, with an explicit "Save";
  - the unsaved-changes guard (`useNavigationGuard`, `beforeunload`), the confirm dialog and toasts.
- **Step photos** (`build-sequence`) are the precedent for uploads:
  - files go straight from the browser to Storage, named `<time>_<random>.<ext>` (`apps/web/src/lib/sequence/photos.ts`);
  - the row records the names in order;
  - the gallery uses `Lightbox` from `@gb/ui`.

  Their bucket is public, because the build story shows them. Part photos are not shared anywhere, so they need not be public.
- **The fake Supabase server** (`apps/web/e2e/fake-supabase.ts`) handles REST for builds, wood panels and designs, and Storage for the public `step-photos` bucket only.

## Goals / Non-Goals

**Goals:**
- Every `parts-inventory` requirement, in English and French and in both themes.
- Every access and value rule enforced in Postgres and Storage policies, with pgTAP tests.
- Data that step 4 can read without a migration: category, species, dimensions and pieces.

**Non-Goals:**
- No quantities, prices, suppliers or purchase dates (owner decision).
- No link between a part and a design or a build; step 4 assigns parts to a design.
- No image editing, cropping or resizing; the browser shows the stored file.
- No sharing of parts, and no administrator access.

## Decisions

### 1. One `parts` table, photo names in an array

`public.parts` has:
- `id`, `owner_id`, `name` and `category`;
- `species`, `length_mm`, `width_mm`, `thickness_mm`;
- `pieces`, `wood_panel_id`, `notes`;
- `photos text[]`;
- `created_at` and `updated_at`.

Categories and species are text codes with check lists. The value rules are table checks:
- the ranges;
- species and panel only on a wood category;
- at most 8 photos;
- the file-name pattern;
- no repeated name.

Photo names live in the row, as step photos do, rather than in a separate table:
- the count limit and the order are one check and one column;
- the page needs the part and its photos together anyway.

Alternative: a `part_photos` table. It would give a row per photo, but needs a second insert per upload and a trigger for the limit.

### 2. A private bucket and signed links

The `part-photos` bucket:
- is private;
- accepts `image/jpeg`, `image/png` and `image/webp`, up to 10 MB (`file_size_limit` 10485760).

Objects live at `<part id>/<file>`. `public.is_own_part_photo_path(name)` checks that the path has one folder, that the folder is a part the caller owns, and that the file name matches the stored pattern. The insert, select and delete policies on `storage.objects` all use it.

The part page is a Server Component. It reads the part, then asks Storage for signed links valid for 3600 seconds, in one `createSignedUrls` call. A client that just uploaded a photo asks for that photo's link the same way. A link that expires while the page stays open is accepted: a reload signs again.

An upload follows step photos:
1. Upload the files.
2. Update the row's `photos` with the new names appended, by id.
3. If the update fails, remove the uploaded files.

A deletion runs the other way:
1. Update the row without the name.
2. Remove the file.

The row is never left pointing at a missing file. A leftover file is harmless, because nobody else can see it. Deleting a part removes its files first, while the path policy can still see the part, then the row.

When a user is deleted, the parts cascade, but their files stay in the bucket. That matches step photos and is recorded in the README.

### 3. Owner only

Policies on `public.parts` are `owner_id = auth.uid()` for select, insert, update and delete. Unlike designs and wood panels, administrators get no read access. This is decided without the owner: parts are photos of a person's bench, and nothing in the specs needs an administrator to read them.

Column grants let clients write everything except `id`, `owner_id` and the timestamps. `created_at` stays fixed and `set_updated_at` moves `updated_at`.

### 4. The wood panel link

`wood_panel_id` references `public.wood_panels` with `on delete set null`.
- **Owner check.** The insert and update policies' `with check` require that the panel is null or owned by the caller. Referential actions bypass RLS, so a panel deleted by its owner clears the link.
- **Panel summary.** The part page reads the linked panel's name and `target_thickness_mm`, under the panel's own policies. The panel picker lists the user's own panels, newest first, with the query of the wood calculator.

### 5. The catalogue lives in the app, checked against the migration

`apps/web/src/lib/parts/catalog.ts` exports:
- `PART_CATEGORIES` (fifteen codes in order), `WOOD_CATEGORIES` and `SPECIES` (nine codes);
- `PART_LIMITS` (length 1 to 1500, width 1 to 600, thickness 0.1 to 150, notes 2000, photos 8, file size 10 MB, the three media types).

A unit test reads the migration and fails if its lists or bounds differ, as `limits.test.ts` does for designs. Labels come from `parts.category.*` and `parts.species.*` in both catalogs.

Step 4 will map these codes to model parts and finishes. Keeping them in one module lets it import them.

### 6. Pages and components

- **`/parts`.** `page.tsx` is a Server Component reading the own parts with their first photo's signed link. `PartsLibrary` is a client component holding the category filter. Its cards follow `DesignCard`: the cover image at a fixed square, the chips and the dimensions in the mono font. `loading.tsx` shows "Loading parts...".
- **The New Part dialog** follows `NewDesignDialog`:
  - it inserts `{ name, category }` and selects the id;
  - a ref guards double submission;
  - on success it pushes `/parts/<id>`.
- **`/parts/[id]`.** `page.tsx` reads the part, its signed photo links and the own panels. A missing or foreign part redirects to `/parts` with `redirect`, which replaces the entry. `loading.tsx` shows "Loading part...".
- **`PartEditor`.** It holds the inputs as strings and validates with `validatePart` from `lib/parts/form.ts`. "Save" sends an update by id and treats zero rows as a failure. The unsaved guard follows the designer. The menu holds "Delete Part".
- **`PartPhotos`.** It is adapted from `StepPhotos`, with the count, the limits checked before any upload, the confirm before deleting and signed links.

### 7. Validation shared by the app and the fake server

`lib/parts/form.ts` turns the inputs into a `PartValues` object or a list of field errors. The fake server imports the same module to refuse what the database refuses, as it does for designs with `validateDesign`. The pgTAP suite remains the proof of the server rules.

### 8. Navigation

Parts joins `destinations` in `routes.ts`, between Designs and Wood panels, with the lucide `Package` icon:
- `classifyPath` accepts `/parts` and `/parts/<uuid-like segment>`;
- the Tools page lists Parts with "Wood and hardware on your bench, with photos.";
- the sidebar and the tab bar follow from `destinations`.

### 9. The fake server

The fake server learns:
- `parts` (list with owner filter and order, single by id, insert, update and delete returning);
- the `part-photos` bucket (upload with the type and size checks, remove, `POST /storage/v1/object/sign/part-photos` and the signed `GET`);
- failure switches for the list, insert, update, delete and uploads.

Every handler checks ownership through the part, as the policies do.

## Decided without the owner

The owner asked for the work to continue without questions. These choices are open to review:
- **Category list.** Fifteen categories, seven of them wood, with the French names in the spec. "Filets" for binding and "Sillet de tête" for the nut follow common French luthier usage.
- **Species list.** Nine species, with "Other wood" for the rest. A finer species (Sitka, Engelmann, Indian or Brazilian rosewood) goes in the name or the notes.
- **Ranges.** Length up to 1500 mm, so a one-piece neck blank fits. Width up to 600 mm, so a one-piece top or back fits. Thickness from 0.1 mm, so veneers fit, up to 150 mm, so a neck blank fits.
- **Pieces.** 1 or 2, for bookmatched tops, backs and side pairs. The width is one piece's width.
- **Administrators.** No access to other users' parts.
- **Photos.** 8 photos per part, 10 MB per file, JPEG, PNG or WebP. HEIC is refused; phones that shoot HEIC convert when sharing a file to the browser.

## Risks / Trade-offs

- **[Signed links expire]** → An hour covers a working session. A reload signs again. The links are never stored.
- **[Orphan files]** → A failed row update after an upload removes the new files. A failed removal after a row update leaves a file nobody can see. The README records the cleanup query.
- **[Account deletion leaves files]** → Same as step photos. A Storage cleanup job can follow, for both buckets at once.
- **[HEIC refused]** → Recorded above. Adding `image/heic` later is a one-line change to the bucket, the check and the catalogue, but browsers other than Safari cannot display it.

## Migration Plan

- **Forward:** one additive migration with the table, its checks, the trigger, the policies, the grants, the bucket, its path function and three Storage policies. Then regenerate `@gb/db` types by hand, as before.
- **Rollback:** drop the policies, the function, the bucket (after emptying it) and the table.
