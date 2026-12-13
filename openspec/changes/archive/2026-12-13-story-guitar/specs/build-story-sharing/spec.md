## ADDED Requirements

### Requirement: Show the Guitar Switch
The system SHALL show in the share dialog, while sharing is on, a "Show the guitar" switch with "Clients see photos of the linked design and can turn it in 3D." It is off by default. When the build has no linked design, the switch is disabled and reads "Link a design to this build to show the guitar." Only the owner can change it, and it is kept when sharing is turned off and on again. If saving fails, "Failed to update the guitar" is shown and the switch keeps its state.

#### Scenario: Turning it on
- **GIVEN** a shared build linked to a steel-string design
- **WHEN** the owner turns on "Show the guitar"
- **THEN** the story shows "The Guitar"

#### Scenario: No linked design
- **WHEN** the owner opens the share dialog of a shared build without a linked design
- **THEN** "Show the guitar" is disabled with "Link a design to this build to show the guitar."

#### Scenario: Non-owner refused
- **WHEN** another user or an administrator tries to change the switch of a build they do not own
- **THEN** the server refuses and the build is unchanged

### Requirement: Story Guitar Photos
The system SHALL show on the story, between the progress and the timeline, a section "The Guitar" when the switch is on and the linked design is steel-string. It shows five views rendered in the visitor's browser (Three-quarter, Front, Back, Playing position, Headstock) with the design's woods, part photos, rosette and pickguard. "Preparing the photos…" shows while they render. A view opens full size, with previous and next. Without WebGL, the 3D unavailable message shows instead.

#### Scenario: Five views
- **GIVEN** a shared build showing its steel-string design
- **WHEN** a visitor opens the story
- **THEN** "The Guitar" shows five photos named Three-quarter, Front, Back, Playing position and Headstock

#### Scenario: Switch off or classical design
- **WHEN** the switch is off, no design is linked, or the linked design is classical
- **THEN** the story shows no "The Guitar" section

#### Scenario: A view full size
- **WHEN** the visitor opens the Front photo and presses next
- **THEN** the Back photo is shown with the counter "3 / 5"

### Requirement: Story 3D Viewer
The system SHALL offer "Open the 3D viewer" in "The Guitar", opening `/story/<token>/guitar`: a page without the app's navigation that shows the build name, "Back to the story" and the 3D viewer with its preset views, reset, reflection lines and full screen. The page needs no sign-in. When the token opens no story, or the story shows no guitar, the "Story Not Found" page is shown.

#### Scenario: Opening the viewer
- **WHEN** a visitor who is not signed in presses "Open the 3D viewer"
- **THEN** the viewer page shows the guitar and its preset views, without the app's navigation

#### Scenario: Guitar not shown
- **WHEN** a visitor opens `/story/<token>/guitar` of a story whose switch is off
- **THEN** the "Story Not Found" page is shown

### Requirement: Anonymous Guitar Access
The system SHALL give anyone with the token of a shared build whose switch is on, and whose linked design is steel-string, the design's shape, sizes, part shapes, neck details and trim position, and for each part the model shows only its species, pieces, its marks and a signed link of one hour to the one photo the model uses. Nothing else of the design or its parts is given: not their names, notes, sizes, owner or other photos. Only the server signs these links.

#### Scenario: What is returned
- **GIVEN** a shared build whose design's Top is the part "Sitka top" with two photos
- **WHEN** an anonymous visitor requests its guitar with the token
- **THEN** the answer holds the Top's species, pieces and a link to its first photo only
- **AND** no part name, design name or owner is returned

#### Scenario: Switch off
- **WHEN** an anonymous visitor requests the guitar of a shared build whose switch is off
- **THEN** nothing is returned

#### Scenario: No signing key
- **WHEN** the server has no key to sign part photos
- **THEN** the guitar is shown with its species finish

## MODIFIED Requirements

### Requirement: Story Hidden Information
The system SHALL show nothing on the story beyond the header, the progress, the guitar when the owner shows it (Story Guitar Photos) and the timeline. The story SHALL NOT show any of the following:
- editing controls;
- steps that are incomplete or undocumented;
- the owner's identity;
- steps hidden by the build's construction variant;
- the build's saved acoustic results;
- wood data;
- the design's numbers, plan or name.

#### Scenario: No owner information
- **WHEN** a visitor views a story
- **THEN** no owner name, email or account information appears
- **AND** no control to change the build is offered
