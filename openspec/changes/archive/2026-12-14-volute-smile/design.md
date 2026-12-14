## Context

Behind the nut, the volute's back blended from its crest into the headstock's back at the same rate across the section. A rounded section is deepest at its centre, so its centre stood proud of the headstock's back longest: from the back, the volute's end was a dome. The veneer tab ended 1.5 mm further at its centre than at its sides, nearly straight, and left 25° of each side uncovered.

## Goals / Non-Goals

**Goals:** a smile from the back, with and without a back veneer. **Non-Goals:** the volute's depth, length or side profile; the heel.

## Decisions

- **The centre blends sooner.** `voluteWeight` takes the place across the section (`across`, 0 at the centre, 1 at the sides): behind the nut its blend length is `VOLUTE_SMILE + (1 − VOLUTE_SMILE)·across²` of the full one, with `VOLUTE_SMILE` 0.4. Each section keeps one depth at its centre and gains `sideDepth`, the depth with the sides' weight; `neckPoint` mixes them by cos² of the angle. Towards the body both are equal, so the shaft and the volute's front are unchanged.
- **A nearly flat crest.** The section's flatness at the crest goes from 0.5 to `VOLUTE_CREST_FLAT` 0.85: a rounder crest stays inside the headstock's slab near its edges, which rounds the volute's corners back into a dome.
- **The veneer's smile.** The tab covers to 9° from each edge, with 4 mm corners, and ends 8 mm further behind the crest at its sides than at its centre.

## Risks / Trade-offs

- A flatter crest makes the volute's sides a little squarer from three-quarter views. 0.85 keeps the smile with less of a crease than fully flat.
