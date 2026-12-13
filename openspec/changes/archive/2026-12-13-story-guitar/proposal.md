## Why

A luthier shares a build with clients through its public story, but the story shows only the work done so far. The guitar being built, as designed, is in the designer, which only the owner can open. The luthier wants clients to see the finished guitar: a few views of it on the story, and a 3D view they can turn themselves.

## What Changes

- The share dialog gains a "Show the guitar" switch, offered while sharing is on and when the build has a linked design. It is off by default and only the owner can turn it on.
- With it on, and a steel-string linked design, the story shows "The Guitar": five views of the design (Three-quarter, Front, Back, Playing position, Headstock), rendered in the visitor's browser with the design's woods, part photos, rosette and pickguard. A view opens full size.
- "Open the 3D viewer" opens `/story/<token>/guitar`, a standalone page with only the 3D viewer: preset views, reset, reflection lines and full screen, without the app's navigation or the designer.
- A new server function gives a story's guitar to anyone with the token, and nothing else of the design or its parts. The app's server signs short-lived links to exactly the part photos the model shows, with a server-only key.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `build-story-sharing`: new requirements Show the Guitar Switch, Story Guitar Photos, Story 3D Viewer and Anonymous Guitar Access; Story Hidden Information allows the guitar.
- `design-woods`: Part Photo Privacy on the Model allows the photos of a guitar shown on a story.
- `app-shell`: Public Build Story Route covers the 3D viewer's URL.

## Impact

- `supabase/migrations`: `builds.share_design` and `get_story_guitar(token)`, with pgTAP tests; `packages/db` types.
- `apps/web`: the share dialog's switch, the story's guitar section and photo renderer, the viewer page, the server loader that signs part photos (`SUPABASE_SECRET_KEY`, or the legacy `SUPABASE_SERVICE_ROLE_KEY`, server-side only), the fake Supabase server, English and French messages.
- Unit, component and end-to-end tests, a review capture, `README.md`, `.env.example`.
