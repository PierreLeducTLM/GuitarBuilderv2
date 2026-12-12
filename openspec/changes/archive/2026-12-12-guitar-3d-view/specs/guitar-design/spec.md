# Spec Delta

## MODIFIED Requirements

### Requirement: Built-in Body Shapes
The system SHALL offer three built-in body shapes named "Classical", "Orchestra" and "Dreadnought". They are generic shapes. Each defines default body dimensions and depths, default positions of the upper bout, waist and lower bout, a default soundhole and the curve constants of its outline (Body Outline Curve). All lengths are in mm, and positions are measured from the body's neck end along the centreline.

#### Scenario: Classical defaults
- **WHEN** a design is created with the Classical shape
- **THEN** its body length is 490, upper bout width 280, waist width 238 and lower bout width 370
- **AND** the upper bout, waist and lower bout positions are 100, 195 and 350
- **AND** the soundhole diameter is 86 and its centre position 153
- **AND** the depth at the neck end is 95 and the depth at the tail 100

#### Scenario: Orchestra defaults
- **WHEN** a design is created with the Orchestra shape
- **THEN** its body length is 492, upper bout width 286, waist width 238 and lower bout width 381
- **AND** the upper bout, waist and lower bout positions are 95, 188 and 352
- **AND** the soundhole diameter is 100 and its centre position 146
- **AND** the depth at the neck end is 92 and the depth at the tail 105

#### Scenario: Dreadnought defaults
- **WHEN** a design is created with the Dreadnought shape
- **THEN** its body length is 508, upper bout width 292, waist width 273 and lower bout width 397
- **AND** the upper bout, waist and lower bout positions are 90, 195 and 365
- **AND** the soundhole diameter is 102 and its centre position 150
- **AND** the depth at the neck end is 100 and the depth at the tail 124

### Requirement: Designer Page
The system SHALL show a design at `/designs/<design id>` with: a page bar holding the design name, a "Designs" control that returns to `/designs`, the guitar type and body shape, "Save" and a "More actions" menu ("Rename", "Duplicate", "Delete Design"); the input groups "Body", "Soundhole", "Neck", "Bridge" and "Headstock"; the plan drawing or the 3D view (`guitar-3d-view`); the "Numbers" readouts; the design warnings; and the "Fret positions" table.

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

### Requirement: Body Inputs
The system SHALL offer, under "Body", nine inputs in mm: Body length, Upper bout width, Waist width, Lower bout width, Upper bout position, Waist position, Lower bout position, Depth at neck end and Depth at tail. Their ranges and the rules between them are listed in the scenarios. The depths are measured from the top to the back at the body's edge.

#### Scenario: Ranges
- **WHEN** the body inputs are validated
- **THEN** Body length must be between 300 and 600, Upper bout width between 180 and 360, Waist width between 150 and 320, and Lower bout width between 250 and 460
- **AND** Depth at neck end must be between 60 and 130, and Depth at tail between 70 and 140

#### Scenario: Waist narrower than the bouts
- **WHEN** the waist width is 286 or more while the upper bout width is 286
- **THEN** "Waist width must be less than the upper and lower bout widths" is shown

#### Scenario: Positions in order
- **WHEN** the positions are validated
- **THEN** the upper bout position must be at least 20, each of the waist and lower bout positions at least 20 more than the one before it, and the lower bout position at least 20 less than the body length
- **AND** otherwise "Positions must be in order and at least 20 mm apart" is shown

#### Scenario: Tail shallower than the neck end
- **WHEN** the depth at the neck end is 100 and the user sets the depth at the tail to 95
- **THEN** "Depth at tail must be at least the depth at the neck end" is shown

#### Scenario: Depths do not change the plan
- **WHEN** the user changes a depth to a valid value
- **THEN** the plan drawing and the readouts are unchanged

### Requirement: Changing the Body Shape
The system SHALL let the owner choose another built-in shape for a design from the "Body" group. After the user confirms a dialog titled "Change Body Shape" with the message "This replaces the body dimensions, positions and soundhole with the shape's defaults.", the design takes that shape's defaults and curve constants. Neck, bridge and headstock values are kept. Cancelling changes nothing.

#### Scenario: Switching to Dreadnought
- **GIVEN** an Orchestra design with scale length 632.5
- **WHEN** the owner chooses "Dreadnought" and confirms
- **THEN** the body length shows 508 and the lower bout width 397, and the plan shows the Dreadnought outline
- **AND** the depths show 100 at the neck end and 124 at the tail
- **AND** the scale length is still 632.5
- **AND** the change is unsaved until "Save" is pressed

### Requirement: Persisted Design Attributes
The system SHALL store for each design: a system-generated identifier; its owner; its name; its guitar type; the built-in shape it started from; its eight curve constants; every value of the Body, Soundhole, Neck, Bridge and Headstock groups; and its creation and last-change timestamps. The server SHALL refuse a design that breaks any range or rule of this capability.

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

### Requirement: Design Localization
The system SHALL present all text of the library, the "New Design" dialog, the designer, its validation messages, warnings, readouts and dialogs in English and French according to the user's selected language, and SHALL format numbers and dates for that language.

#### Scenario: French interface
- **GIVEN** the interface language is French
- **WHEN** the user opens a steel-string design at the Orchestra defaults
- **THEN** the Neck group shows "Diapason" for the scale length and the Body group shows "Largeur des épaules", "Largeur de la taille" and "Largeur des hanches" for the three widths
- **AND** the Body group shows "Profondeur côté manche" and "Profondeur en bas de caisse" for the two depths
- **AND** the saddle readout shows "287,4 mm"

#### Scenario: French shape and type names
- **GIVEN** the interface language is French
- **WHEN** the "New Design" dialog is opened
- **THEN** the guitar types read "Classique" and "Cordes acier", and the shapes read "Classique", "Orchestre" and "Dreadnought"
