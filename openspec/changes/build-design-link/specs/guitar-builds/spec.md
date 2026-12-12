## MODIFIED Requirements

### Requirement: Build Overview Tab
The system SHALL show on the Overview tab a "Construction" section with the build's guitar type and BOBO neck choice, with a "Change" action for the owner, then the "Design" section (Build Design). Below them the tab SHALL show the build's acoustic analysis tools and saved acoustic results (`build-acoustic-analysis`).

#### Scenario: Overview shows the construction variant
- **GIVEN** a classical build without a BOBO neck
- **WHEN** its owner opens the detail page
- **THEN** the Overview tab shows "Classical" and "BOBO neck: No" with a "Change" action
- **AND** the Design section and then the acoustic analysis tools are shown below the construction section

### Requirement: Persisted Build Attributes
The system SHALL store these attributes for each build:
- identifier: a system-generated UUID;
- owner: a reference to a user; required;
- name: text; required;
- guitar type: classical, steel-string or not set (only for migrated builds);
- BOBO neck: a boolean; required;
- design: one of the owner's designs; optional;
- sequence state: a structured document (`build-sequence`); absent means no step started;
- share token: a UUID; optional;
- share-enabled flag: a boolean; default false;
- created-at and updated-at: timestamps with time zone.

#### Scenario: Stored attributes after creation
- **WHEN** a build named "Build #7" is created
- **THEN** the stored record has a new identifier, the creator as owner, name "Build #7", the chosen guitar type and BOBO neck choice, no design, share enabled false, no share token, a sequence state with every template step not completed, and equal created and updated timestamps

#### Scenario: Update timestamp moves on change
- **WHEN** a step of a build is marked completed
- **THEN** the build's updated-at timestamp changes to the time of that change

## ADDED Requirements

### Requirement: Build Design
The Overview's "Design" section SHALL show the linked design: its name, a link to its designer, its guitar type and body shape, its scale length, body length and lower bout width, and its air volume and sound hole area (the simulator's inputs), with "Open in wood calculator". Without a design it reads "No design linked". The owner gets "Choose design" (or "Change") and "Unlink". A note shows when the design's guitar type differs from the build's.

#### Scenario: Linking a design
- **GIVEN** an owner with the designs "OM #1" and "Classical #1"
- **WHEN** they choose "Choose design", select "OM #1" and save
- **THEN** the section shows "OM #1" linked to `/designs/<its id>`, "Steel-string" and "Orchestra"
- **AND** the link is kept after a reload

#### Scenario: Figures
- **GIVEN** a linked steel-string design with the Orchestra defaults
- **WHEN** the section is shown
- **THEN** it shows scale length 645.2 mm, body length 492.0 mm, lower bout width 381.0 mm, air volume 14.2 L and sound hole area 78.5 cm²

#### Scenario: Wood calculator
- **WHEN** the user chooses "Open in wood calculator"
- **THEN** `/wood-properties?design=<design id>` is shown (`wood-panel-properties`: Plate Size from a Design)

#### Scenario: Type mismatch
- **GIVEN** a steel-string build linked to a classical design
- **WHEN** the section is shown
- **THEN** it notes "This design is classical; the build is steel-string."

#### Scenario: Unlinking
- **WHEN** the owner chooses "Unlink"
- **THEN** the section reads "No design linked" and the build has no design

#### Scenario: Read-only
- **WHEN** an administrator opens another user's build that has a design
- **THEN** the design and its figures are shown, without "Change" or "Unlink"

### Requirement: Build Design Rules
The server SHALL accept as a build's design only an existing design owned by the build's owner; any other is refused and the build is unchanged. Only the build's owner can change the link. Deleting a design SHALL empty the link of every build that pointed to it. A design can be the design of several builds.

#### Scenario: Another user's design
- **WHEN** a user sets their build's design to a design owned by another user
- **THEN** the server refuses the change

#### Scenario: Administrator
- **WHEN** an administrator sets the design of another user's build
- **THEN** the server refuses the change

#### Scenario: Deleted design
- **GIVEN** a build linked to "OM #1"
- **WHEN** "OM #1" is deleted
- **THEN** the build has no design and its Design section reads "No design linked"
