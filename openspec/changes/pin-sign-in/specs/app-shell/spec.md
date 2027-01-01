# Spec Delta

## MODIFIED Requirements

### Requirement: Authenticated Access Gate
The system SHALL require a signed-in session for every URL except the public build-story URL, and SHALL show the sign-in screen (see user-auth) instead of the shell to a visitor without one. The requested URL is kept and shown after signing in, subject to this capability's redirect and admin-only rules. With a shared account and no PIN (see user-auth), the system SHALL instead sign the visitor in to it on the server; with a PIN, the sign-in screen asks for it.

#### Scenario: Visitor without a session opens a section URL
- **GIVEN** no signed-in session exists in the browser
- **AND** no shared account is configured
- **WHEN** the visitor opens `/builds`
- **THEN** the sign-in screen is shown
- **AND** no navigation, header or section content of the shell is shown

#### Scenario: Signing in keeps the requested section
- **GIVEN** the visitor opened `/chat` and was shown the sign-in screen
- **WHEN** the visitor signs in successfully
- **THEN** the Chat section is displayed at `/chat`

#### Scenario: Shared account configured
- **GIVEN** a shared account is configured without a PIN
- **AND** no signed-in session exists in the browser
- **WHEN** the visitor opens `/builds`
- **THEN** the visitor is signed in to the shared account
- **AND** the Builds section is shown with the shared account's builds

#### Scenario: Sign-in URL with a shared account
- **GIVEN** a shared account is configured without a PIN
- **WHEN** the visitor opens `/sign-in`
- **THEN** the sign-in screen is never shown, and the visitor is sent on to the requested URL, or to the Builds section at `/builds` when none was kept

#### Scenario: Shared account sign-in fails
- **GIVEN** a shared account is configured without a PIN
- **AND** signing in to it fails
- **WHEN** a visitor without a session opens `/builds`
- **THEN** the sign-in screen is shown

#### Scenario: Shared account with a PIN
- **GIVEN** a shared account is configured with a PIN
- **AND** no signed-in session exists in the browser
- **WHEN** the visitor opens `/builds`
- **THEN** the sign-in screen asks for the PIN
- **AND** nothing of the shared account's builds is shown

#### Scenario: Story stays public with a PIN
- **GIVEN** a shared account is configured with a PIN
- **WHEN** a visitor opens a public build story
- **THEN** the story is shown without asking for the PIN

### Requirement: Sign Out From the Shell
The system SHALL offer a "Sign Out" action on the You page and, on success, SHALL end the session and show the sign-in screen. If signing out fails, the system SHALL show the message "Failed to sign out" and the user remains signed in. While a shared account is configured without a PIN, the system SHALL NOT offer sign-out.

#### Scenario: Successful sign-out
- **WHEN** the user selects "Sign Out" on the You page
- **THEN** the session ends
- **AND** the sign-in screen is shown

#### Scenario: Sign-out failure
- **GIVEN** the authentication service rejects the sign-out request
- **WHEN** the user selects "Sign Out"
- **THEN** the message "Failed to sign out" is shown
- **AND** the user stays in the shell

#### Scenario: No sign-out with a shared account
- **GIVEN** a shared account is configured without a PIN
- **WHEN** the user opens the You page
- **THEN** no "Sign Out" action is shown

#### Scenario: Sign-out with a PIN
- **GIVEN** a shared account is configured with a PIN
- **WHEN** the user selects "Sign Out" on the You page
- **THEN** the PIN is asked for again on this device
- **AND** other devices stay signed in
