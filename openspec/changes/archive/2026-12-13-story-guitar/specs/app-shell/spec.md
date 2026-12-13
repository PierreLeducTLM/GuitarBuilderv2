## MODIFIED Requirements

### Requirement: Public Build Story Route
The system SHALL serve every URL of the form `/story/<share token>`, and its 3D viewer `/story/<share token>/guitar`, without requiring sign-in and without the shell (no header, navigation, or user menu), whether or not the visitor has a session. The content and access rules of these pages are specified by the build-sharing capability.

#### Scenario: Anonymous visitor opens a story link
- **GIVEN** no signed-in session exists
- **WHEN** the visitor opens `/story/abc123`
- **THEN** the public story page for that token is shown
- **AND** the sign-in screen is not shown

#### Scenario: Signed-in user opens a story link
- **GIVEN** the user is signed in
- **WHEN** the user opens `/story/abc123`
- **THEN** the public story page is shown without the shell's header and navigation

#### Scenario: Anonymous visitor opens the 3D viewer
- **GIVEN** no signed-in session exists
- **WHEN** the visitor opens `/story/abc123/guitar`
- **THEN** the sign-in screen is not shown
