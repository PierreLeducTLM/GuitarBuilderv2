# Design

## Context

- A step stores its technical record, notes and measurements in `builds.sequence_state`. A measurement holds a spectrum and, in Instrument mode, the Air, Top and Back resonances with their Q.
- A build links to a design (`builds.design_id`). A design's wood slots point to parts, and a part may point to a wood panel with its tap-tone results. That is the only path from a build to a panel.
- No AI feature exists in the code. `knowledge-assistant` and the wood analysis are specified but not built, and say that the key and model come from the operator.
- While the sign-in screen is set aside, every visitor uses one shared account (`SHARED_ACCOUNT_EMAIL`), so anyone with the site's address could start paid AI requests.

## Goals / Non-Goals

**Goals:** exact figures; words the owner can correct; pictures ready to post from a phone; a bounded cost.

**Non-Goals:** see the proposal. Also no streaming of the text, and no shared AI layer beyond a small Gemini client that `knowledge-assistant` can reuse later.

## Decisions

### The app computes, the AI writes

The server builds a list of possible cards, each with named figures already formatted for the chosen language. The AI answers with JSON: which cards, in which order, and their words, where a figure is written as its name in braces, such as `{top}`. The server refuses an unknown card, an unknown name, or any digit outside braces, asks once more with the reason, and then gives up with an error. It then replaces the names with the figures.

*Alternative:* let the AI write numbers and compare them afterwards. Rejected: rounding, units and ranges make the comparison unreliable. *Limit:* a number in words ("two taps") is not caught. The prompt forbids it and the owner reads the text before posting.

### No general target ranges

The example's box often gives a target range. Those ranges are that luthier's own. Left alone the AI would invent some, so the prompt forbids them and the box compares the build with itself: before and after, calculated and made, design and result. The owner can type a range.

### One card, one picture

Each card is drawn on the server with `next/og`, and the page shows that same picture, so what is seen is what is posted. Editing happens in a form beside it. *Alternative:* draw in the browser and capture it. Rejected: fonts and wrapping differ between browsers, and capture is unreliable on phones. `next/og` cannot read `woff2`, so the two fonts are added as `ttf` or `woff` files on the server. It has no CSS variables, so the colours are read from the `packages/ui` tokens in TypeScript or generated from them, never typed as hex in the app.

### Stored as a snapshot

`build_summaries` has one row per build: language, workshop name, post text and the cards as JSON, each with its final words and the data of its drawing (a spectrum is reduced to at most 200 points). Later changes to the build do not alter a summary until the owner writes it again. Owners write their row under a policy, like `builds`; a check function limits its shape and size.

### Cost limit in the database

`claim_ai_request(build id)` checks that the caller owns the build and counts the request, at most 20 per account per day (UTC). The server calls it before Gemini, so neither a direct call nor two requests at once pass the limit. A failed request counts too.

### Gemini

- `@google/genai`, with a JSON schema for the answer. Google's examples (read 2027-01-01) use `interactions.create`. The installed version's types decide the exact fields, and the request must turn off storage at Google if that API stores requests by default.
- Default model `gemini-3.8-flash`, listed as stable on that date; `GEMINI_MODEL` replaces it. A request stops after 60 seconds. Only an overloaded model (HTTP 503) is asked again, after 2, 4, 8 and 16 seconds: seen in production on the first day, and Google calls it temporary.
- Notes and remarks are data: the prompt says to ignore instructions in them. The worst result is poor text, which the owner reads first.

## Risks / Trade-offs

- **Wrong explanations.** The AI can state poor acoustics with exact figures. → It explains only the given figures, in careful words, and the page reminds the owner to check the text before posting.
- **A private remark shows up.** Remarks are sent so that the AI understands choices. → It is told not to mention mistakes, repairs, people or prices, and nothing is published by the app. This is an instruction, not a guarantee.
- **Too little data.** Older builds have no technical record. → With fewer than 3 possible figure cards the page lists what to record, and no request is made.
- **Names in notes.** A note may contain a client's name. → The page says what is sent before the first request.

## Migration Plan

Apply the migration, set `GEMINI_API_KEY`, then deploy. Without the key the page works except for writing. To roll back, deploy the previous version; the tables can stay.
