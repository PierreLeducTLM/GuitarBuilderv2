## 1. Geometry and tokens

- [x] 1.1 Add `templates.ts` to `@gb/geometry`: the paper sizes, `tileSheets`, `markOnTile`, `bodyTemplate` (whole or half) and `neckTemplate`. Verify unit tests: one page, one millimetre more, orientation, the orchestra and dreadnought worked examples, every cross on two pages, and the template contents
- [x] 1.2 Add the print block to the generated tokens: the light theme in print whatever the theme. Verify the tokens test

## 2. Print page

- [x] 2.1 Add the route `/designs/[id]/print` with the existing access (owner or administrator, else `/designs`), the page bar back to the designer, the options (paper with its default and memory, outputs, whole or half body), the instructions and the Print button. Verify component tests
- [x] 2.2 Draw the printable fret table, the body and neck templates, the first sheet of each template and its pages, with the print styles (named pages, sheets of the paper's size, shell chrome hidden). Verify component tests for the labels, page counts and template contents
- [x] 2.3 Add "Download SVG" for each template. Verify a component test of the file name and the mm size
- [x] 2.4 Add "Print and templates" to the designer's "More actions" (also read-only), asking first with unsaved changes. Verify component tests
- [x] 2.5 Add every message in English and French

## 3. End-to-end and docs

- [x] 3.1 Write end-to-end tests: opening from the designer, the discard dialog, the options, the SVG download, printing to PDF with the page count, French, and the phone layout
- [x] 3.2 Update `README.md` and `CLAUDE.md` (21 capabilities)
- [ ] 3.3 Run `pnpm check`, `pnpm test:db`, `pnpm build`, `pnpm test:e2e` and `openspec validate design-outputs --strict`. Verify all pass
