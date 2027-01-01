# Design

## Decisions

1. **The PIN is a setting, not code.** `SHARED_ACCOUNT_PIN` sits beside the shared account's email and password. The browser only learns that a PIN is asked for.
2. **A proof cookie next to the session.** The right PIN sets an HTTP-only cookie holding an HMAC of the PIN, keyed with the shared account's password. The access gate treats a shared-account session without it as no session. This covers sessions opened before the PIN existed, and changing the PIN asks every device again. Sessions of other accounts do not need it.
3. **Attempts are counted in the database, before the check.** Serverless instances share no memory. `claim_pin_attempt` counts at most 10 per clock hour over everyone, which makes trying all PINs take about 40 days. If it cannot count, the PIN is refused.

## Risks

- Someone can use up the attempts and keep new devices out for the rest of the hour. Devices already signed in are not affected.
- The gate protects the app's pages and routes. A session token taken from a browser before the PIN existed still works directly against the database until the account's sessions are revoked in Supabase. Changing the account's password and signing its sessions out closes that.
- A PIN is weaker than a password. Everyone who knows it has the same access.
