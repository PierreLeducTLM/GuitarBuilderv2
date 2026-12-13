## Context

A build can be shared through a public story (`/story/<token>`), served from `get_build_story(token)`, a security-definer function that anyone with the token may call. A build can link one of its owner's designs (`builds.design_id`). The designer's 3D view (`ModelViewer`, `createStage`) shows a steel-string design with the owner's woods and part photos. Part photos are in the private `part-photos` bucket: the designer gets signed links to the owner's own photos, made with the owner's session.

## Goals / Non-Goals

**Goals:** the owner chooses to show the linked design on the story; visitors see five views of it and can open a standalone 3D viewer; the server gives out nothing of the design or its parts beyond what the model shows.

**Non-Goals:** dimensions, plan, numbers or warnings on the story; a classical guitar in 3D (the 3D view is steel-string only); stored images; live re-rendering when the design changes while the story is open.

## Decisions

1. **Opt-in per build.** `builds.share_design boolean not null default false`, read and changed by the owner through column grants under the builds policies (administrators read but cannot change it). It is kept when sharing is turned off and on. The switch is offered only while sharing is on and when a design is linked.
2. **One function for the guitar.** `get_story_guitar(p_token uuid) returns jsonb`, security definer, granted to `anon` and `authenticated`. It answers only when sharing is on, the token matches, `share_design` is on, and the linked design is steel-string; otherwise null. It returns the design row without its id, owner, name, dates or part ids, and for each chosen wood or trim part only: its slot, species, pieces, its id and the one photo name the model uses (the cover of a Top, Back or Sides part, the marked photo of a prepared rosette or pickguard), and a prepared part's marks.
3. **Signing on the server.** The story's server component calls the function, then signs the returned photo paths for one hour with a Supabase client made from a server-only secret key (`SUPABASE_SECRET_KEY`, or the legacy `SUPABASE_SERVICE_ROLE_KEY`). The key never reaches the browser and is used for nothing else. It signs exactly the paths the function returned. Without the key, or if signing fails, the model shows the species finish (Part Photos on the Model: a photo that cannot be loaded). Anonymous visitors cannot sign storage links themselves, and a storage policy for them would let anyone list the shared photos, so this stays a server check.
4. **Photos rendered in the browser.** "The Guitar" section loads three.js only when shown. One stage, on a canvas outside the page's flow at 720 × 960 pixels, waits for the part photos to load, then renders each of the five presets and keeps it as a JPEG image. The images are shown in a grid; a click opens the lightbox with previous and next. Without WebGL, the section says the 3D view is unavailable.
5. **Standalone viewer.** `/story/<token>/guitar` loads the same data and shows `ModelViewer` filling the window, with the build name, a link back to the story, and the viewer's own controls. It is outside the app shell, like the story.
6. **What the story reveals.** The guitar is the only new thing a visitor sees. The design's numbers, name, parts' names, notes and sizes, and every other photo stay private.

## Risks / Trade-offs

- A deployment without the secret key shows the species finish on the story. `.env.example` and the README name the variable; Supabase's Vercel integration usually provides it.
- Rendering five views takes a second or two on a phone. The section shows "Preparing the photos…" meanwhile, and the timeline does not wait for it.
- A signed link is readable by whoever has it for an hour, like a story's step photos, which are public.
