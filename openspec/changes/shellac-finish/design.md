## Context

`createWoodMaterials` draws a part's cover photo on a canvas (`drawPhoto`), which becomes the colour map of a clear-coated `MeshPhysicalMaterial` rendered with ACES tone mapping. The species textures (`finish.ts`, tokens in `@gb/ui`) are drawn in finished colours; photos are of bare wood, so they read pale.

## Goals / Non-Goals

**Goals:** a photo shown as the finished board, under blonde shellac: little change on spruce and maple, a large one on rosewood, more contrast between dark and light figure.

**Non-Goals:** a choice of finish (one finish, blonde shellac); changing the species finishes; changing the stored photo.

## Decisions

1. **Wetting as Kubelka–Munk.** A finish fills the surface's pores, so less light is scattered back before it enters the wood: the board's absorption-to-scattering ratio K/S rises. Per channel, in linear light, with R the bare reflectance: `k = (1 − R)² / (2R)`, `k' = f·k`, `R' = 1 + k' − √(k'² + 2k')`. A constant f darkens light woods too much or dark woods too little, so f grows with the bare pixel's darkness: `f = 1 + 2.9·(1 − Y)^1.4`, Y its linear luminance (Rec. 709). Fitted to bare and finished colours: spruce (222, 206, 170) → (213, 190, 141), rosewood (140, 95, 75) → (95, 55, 39), mahogany (185, 125, 95) → (150, 84, 56), maple (230, 215, 190) → (224, 203, 165).
2. **Blonde shellac tint.** The film's transmission, light going in and out, multiplies the wet reflectance by (1, 0.965, 0.86) in linear RGB: a pale amber.
3. **Applied once per drawn photo**, on the canvas pixels (`getImageData`), before the texture is made; a 1024 × 2048 canvas takes a few tens of milliseconds. The rosette and pickguard photos are not changed: they are prepared from photos of finished trim.

## Risks / Trade-offs

- A photo taken already oiled or finished is darkened again; the owner photographs bare boards.
- The constants are fitted to typical colours, not measured on the owner's woods; they can be tuned in one place.
