# Spec Delta

## ADDED Requirements

### Requirement: PIN Sign-In
When a PIN is set for the shared account, the sign-in screen SHALL ask for the PIN alone, with "Enter your PIN", a "PIN" field and "Sign In". The server checks it, and the right PIN signs the device in to the shared account at the requested URL. The device stays signed in until it signs out or the PIN changes. All text is available in English and French.

#### Scenario: Right PIN
- **GIVEN** the visitor opened `/chat` and was asked for the PIN
- **WHEN** the visitor enters the right PIN
- **THEN** the Chat section is displayed at `/chat`
- **AND** the PIN is not asked for again on this device

#### Scenario: Wrong PIN
- **WHEN** the visitor enters another PIN
- **THEN** "Wrong PIN" is shown and the visitor is not signed in

#### Scenario: Too many attempts
- **GIVEN** 10 PINs were tried in the current clock hour, over all devices
- **WHEN** a visitor tries another, even the right one
- **THEN** it is refused with "Too many attempts. Try again in an hour."

#### Scenario: Device signed in before the PIN was set
- **GIVEN** a device with a session of the shared account that never entered the current PIN
- **WHEN** it opens `/builds`
- **THEN** the PIN is asked for

#### Scenario: Attempts cannot be counted
- **WHEN** the system cannot count an attempt or sign in to the shared account
- **THEN** the visitor is not signed in and "An unexpected error occurred" is shown

## MODIFIED Requirements

### Requirement: Authentication Configuration
The system SHALL let the operator configure: the authentication service endpoint and its public client key, whether new sign-ups are allowed, whether email verification is required, the site address used in verification-email links, and optionally a shared account that every visitor is signed in to (see app-shell: Authenticated Access Gate), with an optional PIN (PIN Sign-In). Missing endpoint or key configuration SHALL stop the application from starting.

#### Scenario: Sign-ups disabled
- **GIVEN** the operator has disabled new sign-ups
- **WHEN** a visitor submits the sign-up form
- **THEN** the authentication service rejects the registration and its reason is shown

#### Scenario: Partial shared account
- **GIVEN** the shared account is configured only when both its email address and password are set
- **AND** the operator has set the email address but not the password
- **WHEN** a visitor without a session opens `/builds`
- **THEN** the sign-in screen is shown

#### Scenario: Shared account password stays on the server
- **GIVEN** a shared account is configured
- **WHEN** any page is sent to the browser
- **THEN** the shared account's password is not part of anything the browser receives

#### Scenario: PIN stays on the server
- **GIVEN** a PIN is set for the shared account
- **WHEN** any page is sent to the browser
- **THEN** the PIN is not part of anything the browser receives
