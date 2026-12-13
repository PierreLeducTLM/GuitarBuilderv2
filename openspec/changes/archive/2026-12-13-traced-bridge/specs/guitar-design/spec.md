## MODIFIED Requirements

### Requirement: Bridge and Headstock Inputs
The system SHALL offer, under "Bridge", Bridge shape (Belly, Rectangle or Pyramid, and "Traced" only for a traced bridge), Treble compensation and Bass compensation (mm, 0 to 10 each) and String spacing at the saddle (mm, 45 to 70); and, under "Headstock", Headstock shape (Paddle, Tapered or Crowned, and "Traced" only for a traced headstock), Headstock length (mm, 120 to 250) and Headstock width (mm, 55 to 110, at least the nut width). A shape change is unsaved until "Save".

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

#### Scenario: Leaving a traced bridge
- **GIVEN** a design with a traced bridge, whose select shows "Traced"
- **WHEN** the owner chooses "Belly"
- **THEN** a dialog titled "Replace the traced bridge?" says "The traced outline is removed, and the bridge goes back to the generic size."
- **AND** confirming shows a belly bridge of the generic size, and "Traced" is no longer listed; cancelling changes nothing

### Requirement: Design Warnings
The system SHALL show a warning for each of the five conditions in the scenarios while it holds, next to the readouts and on the plan. Warnings SHALL NOT prevent saving. When none holds, no warning area is shown.

#### Scenario: Bridge above the waist
- **GIVEN** a steel-string design whose scale line is 287.4 mm from the neck end
- **WHEN** the waist position is 290
- **THEN** "The bridge is above the waist" is shown, because P is not greater than the waist position

#### Scenario: Bridge too close to the tail
- **GIVEN** a classical design with scale length 700, body join fret 12 and body length 390
- **WHEN** the warnings are computed
- **THEN** "The bridge is too close to the tail" is shown, because the bridge's rear edge (P − 10 + its depth = 368) is more than the body length minus 30

#### Scenario: Fretboard overlaps the soundhole
- **GIVEN** an Orchestra design at its defaults
- **WHEN** the soundhole centre position is 140
- **THEN** "The fretboard overlaps the soundhole" is shown, because "Fretboard to soundhole" is −2.2

#### Scenario: Soundhole reaches the bridge
- **GIVEN** an Orchestra design at its defaults
- **WHEN** the soundhole centre position is 230
- **THEN** "The soundhole reaches the bridge" is shown, because the soundhole's far edge (280) is not less than the bridge's front edge (277.4)

#### Scenario: Saddle off the bridge
- **GIVEN** an Orchestra design at its defaults with a traced bridge that is a rectangle 152 mm wide and 18 mm deep
- **WHEN** the bass compensation is 9
- **THEN** "The saddle is not on the bridge" is shown, because the saddle's bass end (296.4) is behind the bridge's back edge (295.4)

#### Scenario: Warnings do not block saving
- **GIVEN** a design showing "The fretboard overlaps the soundhole" and no validation error
- **WHEN** the owner presses "Save"
- **THEN** the design is saved

### Requirement: Persisted Design Attributes
The system SHALL store for each design: a system-generated identifier; its owner; its name; its guitar type; its body shape, which is the built-in shape it started from or "Traced"; its eight curve constants; every value of the Body, Soundhole, Neck, Bridge and Headstock groups, the two part shapes included, and a traced headstock's or bridge's outline; and its creation and last-change timestamps. The server SHALL refuse a design that breaks any range or rule of this capability.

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
- **AND** a headstock shape other than "paddle", "tapered", "crowned" or "traced", or a bridge shape other than "belly", "rectangle", "pyramid" or "traced", is refused

#### Scenario: Traced headstock outline
- **WHEN** a client saves a traced headstock without an outline, an outline with a headstock shape other than "traced", an outline of 1 or 65 points, or a point outside 0 to 1
- **THEN** the server refuses the save and nothing is stored

#### Scenario: Designs stored before part shapes existed
- **GIVEN** a steel-string design and a classical design stored before part shapes were part of a design
- **WHEN** they are opened after the shapes are introduced
- **THEN** both have a paddle headstock, the steel-string design a belly bridge and the classical design a rectangle bridge, and they are drawn as before

## ADDED Requirements

### Requirement: Traced Bridge
The system SHALL draw a traced bridge at its traced width and depth, its half outline mirrored about the centreline and its foremost point 10 mm nearer the neck than the scale line. The plan, the 3D model, the printed body template, the Bridge wood's size and the warnings use it. The Bridge group shows its size as "Traced bridge: <width> × <depth> mm".

#### Scenario: Placing a traced bridge
- **GIVEN** a steel-string design whose scale line is 287.4 mm from the neck end, with a traced bridge 160 mm wide and 30 mm deep whose outline has a point at 0.5 of the half width and 0.6 of the depth
- **WHEN** it is drawn
- **THEN** that point is 40 mm from the centreline and 295.4 mm from the neck end, on both sides, and the bridge spans from 277.4 to 307.4 mm and from 80 mm left to 80 mm right

#### Scenario: Wood size
- **GIVEN** that traced bridge
- **WHEN** the Bridge wood's size is computed
- **THEN** it needs a length of 160 mm and a width of 30 mm

### Requirement: Traced Bridge Storage
The system SHALL store a traced bridge's outline with the design: its width (100 to 220 mm), its depth (15 to 80 mm) and 3 to 96 points, each coordinate from 0 to 1, the first and the last on the centreline. The server SHALL refuse an outline that breaks these rules, a traced bridge without an outline, and an outline with another bridge shape.

#### Scenario: Stored and read back
- **WHEN** the owner saves a traced bridge 160 mm wide and 30 mm deep
- **THEN** reopening the design shows "Traced bridge: 160 × 30 mm"

#### Scenario: Invalid outline refused
- **WHEN** a client saves a traced bridge without an outline, an outline with the bridge shape "belly", a width of 90, a depth of 90, 2 or 97 points, a point outside 0 to 1, or a first point off the centreline
- **THEN** the server refuses the save and nothing is stored
