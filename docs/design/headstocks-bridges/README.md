# Headstock and bridge shapes: captures

`shapes.webp` shows the headstock and bridge shapes on an Orchestra (steel-string defaults). It was captured with `pnpm --filter @gb/web look` (`apps/web/look/capture.look.ts`) for the `headstocks-bridges` change.

Columns: the plan, the 3D "Headstock" view and the 3D "Bridge" view.

| Row | Headstock | Bridge |
|---|---|---|
| 1 | Tapered | Rectangle: a flat block, corners rounded 3 mm |
| 2 | Crowned | Pyramid: the ends slope down over their last 16 mm |
| 3 | Traced (a sample outline) | Belly: the default, unchanged |

The paddle headstock and the belly bridge are the shapes of the approved look (`docs/design/guitar-3d-look/`).
