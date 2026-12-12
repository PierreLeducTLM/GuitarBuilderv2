## ADDED Requirements

### Requirement: Plate Size from a Design
Opening `/wood-properties?design=<design id>` for a design the user may read (`guitar-design`) SHALL set Plate Length (a) to the design's body length and Plate Width (b) to its lower bout width, and show "Plate size from the design “<name>”: <a> × <b> mm." The other inputs keep their defaults. An unknown or unreadable design is ignored. "Reset to Defaults" and loading a saved panel remove the note.

#### Scenario: Orchestra design
- **GIVEN** a design "OM #1" with body length 492 and lower bout width 381
- **WHEN** its owner opens `/wood-properties?design=<its id>`
- **THEN** the plate inputs show 492 and 381
- **AND** the page shows "Plate size from the design “OM #1”: 492 × 381 mm."

#### Scenario: Unreadable design
- **WHEN** a user opens `/wood-properties?design=<another user's design id>`
- **THEN** the plate inputs show 500 and 380 and no note is shown

#### Scenario: Reset
- **WHEN** the user chooses "Reset to Defaults" after opening from a design
- **THEN** the plate inputs show 500 and 380 and the note is gone
