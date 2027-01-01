# Proposal

## Why

With the shared account, anyone who finds the address can read and change every build, and spend the AI requests. The owner wants a barrier that is quicker than an email and a password: one PIN for everyone they let in.

## What Changes

- The operator can set a PIN for the shared account, server-side only. The sign-in screen then asks for that PIN alone.
- The right PIN signs the device in to the shared account. The device stays signed in until it signs out or the PIN changes.
- Devices that were signed in to the shared account before the PIN existed must enter it too.
- At most 10 PINs can be tried per hour, over all devices, because a 4-digit PIN has only 10,000 possibilities.
- "Sign Out" is offered again while a PIN is set.
- Without a PIN nothing changes. Public build stories stay public.

## Capabilities

### Modified Capabilities

- `app-shell`: Authenticated Access Gate, Sign Out From the Shell.
- `user-auth`: Authentication Configuration, and a new PIN Sign-In.

## Impact

- `apps/web/src/proxy.ts`, the sign-in page, the You page, `.env.example`, and a migration that counts the attempts.
- Deployments set `SHARED_ACCOUNT_PIN`. The repository is public: the PIN must never be committed.
- The migration must be applied first; without it no PIN is accepted.
