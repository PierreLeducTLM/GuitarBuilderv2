## Context

The neck was a series of sections across the neck (y constant) whose depth grew into the heel (`heelWeight`, a smoothstep) and about the nut (`voluteWeight`, a smoothstep both ways). Sections across the neck cannot draw a near-vertical heel face with rounded corners, and the smoothsteps give convex humps where the owner's guitar has concave curves.

## Decisions

### 1. The heel is a sweep along its profile

The neck's back at the centreline follows a profile in the y–z plane: the shaft, then a quarter circle of radius R (concave, its centre outside the wood), then a vertical face down to the cap. The heel's section at each point of the profile lies across the profile, in the plane of x and the profile's inward normal. A section is the profile's point set back along that normal by E(x); E blends from the shaft's rounded section to the style's face plan through the fillet. The section's ends meet flat side panels at ±W, which close the heel against the fretboard and the body. The last section is horizontal: with the side panels it outlines the cap.

- R = min(0.55 × heel length, the drop from the shaft to the cap); the foot, the cap's length along the neck, is the heel length less R. For the owner's heel, 50 mm long, that is a 27.5 mm fillet and a 22.5 mm foot, as measured on their photo.
- Face plans: Rounded, a rounded U 12 mm deep, narrowing to 88 % at the cap; Pointed, a V 14 mm deep, narrowing to 65 %; Square, flat with 9 mm corners, flaring 6 mm each side over the last 18 mm.
- The sweep is computed in `@gb/geometry` (`heelSurface`), so it is tested without three.js; the web only meshes it.

Alternative: a loft of horizontal slices for the heel. Rejected: its top cannot meet the neck's rounded back without a step.

### 2. The volute is a cove up to a crest

Towards the body, the extra depth is V (1 − k)², with k the distance from the nut over 65 % of the length: steepest at the crest, tangent to the shaft at its end. Behind the nut, the depth goes from the crest's to the headstock back's with a smoothstep over the rest, so it meets the headstock's back tangentially. The scenario's numbers hold: 5 mm at the nut, the shaft's depth 26 mm from it for a 40 mm volute.

### 3. The back veneer covers the volute

With a back veneer and a volute, the veneer is a tab laid 0.3 mm over the neck's back, from under the headstock to the crest, in the veneer's material and merged with the headstock back's mesh. It covers the back between 25° from each edge of the section, so the volute's sides stay the neck's wood, as on the owner's guitar. Its end is 1.5 mm further towards the body at the centre than at its sides, with 7 mm rounded corners: seen from behind, a rounded tab. The 0.3 mm shows as the veneer's lip at the crest.

## Risks / Trade-offs

- The side panels are flat between the sections' ends: the neck's sides stay flat through the heel, as on the owner's guitar.
