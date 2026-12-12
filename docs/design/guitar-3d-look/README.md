# Guitar 3D look references

These images are the look bar for the 3D view of a design (`openspec/specs/guitar-3d-view`, requirement "Approved Look"). The owner approved them on 2026-12-12, when the `guitar-3d-view` change was proposed.

They were captured from a throwaway prototype (`prototype.html`): plain three.js r147 fed with the real `@gb/geometry` output for the Orchestra and Dreadnought defaults of a steel-string design. The prototype is reference material only. Read it for the look and the part list; don't port it line by line. Its neck is thicker than the spec (26.5 mm instead of 21 mm at the nut, fretboard included), and its light intensities use three.js's older units.

| File | Shape | View |
|---|---|---|
| `01-orchestra-three-quarter.webp` | Orchestra | Three-quarter |
| `02-orchestra-front.webp` | Orchestra | Front |
| `03-orchestra-side.webp` | Orchestra | Side |
| `04-orchestra-back.webp` | Orchestra | Back |
| `05-orchestra-headstock.webp` | Orchestra | Headstock |
| `06-orchestra-bridge.webp` | Orchestra | Bridge |
| `07-dreadnought-three-quarter.webp` | Dreadnought | Three-quarter |
| `08-dreadnought-side.webp` | Dreadnought | Side |
| `09-orchestra-reflection-lines.webp` | Orchestra | Three-quarter, reflection lines on |
| `10-dreadnought-reflection-lines-side.webp` | Dreadnought | Side, reflection lines on |

Depths in the prototype are the spec's defaults: Orchestra 92 mm at the neck end and 105 mm at the tail, Dreadnought 100 mm and 124 mm.

To compare the real 3D view with these images, capture it with the review script described in the main README ("Designs" section). When the look changes on purpose, replace these images in the same change, after the owner approves the new captures.
