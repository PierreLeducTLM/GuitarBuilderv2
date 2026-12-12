## MODIFIED Requirements

### Requirement: Changing the Body Shape
The system SHALL let the owner choose another built-in shape for a design from the "Body" group. After the user confirms a dialog titled "Change Body Shape" with the message "This replaces the body dimensions, positions and soundhole with the shape's defaults.", the design takes that shape's defaults and curve constants. Neck, bridge and headstock values are kept. Cancelling changes nothing. A traced design (`sketch-tracing`) shows "Traced" in the select, and choosing a built-in shape replaces its traced body the same way.

#### Scenario: Switching to Dreadnought
- **GIVEN** an Orchestra design with scale length 632.5
- **WHEN** the owner chooses "Dreadnought" and confirms
- **THEN** the body length shows 508 and the lower bout width 397, and the plan shows the Dreadnought outline
- **AND** the depths show 100 at the neck end and 124 at the tail
- **AND** the scale length is still 632.5
- **AND** the change is unsaved until "Save" is pressed

#### Scenario: Leaving a traced shape
- **GIVEN** a traced design
- **WHEN** the owner chooses "Orchestra" and confirms
- **THEN** the select shows "Orchestra", "Traced" is no longer listed, and the body takes the Orchestra defaults

### Requirement: Persisted Design Attributes
The system SHALL store for each design: a system-generated identifier; its owner; its name; its guitar type; its body shape, which is the built-in shape it started from or "Traced"; its eight curve constants; every value of the Body, Soundhole, Neck, Bridge and Headstock groups; and its creation and last-change timestamps. The server SHALL refuse a design that breaks any range or rule of this capability.

#### Scenario: Stored attributes after creation
- **WHEN** a steel-string design "OM #1" with the Orchestra shape is created
- **THEN** the stored record has a new identifier, the creator as owner, the name "OM #1", the guitar type steel-string, the shape Orchestra with its curve constants, the Orchestra and steel-string defaults, and equal creation and last-change timestamps

#### Scenario: Last-change timestamp
- **WHEN** the owner saves or renames a design
- **THEN** its last-change timestamp is set to the time of that change and its creation timestamp is unchanged

#### Scenario: Invalid data refused by the server
- **WHEN** a client, bypassing the designer, saves a design with a blank name, a body length of 250, a waist wider than a bout, positions out of order, a fret count of 30 or a curve constant outside 0.05 to 0.95
- **THEN** the server refuses the save and nothing is stored

#### Scenario: Invalid depths refused by the server
- **WHEN** a client, bypassing the designer, saves a design with a depth at the neck end of 50, a depth at the tail of 150, or a depth at the tail smaller than the depth at the neck end
- **THEN** the server refuses the save and nothing is stored

#### Scenario: Designs stored before depths existed
- **GIVEN** a Dreadnought design stored before body depths were part of a design
- **WHEN** the design is opened after the depths are introduced
- **THEN** its depths are 100 at the neck end and 124 at the tail, the Dreadnought defaults, and its other values are unchanged

#### Scenario: Guitar type cannot be changed
- **WHEN** a client sends a request to change the guitar type or the owner of a stored design
- **THEN** the server refuses it

#### Scenario: Body shape values
- **WHEN** a client saves a design with the body shape "traced"
- **THEN** the server stores it
- **AND** a body shape other than "classical", "orchestra", "dreadnought" or "traced" is refused
