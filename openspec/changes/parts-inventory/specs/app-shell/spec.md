# Spec Delta

## MODIFIED Requirements

### Requirement: Application Sections and URLs
The system SHALL organize the signed-in application into four destinations, in this order: Builds, Tools, Assistant and You. Each destination and each section under it has a bookmarkable URL. Administrators additionally have the References and Admin sections. The URLs and labels (English / French) are listed in the scenarios.

#### Scenario: Destinations and their URLs
- **WHEN** a signed-in user uses the navigation
- **THEN** it offers Builds / Constructions at `/builds`, Tools / Outils at `/tools`, Assistant / Assistant at `/chat` and You / Vous at `/you`

#### Scenario: Sections under Builds and Tools
- **WHEN** the URLs of the application are listed
- **THEN** Builds holds `/builds` and the build URLs of `guitar-builds`
- **AND** Tools holds Designs / Modèles at `/designs` with the design URLs of `guitar-design`, Parts / Pièces at `/parts` with the part URLs of `parts-inventory`, Wood panels / Panneaux de bois at `/wood-properties` and Simulator / Simulateur at `/simulator`

#### Scenario: Administrator sections
- **WHEN** the URLs available to an administrator are listed
- **THEN** they also include References / Références at `/references` and Admin / Admin at `/admin`

#### Scenario: Navigating between sections
- **GIVEN** the user is on `/builds`
- **WHEN** the user selects "Tools" in the navigation
- **THEN** the URL becomes `/tools`
- **AND** the Tools page is displayed

#### Scenario: Opening a build detail URL directly
- **WHEN** a signed-in user opens `/builds/<id of one of their builds>`
- **THEN** the Builds destination shows that build's page

#### Scenario: Opening a design URL directly
- **WHEN** a signed-in user opens `/designs/<id of one of their designs>`
- **THEN** the Tools destination shows that design's designer

#### Scenario: Opening a part URL directly
- **WHEN** a signed-in user opens `/parts/<id of one of their parts>`
- **THEN** the Tools destination shows that part's page

### Requirement: Navigation Entry Presentation
The system SHALL show each navigation entry with an icon and its label, and SHALL highlight as active the most specific entry that contains the current URL. A destination's tab is active for every URL it holds, so the Tools tab is active on `/tools`, `/designs`, `/parts`, `/wood-properties` and `/simulator`; in the sidebar, the section's own entry is active instead. The browser tab title is "Guitar Build Tracking App".

#### Scenario: Active section for a nested URL
- **WHEN** the user is viewing `/builds/7f3c-example/steps/TopPanel`
- **THEN** the Builds entry is highlighted as active
- **AND** no other destination entry is highlighted

#### Scenario: Active entry for a tool
- **WHEN** the user is viewing `/wood-properties`
- **THEN** the Tools tab is highlighted as active on a narrow viewport
- **AND** the Wood panels entry is highlighted as active in the sidebar on a wide viewport

#### Scenario: Active entry for a design
- **WHEN** the user is viewing `/designs/7f3c-example`
- **THEN** the Tools tab is highlighted as active on a narrow viewport
- **AND** the Designs entry is highlighted as active in the sidebar on a wide viewport

### Requirement: Desktop Sidebar
The system SHALL, on viewports at least 1024 px wide, show a sidebar along the left edge that stays in place while the page scrolls. It holds the application title and logo, the destinations and their sections, the user's recent builds, the admin entries for administrators, and an account entry. The scenarios give the order. No bottom tab bar is shown on these viewports.

#### Scenario: Sidebar content
- **GIVEN** a signed-in administrator on a viewport 1280 px wide
- **WHEN** the shell is displayed
- **THEN** the sidebar shows, from top to bottom: "Guitar Builder" with the logo; Builds with the recent builds under it; Tools with Designs, Parts, Wood panels and Simulator; Assistant; References and Admin; and the account entry showing the user's email address
- **AND** no bottom tab bar is shown

#### Scenario: Recent builds
- **GIVEN** a user who owns 7 builds
- **WHEN** the sidebar is displayed
- **THEN** it lists the 5 builds the user changed most recently, most recent first, each linking to that build's page
- **AND** the build being viewed is highlighted

#### Scenario: Administrator's recent builds
- **GIVEN** an administrator viewing another user's build
- **WHEN** the sidebar is displayed
- **THEN** the recent builds list only the administrator's own builds

#### Scenario: Account entry
- **WHEN** the user selects the account entry
- **THEN** the URL becomes `/you`

### Requirement: Tools Page
The system SHALL provide at `/tools` a page that lists the tools, each with its icon, name and a one-line description, in this order: Designs, Parts, Wood panels, Simulator. Selecting a tool opens its section.

#### Scenario: Open a tool
- **GIVEN** a signed-in user on `/tools`
- **WHEN** the user selects "Wood panels"
- **THEN** the URL becomes `/wood-properties`
- **AND** the wood panel calculator is displayed

#### Scenario: Open the designs library
- **GIVEN** a signed-in user on `/tools`
- **WHEN** the user selects "Designs"
- **THEN** the URL becomes `/designs`
- **AND** the designs library is displayed

#### Scenario: Return from a tool on a phone
- **GIVEN** a signed-in user on a narrow viewport viewing `/wood-properties`
- **WHEN** the user selects the page bar's return control
- **THEN** the Tools page at `/tools` is displayed

#### Scenario: Open the parts library
- **GIVEN** a signed-in user on `/tools`
- **WHEN** the user selects "Parts"
- **THEN** the URL becomes `/parts`
- **AND** the parts library is displayed
