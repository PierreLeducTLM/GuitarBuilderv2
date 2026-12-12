## 1. Photos for the designer

- [ ] 1.1 Sign each wood part's cover photo in `listWoodParts` and add `photoUrl` to `WoodPart`. Verify the fake Supabase server and a unit test for the signed link and its absence

## 2. Photos on the model

- [ ] 2.1 Add the photo layout to `model3d/woods.ts`: the region of each slot in mm, the quarter turn, the cover crop and the bookmatch. Verify unit tests with a recording canvas
- [ ] 2.2 Load each photo once, make its material, fall back while loading or on failure, repaint when ready and dispose with the viewer. Verify unit tests with a fake loader
- [ ] 2.3 Pass the photo of each chosen Top, Back and Sides part from the designer to the viewer, and show "The 3D view shows this part's photo." in the Woods group in English and French. Verify component tests

## 3. End-to-end and docs

- [ ] 3.1 Write end-to-end tests: a top with a photo changes the model's pixels, the note, a part without a photo, a neck with a photo and the administrator. Capture a look screenshot for review
- [ ] 3.2 Update `README.md`
- [ ] 3.3 Run `pnpm check`, `pnpm build`, `pnpm test:e2e` and `openspec validate part-photos-on-model --strict`. Verify all pass
