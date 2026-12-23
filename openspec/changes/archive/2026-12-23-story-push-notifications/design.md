## Context

The page itself shows notifications today, on a Realtime signal. A closed or suspended page receives no signal. The live path itself works (checked on 2026-12-23 against a local Supabase stack).

## Goals / Non-Goals

**Goals:** notifications with the page closed, on desktop, Android and iPhone Home Screen apps; no way to read or abuse subscriptions.

**Non-Goals:** a retry queue, notifications for edits, offline pages.

## Decisions

### 1. Web Push with VAPID keys, through the `web-push` package

It is the only browser mechanism that wakes a closed page's worker. The encryption (RFC 8291) and signing (RFC 8292) are left to the maintained library. The public key is passed from the server page to the browser, since it is public by design; the private key stays on the server. The contact in the signature is the site's own address.

### 2. The database decides what is announced

A trigger on `builds` compares the timeline's step keys before and after an update (`story_step_keys`: completed, documented, applying to the variant). When a shared build with subscriptions gains a key, it stores one pending row in `story_announcements`. No baseline is needed, and every way of changing a build is covered.

*Alternative:* comparing counts on the server at each save. Rejected: it needs a stored baseline, and gets a removed-then-added step wrong.

### 3. The owner's app asks the server to send

After saving a completed step, the browser calls `POST /builds/<id>/announce` with `keepalive`. The route checks ownership with the caller's session (`build_share_token`), then claims the pending announcement with the secret key (`claim_story_announcement`, which deletes it atomically), so that two calls send once. If the call is lost, the next save sends the pending announcement.

*Alternative:* `pg_net` calling the app from the trigger. Rejected: it needs the site's address and a secret stored in the hosted database.

### 4. Subscriptions are write-only

`story_subscriptions` has RLS on, no policy and no grants. Visitors go through `subscribe_to_story(token, …)` and `unsubscribe_from_story(token, endpoint)`; only `service_role` reads. At most 200 per build.

The server sends requests to addresses that visitors supply, so a check constraint admits only the browsers' push services over HTTPS. This prevents using the server to reach other hosts. `web-push` follows no redirects.

### 5. One notification, from the worker

With a push subscription the page only refreshes; the worker shows the notification. Without one (no keys, or a browser that refuses), the page shows it as before, and the visitor who has just turned updates on is told that the page must stay open. Both use the tag `story-<token>`.

The worker takes over at once (`skipWaiting`), since a visitor's older worker does not know about pushes.

The browser has one push subscription for all stories, so turning a story off deletes only its row.

### 6. iPhone and iPad

Safari offers notifications only to Home Screen apps. `/story/<token>/manifest.webmanifest` gives the story a name, its own start address and `display: standalone`.

## Risks / Trade-offs

- A failed send is not retried by the app; push services themselves hold a message for a day for offline devices.
- Changing the push keys invalidates every subscription. Visitors are subscribed again at their next visit.
- A visitor with the token can register up to 200 subscriptions and use up the build's places. Others then fall back to notifications while the page is open.
