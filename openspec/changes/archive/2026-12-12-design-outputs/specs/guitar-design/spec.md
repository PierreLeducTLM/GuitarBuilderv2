## MODIFIED Requirements

### Requirement: Designer Page
The system SHALL show a design at `/designs/<design id>` with: a page bar holding the design name, a "Designs" control that returns to `/designs`, the guitar type and body shape, "Save" and a "More actions" menu ("Rename", "Duplicate", "Print and templates", "Delete Design"); the input groups "Body", "Soundhole", "Neck", "Bridge" and "Headstock"; the plan drawing or the 3D view (`guitar-3d-view`); the "Numbers" readouts; the design warnings; and the "Fret positions" table.

#### Scenario: Opening a design
- **GIVEN** a steel-string design "OM #1" with the Orchestra shape
- **WHEN** its owner opens `/designs/<its id>`
- **THEN** the bar shows "OM #1", "Steel-string" and "Orchestra", with "Designs", "Save" and "More actions"
- **AND** the five input groups, the plan, the readouts and the fret table are shown with the design's values
- **AND** the switch above the plan shows "Plan" selected and offers "3D"

#### Scenario: Phone layout
- **GIVEN** a viewport narrower than 1024 px
- **WHEN** the designer is shown
- **THEN** the plan is shown above the input groups, and the readouts and fret table below them

#### Scenario: Loading
- **WHEN** a design URL is opened and the design has not arrived yet
- **THEN** "Loading design..." is shown

#### Scenario: Print and templates
- **WHEN** the user chooses "Print and templates" in "More actions"
- **THEN** `/designs/<design id>/print` is shown (`design-outputs`)
- **AND** a read-only designer shows "More actions" with "Print and templates" only

### Requirement: Administrator Access to Designs
The system SHALL let an administrator open any user's design read-only through a direct link, and SHALL NOT let an administrator change, duplicate into another user's library or delete a design that another user owns. The administrator's own library SHALL list only designs that the administrator owns.

#### Scenario: Administrator opens another user's design
- **WHEN** an administrator opens `/designs/<id of another user's design>`
- **THEN** the designer is shown with its inputs read-only, without "Save", and its "More actions" menu holds only "Print and templates" (`design-outputs`)

#### Scenario: Administrator cannot change another user's design
- **WHEN** an administrator sends a request to change or delete another user's design
- **THEN** the server refuses it and the design is unchanged

#### Scenario: Administrator's library
- **GIVEN** an administrator who owns one design while other users own ten
- **WHEN** the administrator opens the library
- **THEN** only the administrator's design is listed
