# Spec Delta

## MODIFIED Requirements

### Requirement: Build Overview Tab
The system SHALL show on the Overview tab a "Construction" section with the build's guitar type and BOBO neck choice, with a "Change" action for the owner, then the "Design" section (Build Design) and the "Technical summary" section (`build-summary-cards`). Below them the tab SHALL show the build's acoustic analysis tools and saved acoustic results (`build-acoustic-analysis`).

#### Scenario: Overview shows the construction variant
- **GIVEN** a classical build without a BOBO neck
- **WHEN** its owner opens the detail page
- **THEN** the Overview tab shows "Classical" and "BOBO neck: No" with a "Change" action
- **AND** the Design section, the Technical summary section and then the acoustic analysis tools are shown below the construction section

### Requirement: Build Deep Links
The system SHALL expose bookmarkable URLs for the builds list, each build's views, its part flows, its step screens and its summary, as listed in the scenarios. The root path `/` and any unknown path SHALL redirect to `/builds`.
- Opening a build URL directly shows "Loading build..." until the build is available.
- A visitor who is not signed in is asked to sign in first (`user-auth`). After signing in, the visitor sees the page at the requested URL.

#### Scenario: Build URLs
- **WHEN** the URLs of a build X are listed
- **THEN** they are `/builds/X` (Steps view), `/builds/X/map` (Map view), `/builds/X/map/<group>` (a part flow, `build-sequence`), `/builds/X/overview` (Overview view), `/builds/X/summary` (the technical summary, `build-summary-cards`) and `/builds/X/steps/<step key>` (a step screen)

#### Scenario: Direct link to an own build
- **GIVEN** a signed-in user who owns build X
- **WHEN** the user opens `/builds/X` in a new browser tab
- **THEN** the Steps view of build X is shown

#### Scenario: Direct link to a step
- **GIVEN** a signed-in user who owns steel-string build X
- **WHEN** the user opens `/builds/X/steps/FitTopBack`
- **THEN** the step screen of "Fit top and back" of build X is shown

#### Scenario: Root path
- **WHEN** a signed-in user opens `/`
- **THEN** the browser is redirected to `/builds`

#### Scenario: Signed-out visitor follows a build link
- **WHEN** a visitor who is not signed in opens `/builds/X/steps/FitTopBack`
- **THEN** the sign-in screen is shown
- **AND** after signing in as the owner of X, the step screen of "Fit top and back" is shown

### Requirement: Delete Build Cascade
The system SHALL remove the following together with a deleted build:
- its saved acoustic results (`build-acoustic-analysis`);
- its whole step state: completion, notes, photo references and step measurements;
- the photo files stored for its steps;
- its share link, which stops working;
- its technical summary (`build-summary-cards`).

Wood panels that reference the build SHALL be kept, with the reference removed.

#### Scenario: Shared build is deleted
- **GIVEN** a build with sharing enabled
- **WHEN** the owner deletes the build
- **THEN** its public story link shows the "Story Not Found" page

#### Scenario: Step photos are removed
- **GIVEN** a build with photos attached to its steps
- **WHEN** the build is deleted
- **THEN** the photo files are no longer stored or reachable

#### Scenario: Linked wood panel survives
- **GIVEN** a wood panel that references build X
- **WHEN** build X is deleted
- **THEN** the wood panel still exists and no longer references any build
