## MODIFIED Requirements

### Requirement: Bridge and Headstock Inputs
The system SHALL offer, under "Bridge", Bridge shape (Belly, Rectangle or Pyramid), Treble compensation and Bass compensation (mm, 0 to 10 each) and String spacing at the saddle (mm, 45 to 70); and, under "Headstock", Headstock shape (Paddle, Tapered or Crowned, and "Traced" only for a traced headstock), Headstock length (mm, 120 to 250) and Headstock width (mm, 55 to 110, at least the nut width). A shape change is unsaved until "Save".

#### Scenario: Compensation out of range
- **WHEN** the user sets the bass compensation to 12
- **THEN** "Bass compensation must be between 0 and 10 mm" is shown

#### Scenario: Headstock narrower than the nut
- **WHEN** the nut width is 58 and the user sets the headstock width to 56
- **THEN** "Headstock width must be at least the nut width" is shown

#### Scenario: Choosing shapes
- **WHEN** the owner chooses the headstock shape "Crowned" and the bridge shape "Pyramid"
- **THEN** the plan shows a crowned headstock and a pyramid bridge at once, and the design is unsaved until "Save"

#### Scenario: Leaving a traced headstock
- **GIVEN** a design with a traced headstock, whose select shows "Traced"
- **WHEN** the owner chooses "Paddle"
- **THEN** a dialog titled "Replace the traced headstock?" says "The traced outline is removed. The headstock's width and length are kept."
- **AND** confirming shows a paddle headstock, and "Traced" is no longer listed; cancelling changes nothing

### Requirement: Bridge and Headstock Shapes
The system SHALL draw the bridge on a footprint centred on the centreline whose front edge is 10 mm nearer the neck than the scale line: 186 × 28 mm for a classical design and 152 × 35 mm for a steel-string design, whatever its shape. A belly bridge has corners rounded 8 mm; rectangle and pyramid bridges 3 mm, and a pyramid bridge shows its ridges 16 mm from each end. A new design has a belly bridge if steel-string, a rectangle if classical. Headstocks are drawn as the scenarios say.

#### Scenario: Steel-string bridge
- **GIVEN** a steel-string design whose scale line is 287.4 mm from the body's neck end
- **WHEN** the bridge is drawn, whatever its shape
- **THEN** it spans from 277.4 to 312.4 mm from the neck end and from 76 mm left to 76 mm right of the centreline

#### Scenario: Pyramid bridge
- **WHEN** a steel-string design's pyramid bridge is drawn
- **THEN** its two ridges cross it 60 mm left and 60 mm right of the centreline

#### Scenario: Paddle headstock
- **GIVEN** a nut width of 44.5, a headstock length of 175 and a headstock width of 76
- **WHEN** the paddle headstock is drawn
- **THEN** it is 44.5 mm wide at the nut, widens in straight lines to 76 mm at 25 mm from the nut, and keeps that width to its square end 175 mm from the nut

#### Scenario: Tapered headstock
- **GIVEN** the same values
- **WHEN** the tapered headstock is drawn
- **THEN** it widens in straight lines from 44.5 mm at the nut to 65.36 mm (86 % of 76, and never less than the nut width) at 25 mm, and to 76 mm at its square end 175 mm from the nut

#### Scenario: Crowned headstock
- **GIVEN** the same values
- **WHEN** the crowned headstock is drawn
- **THEN** it is the paddle up to its corners 165 mm from the nut, and its end is a circular arc through both corners that reaches 175 mm on the centreline

#### Scenario: Traced headstock
- **GIVEN** a traced headstock whose outline has a point at 0.5 of the half width and 0.6 of the length
- **WHEN** it is drawn with a headstock width of 76 and a length of 175
- **THEN** that point is 19 mm from the centreline and 105 mm from the nut, on both sides, and the outline starts at the ends of the nut

### Requirement: Persisted Design Attributes
The system SHALL store for each design: a system-generated identifier; its owner; its name; its guitar type; its body shape, which is the built-in shape it started from or "Traced"; its eight curve constants; every value of the Body, Soundhole, Neck, Bridge and Headstock groups, the two part shapes included, and a traced headstock's outline; and its creation and last-change timestamps. The server SHALL refuse a design that breaks any range or rule of this capability.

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

#### Scenario: Part shape values
- **WHEN** a client saves a design with the headstock shape "tapered" and the bridge shape "pyramid"
- **THEN** the server stores them
- **AND** a headstock shape other than "paddle", "tapered", "crowned" or "traced", or a bridge shape other than "belly", "rectangle" or "pyramid", is refused

#### Scenario: Traced headstock outline
- **WHEN** a client saves a traced headstock without an outline, an outline with a headstock shape other than "traced", an outline of 1 or 65 points, or a point outside 0 to 1
- **THEN** the server refuses the save and nothing is stored

#### Scenario: Designs stored before part shapes existed
- **GIVEN** a steel-string design and a classical design stored before part shapes were part of a design
- **WHEN** they are opened after the shapes are introduced
- **THEN** both have a paddle headstock, the steel-string design a belly bridge and the classical design a rectangle bridge, and they are drawn as before

## RENAMED Requirements

- FROM: `### Requirement: Generic Bridge and Headstock`
- TO: `### Requirement: Bridge and Headstock Shapes`
