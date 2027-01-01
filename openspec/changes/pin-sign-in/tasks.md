# Tasks

- [x] 1.1 `claim_pin_attempt` with its hourly count; verify with pgTAP: the 10th attempt passes, the 11th is refused, the next hour passes, and clients cannot read or change the count
- [x] 1.2 Read the PIN, and make and check the proof cookie; verify with unit tests
- [x] 1.3 Access gate: no automatic sign-in with a PIN, and a shared-account session needs the proof; verify with unit tests
- [x] 1.4 PIN screen and its server action in English and French; verify with unit and end-to-end tests: right, wrong, too many, requested URL kept, existing session, sign-out
- [x] 1.5 Document `SHARED_ACCOUNT_PIN` in `.env.example` and run `pnpm check`
