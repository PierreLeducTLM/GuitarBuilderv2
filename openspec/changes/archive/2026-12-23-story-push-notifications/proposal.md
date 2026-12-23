## Why

Visitors who turn on "Get Updates" on a build story receive notifications only while the story page is open. Phones suspend a page soon after the visitor leaves it, desktop visitors close the tab, and iPhones offer no notifications to a page in a Safari tab at all, so in practice nobody is notified. The owner asked for notifications that arrive with the page closed (2026-12-23).

## What Changes

- Turning updates on subscribes the browser to push notifications for that story. They arrive with the page closed and the phone locked.
- The rule stays "a notification when the timeline gains a step"; edits and added photos do not notify.
- The database notices a new timeline step and remembers that an announcement is due. The owner's app asks the server to send it right after the save.
- Subscriptions are private: no visitor, owner or administrator can read them. They are deleted when sharing is turned off, when the build is deleted, when the visitor turns updates off, and when the browser's push service says they are gone.
- On an iPhone or iPad outside the Home Screen, "Get Updates" explains how to add the story to the Home Screen. Each story gets a web app manifest so that it opens as its own app from there.
- A story with updates on also refreshes when the visitor comes back to it.
- Without the push keys, notifications keep working as before, while the page is open.

Out of scope: notifications for edits, photos added to a step already shown, email.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `build-story-sharing`: Story Notification Switch, Live Story Updates, Story Update Notifications; new Story Update Subscriptions, Story on the Home Screen.

## Impact

- `supabase/migrations`: tables `story_subscriptions` and `story_announcements`, their functions and a trigger on `builds`; pgTAP tests; `packages/db` types.
- `apps/web`: story worker, story page, a route `/builds/<id>/announce`, a manifest route, the step store, messages in English and French.
- New dependency `web-push` (MPL-2.0), server-side only.
- New server-side variables `STORY_PUSH_PUBLIC_KEY` and `STORY_PUSH_PRIVATE_KEY`; sending also uses `SUPABASE_SECRET_KEY`.
- Notifications pass, encrypted, through the push service of the visitor's browser (Google, Apple, Mozilla or Microsoft).
