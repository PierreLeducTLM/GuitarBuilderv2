# guitar-design Specification

## Purpose
A guitar design describes an instrument before it is built: its body outline, its dimensions, its scale length, and where the frets, soundhole and bridge sit. This capability lets a signed-in luthier keep a library of designs, shape each one from a built-in body shape, and read exact numbers from a live plan drawing. It also defines who may see and change a design.

## Requirements

### Requirement: Designs Library Access
The system SHALL provide the designs library as a page of the signed-in application, reachable from the Tools entry "Designs" and at the bookmarkable path `/designs`. Visitors who are not signed in SHALL see the sign-in screen instead (`user-auth`).

#### Scenario: Opening the library
- **GIVEN** a signed-in user
- **WHEN** the user selects "Designs" on the Tools page or opens `/designs`
- **THEN** the designs library is shown

#### Scenario: Anonymous visitor
- **WHEN** a visitor who is not signed in opens `/designs`
- **THEN** the sign-in screen is shown instead of the library

### Requirement: Designs List
The system SHALL list the signed-in user's own designs as cards under the heading "Your Designs", with the number of designs in parentheses, most recently changed first. Each card shows a small drawing of the design's body outline, its name, guitar type, body shape, body size and scale length. Selecting a card opens the designer at `/designs/<design id>`.

#### Scenario: Most recently changed first
- **GIVEN** a user saved design "A" on 1 March and design "B" on 5 March, then changed "A" on 9 March
- **WHEN** the user opens the library
- **THEN** the heading reads "Your Designs (2)"
- **AND** the card for "A" appears before the card for "B"

#### Scenario: Card content
- **GIVEN** a steel-string design "OM #1" with the Orchestra shape at its default values
- **WHEN** the library is shown
- **THEN** its card shows the outline drawing, "OM #1", "Steel-string", "Orchestra", "492 × 381 mm" (body length × lower bout width) and "Scale 645.2 mm"

#### Scenario: Opening a design
- **WHEN** the user selects the card of a design
- **THEN** the browser navigates to `/designs/<that design's id>` and shows the designer

### Requirement: Designs List Loading, Errors and Empty State
The system SHALL show "Loading designs..." while the list is being fetched and "Failed to load designs" when it cannot be fetched. When the user has no designs, it SHALL show an empty-state panel reading "No designs yet" with the hint "Click "New Design" to get started".

#### Scenario: List fails to load
- **WHEN** the server returns an error while the designs are being loaded
- **THEN** "Failed to load designs" is shown and the empty-state panel is not

#### Scenario: Empty library
- **GIVEN** a signed-in user who owns no designs
- **WHEN** the user opens the library
- **THEN** the heading reads "Your Designs (0)" and the panel with "No designs yet" is shown

### Requirement: New Design Dialog
The system SHALL provide in the library a "New Design" action that opens a dialog titled "New Design" with three required fields: "Design Name", "Guitar Type" and "Body Shape". "Cancel" or the close (X) control dismisses the dialog without creating anything. The guitar type cannot be changed after the design is created.

#### Scenario: Dialog fields
- **WHEN** the user opens "New Design"
- **THEN** "Design Name" is empty with the placeholder "e.g., OM #1"
- **AND** "Guitar Type" offers "Classical" and "Steel-string" with nothing preselected
- **AND** "Body Shape" offers "Classical", "Orchestra" and "Dreadnought" with nothing preselected

#### Scenario: Guitar type suggests a shape
- **WHEN** the user chooses the guitar type "Steel-string" before choosing a shape
- **THEN** "Orchestra" becomes selected, and the user can still choose another shape
- **AND** choosing "Classical" as the guitar type instead selects the "Classical" shape

#### Scenario: Name rules
- **WHEN** the user enters a name
- **THEN** it must contain at least one non-whitespace character; it does not have to be unique and it is saved without leading or trailing whitespace

#### Scenario: Missing field
- **WHEN** the user presses "Create Design" with a blank name, no guitar type or no body shape
- **THEN** no design is created and the dialog stays open

### Requirement: New Design Submission
The system SHALL create the design, owned by the submitting user, when "Create Design" is pressed with valid fields. While the request runs, the button SHALL read "Creating..." and be disabled. On success the user is taken to the new design's designer. On failure the dialog stays open and shows "Failed to create design. Please try again."

#### Scenario: Successful creation
- **WHEN** the user enters "OM #1", chooses "Steel-string" and "Orchestra", and presses "Create Design"
- **THEN** a design "OM #1" is created with the Orchestra shape's defaults (Built-in Body Shapes) and the steel-string defaults (Guitar Type Defaults)
- **AND** the browser shows its designer at `/designs/<new id>`

#### Scenario: No double submission
- **WHEN** the user presses "Create Design" twice quickly
- **THEN** only one design is created

#### Scenario: Creation fails
- **WHEN** the server rejects the new design
- **THEN** "Failed to create design. Please try again." is shown and the dialog keeps the entered values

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

### Requirement: Guitar Type Defaults
The system SHALL give a new design the neck, bridge and headstock values of its guitar type, listed in the scenarios. All lengths are in mm.

#### Scenario: Classical defaults
- **WHEN** a classical design is created
- **THEN** its scale length is 650, body join fret 12, fret count 19, nut width 52 and fretboard width at the 12th fret 62
- **AND** its treble and bass saddle compensations are 1.5 and 1.5, and its string spacing at the saddle is 58
- **AND** its headstock length is 190 and headstock width 74

#### Scenario: Steel-string defaults
- **WHEN** a steel-string design is created
- **THEN** its scale length is 645.2, body join fret 14, fret count 20, nut width 44.5 and fretboard width at the 12th fret 57
- **AND** its treble and bass saddle compensations are 2.0 and 4.5, and its string spacing at the saddle is 57
- **AND** its headstock length is 175 and headstock width 76

### Requirement: Body Outline Curve
The system SHALL compute the body outline as a closed curve, symmetric about the centreline, made on each side of four cubic Bézier spans joining five points: the neck end, the widest point of the upper bout, the narrowest point of the waist, the widest point of the lower bout and the tail end. The control points and each shape's eight curve constants are given in the scenarios.

#### Scenario: Coordinates and points
- **WHEN** the outline of a design is computed
- **THEN** y is the distance in mm from the body's neck end along the centreline and x the distance in mm from the centreline
- **AND** with body length L, widths Wu (upper bout), Ww (waist), Wl (lower bout) and positions yu, yw, yl, the five points are N (0, 0), U (Wu/2, yu), W (Ww/2, yw), B (Wl/2, yl) and T (0, L)

#### Scenario: Control points of the four spans
- **WHEN** the spans are computed with curve constants a, b, c, d, e, f, g and h
- **THEN** the shoulder span has control points N, (a × Wu/2, 0), (Wu/2, yu − b × yu) and U
- **AND** the upper waist span has control points U, (Wu/2, yu + c × (yw − yu)), (Ww/2, yw − d × (yw − yu)) and W
- **AND** the lower waist span has control points W, (Ww/2, yw + e × (yl − yw)), (Wl/2, yl − f × (yl − yw)) and B
- **AND** the tail span has control points B, (Wl/2, yl + g × (L − yl)), (h × Wl/2, L) and T
- **AND** the other side is the mirror image, with every x negated

#### Scenario: Curve constants of the built-in shapes
- **WHEN** the curve constants a, b, c, d, e, f, g, h are listed
- **THEN** Classical has 0.74, 0.60, 0.55, 0.45, 0.46, 0.60, 0.64, 0.70
- **AND** Orchestra has 0.78, 0.62, 0.55, 0.45, 0.46, 0.60, 0.64, 0.72
- **AND** Dreadnought has 0.90, 0.68, 0.55, 0.45, 0.46, 0.60, 0.66, 0.76

### Requirement: Outline Meets the Typed Dimensions
The system SHALL draw an outline whose measurements equal the typed values exactly: the body length along the centreline, the upper bout width as the greatest width above the waist at the upper bout position, the waist width as the smallest width between the bouts at the waist position, and the lower bout width as the greatest width below the waist at the lower bout position. Changing one width SHALL leave the other two widths unchanged.

#### Scenario: Widths are met exactly
- **GIVEN** an Orchestra design at its defaults
- **WHEN** its outline is measured
- **THEN** it is 286 mm wide at 95 mm, where no point above the waist is wider
- **AND** it is 238 mm wide at 188 mm, where no point between the bouts is narrower
- **AND** it is 381 mm wide at 352 mm, where no point is wider

#### Scenario: Widening the lower bout only
- **GIVEN** an Orchestra design at its defaults
- **WHEN** the user changes the lower bout width from 381 to 400
- **THEN** the outline is 400 mm wide at 352 mm
- **AND** it is still 286 mm wide at 95 mm and 238 mm wide at 188 mm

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

### Requirement: Body Length Keeps Proportions
The system SHALL, when the user changes the body length to a valid value, move the upper bout, waist and lower bout positions so that each stays at the same fraction of the body length, rounded to 0.1 mm. The user can then change each position.

#### Scenario: Lengthening the body
- **GIVEN** an Orchestra design with body length 492 and positions 95, 188 and 352
- **WHEN** the user changes the body length to 500
- **THEN** the positions become 96.5, 191.1 and 357.7

### Requirement: Soundhole Inputs
The system SHALL offer, under "Soundhole", two inputs in mm: Diameter, between 50 and 130, and Centre position, measured from the body's neck end. The whole soundhole SHALL lie on the body: the centre position minus half the diameter must be greater than 0, and the centre position plus half the diameter less than the body length.

#### Scenario: Soundhole off the body
- **GIVEN** a body length of 492 and a soundhole diameter of 100
- **WHEN** the user sets the centre position to 40
- **THEN** "The soundhole must lie on the body" is shown

### Requirement: Neck Inputs
The system SHALL offer, under "Neck": Scale length (mm, 500 to 700), Body join fret (12, 13 or 14), Fret count (a whole number, 17 to 24, greater than the body join fret), Nut width (mm, 38 to 60) and Fretboard width at the 12th fret (mm, 45 to 75, at least the nut width).

#### Scenario: Body join fret choices
- **WHEN** the user opens the Neck group
- **THEN** "Body join fret" offers exactly 12, 13 and 14

#### Scenario: Fretboard narrower than the nut
- **WHEN** the nut width is 52 and the user sets the fretboard width at the 12th fret to 50
- **THEN** "Fretboard width at the 12th fret must be at least the nut width" is shown

#### Scenario: Fret count is a whole number
- **WHEN** the user types 19.5 as the fret count
- **THEN** "Fret count must be a whole number between 17 and 24" is shown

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

### Requirement: Numeric Entry and Validation
The system SHALL accept decimal values (increment 0.1) in every mm input and show each input's unit. An empty or non-numeric entry is treated as missing. For each input outside its range the system SHALL show "<Field> must be between <min> and <max> mm" under that field and mark it invalid; rules between fields show the messages given with those rules.

#### Scenario: Out-of-range value
- **WHEN** the user sets the body length to 250
- **THEN** "Body length must be between 300 and 600 mm" is shown under the field

#### Scenario: Cleared field
- **WHEN** the user deletes the content of the Scale length field
- **THEN** the field is shown empty and "Scale length must be between 500 and 700 mm" is shown

#### Scenario: Error clears when fixed
- **GIVEN** Body length shows a validation error
- **WHEN** the user enters 480
- **THEN** the error disappears

### Requirement: Changing the Body Shape
The system SHALL let the owner choose another built-in shape for a design from the "Body" group. After the user confirms a dialog titled "Change Body Shape" with the message "This replaces the body dimensions, positions and soundhole with the shape's defaults.", the design takes that shape's defaults and curve constants. Neck, bridge and headstock values are kept. Cancelling changes nothing. A traced design (`sketch-tracing`) can take a built-in shape the same way.

#### Scenario: Switching to Dreadnought
- **GIVEN** an Orchestra design with scale length 632.5
- **WHEN** the owner chooses "Dreadnought" and confirms
- **THEN** the body length shows 508 and the lower bout width 397, and the plan shows the Dreadnought outline
- **AND** the depths show 100 at the neck end and 124 at the tail
- **AND** the scale length is still 632.5
- **AND** the change is unsaved until "Save" is pressed

#### Scenario: Leaving a traced shape
- **GIVEN** a traced design, whose select shows "Traced"
- **WHEN** the owner chooses "Orchestra" and confirms
- **THEN** the select shows "Orchestra", "Traced" is no longer listed, and the body takes the Orchestra defaults

### Requirement: Fret Positions
The system SHALL compute the distance from the nut to fret n as `d(n) = S − S / 2^(n/12)`, where S is the scale length in mm, and SHALL list under "Fret positions" every fret from 1 to the fret count with its distance from the nut and its distance from the previous fret, both in mm with 2 decimals.

#### Scenario: 650 mm scale
- **WHEN** the scale length is 650
- **THEN** frets 1, 2, 5, 7, 12 and 19 are listed at 36.48, 70.92, 163.05, 216.18, 325.00 and 433.09 mm from the nut
- **AND** fret 2 is listed 34.43 mm from the previous fret

#### Scenario: 645.2 mm scale
- **WHEN** the scale length is 645.2
- **THEN** frets 12 and 14 are listed at 322.60 and 357.80 mm from the nut

#### Scenario: Table length
- **WHEN** the fret count is 20
- **THEN** the table has 20 rows, for frets 1 to 20

### Requirement: Saddle Position
The system SHALL place the nut `d(J)` above the body's neck end, where J is the body join fret, so that the scale line crosses the centreline at `P = S / 2^(J/12)` mm from the neck end. The saddle line SHALL run from its bass end at (−s/2, P + cb) to its treble end at (s/2, P + ct), where s is the string spacing at the saddle and cb and ct the bass and treble compensations. In the plan the bass side is on the left.

#### Scenario: Classical, 12 frets to the body
- **WHEN** the scale length is 650 and the body join fret is 12
- **THEN** the scale line is 325.0 mm from the body's neck end

#### Scenario: Steel-string, 14 frets to the body
- **WHEN** the scale length is 645.2 and the body join fret is 14, with compensations 2.0 (treble) and 4.5 (bass) and string spacing 57
- **THEN** the scale line is 287.4 mm from the body's neck end
- **AND** the saddle line runs from (−28.5, 291.9) to (28.5, 289.4)

#### Scenario: Changing the join fret moves the bridge
- **GIVEN** a scale length of 650
- **WHEN** the body join fret changes from 12 to 14
- **THEN** the scale line moves from 325.0 to 289.5 mm from the body's neck end

### Requirement: Fretboard Geometry
The system SHALL draw the fretboard from the nut to its end, centred on the centreline. Its width at a distance d from the nut is `w(d) = n + (w12 − n) × d / (S/2)`, where n is the nut width and w12 the width at the 12th fret. It ends e mm past the last fret, where e is 1 for a classical design and 8 for a steel-string design.

#### Scenario: Width at the body join
- **GIVEN** a steel-string design at its defaults (nut 44.5, width at the 12th fret 57, scale 645.2, join fret 14)
- **WHEN** the fretboard is computed
- **THEN** it is 58.4 mm wide at the body's neck end

#### Scenario: Fretboard end
- **WHEN** the fretboard ends are computed for the Classical and Orchestra defaults
- **THEN** the classical fretboard ends 109.1 mm from the body's neck end
- **AND** the steel-string fretboard ends 92.2 mm from the body's neck end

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

#### Scenario: Traced headstock at the nut
- **GIVEN** a nut width of 44.5, a headstock width of 76 and a length of 175, and a traced headstock whose outline starts 26 mm from the centreline, 0.875 mm from the nut
- **WHEN** it is drawn
- **THEN** it starts at the ends of the nut, its first point is 22.38 mm from the centreline (3.75 mm in, less 3.5 % of it), and the outline is as traced from 25 mm from the nut

### Requirement: Derived Readouts
The system SHALL show under "Numbers" the readouts listed in the scenarios, recomputed whenever an input changes. Lengths are in mm with 1 decimal and the area in cm² with 1 decimal.

#### Scenario: Readout definitions
- **WHEN** the readouts are computed
- **THEN** "Saddle from neck end" is P (Saddle Position) and "Saddle from tail" is the body length minus P
- **AND** "Saddle to lower bout" is the lower bout position minus P, shown as "<value> mm above the widest point" when positive and "<value> mm below the widest point" when negative
- **AND** "Outline area" is the area enclosed by the outline, and "Side length" is the length of the outline from the neck end to the tail end along one side
- **AND** "Overall length" is the headstock length plus d(J) plus the body length
- **AND** "Fretboard to soundhole" is the soundhole's centre position minus half its diameter minus the fretboard end's distance from the neck end

#### Scenario: Classical defaults
- **WHEN** a classical design with the Classical shape is at its defaults
- **THEN** the readouts show saddle 325.0 from the neck end and 165.0 from the tail, "25.0 mm above the widest point", area 1393.4 cm², side length 733.1, overall length 1005.0 and fretboard to soundhole 0.9

#### Scenario: Orchestra defaults
- **WHEN** a steel-string design with the Orchestra shape is at its defaults
- **THEN** the readouts show saddle 287.4 from the neck end and 204.6 from the tail, "64.6 mm above the widest point", area 1440.1 cm², side length 749.1, overall length 1024.8 and fretboard to soundhole 3.8

#### Scenario: Dreadnought defaults
- **WHEN** a steel-string design with the Dreadnought shape is at its defaults
- **THEN** the readouts show area 1590.4 cm², side length 774.2, overall length 1040.8 and fretboard to soundhole 6.8

#### Scenario: Wider lower bout
- **GIVEN** an Orchestra design at its defaults
- **WHEN** the lower bout width becomes 400
- **THEN** the area shows 1479.3 cm² and the side length 762.4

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

### Requirement: Plan Drawing
The system SHALL draw the design's front view to scale, with the headstock at the top: the body outline, the centreline, the soundhole, the fretboard with every fret, the nut, the bridge, the saddle line and the headstock. The drawing SHALL be redrawn immediately whenever an input changes to a valid value, and SHALL label the body length and the three widths with their values.

#### Scenario: Live update
- **WHEN** the user changes the scale length from 645.2 to 632.5
- **THEN** the frets, the nut, the headstock, the bridge and the saddle line move without any further action

#### Scenario: Invalid input
- **GIVEN** the plan shows a valid design
- **WHEN** the user clears the body length
- **THEN** the plan keeps the last valid drawing and is marked "Fix input errors to update the plan"

#### Scenario: Dimension labels
- **WHEN** an Orchestra design at its defaults is drawn
- **THEN** the plan labels 492 along the body, and 286, 238 and 381 across the upper bout, waist and lower bout

#### Scenario: Text alternative
- **WHEN** the plan is read by assistive technology
- **THEN** it is announced as "Plan of <design name>" and described by the readouts, so every number on the drawing is also available as text

### Requirement: Saving a Design
The system SHALL save the designer's values only when the owner presses "Save". "Save" is enabled only while there are unsaved changes and no validation error, and reads "Saving..." while the request runs. On success the system shows "Design saved"; on failure it shows "Failed to save design. Please try again." and keeps the entered values.

#### Scenario: Saving a change
- **GIVEN** the owner changed the waist width
- **WHEN** the owner presses "Save"
- **THEN** "Design saved" is shown, the design is stored with the new waist width and "Save" becomes disabled

#### Scenario: Nothing to save
- **WHEN** a design is opened and nothing has been changed
- **THEN** "Save" is disabled

#### Scenario: Invalid values cannot be saved
- **WHEN** any input shows a validation error
- **THEN** "Save" is disabled

#### Scenario: Save fails
- **WHEN** the server rejects the save
- **THEN** "Failed to save design. Please try again." is shown and the unsaved values remain in the inputs

### Requirement: Unsaved Changes
The system SHALL show "Unsaved changes" in the page bar while the designer holds changes that are not saved, and SHALL ask before they are lost: leaving the designer through a link or control of the app opens a dialog titled "Discard changes?" with the message "This design has unsaved changes." and the actions "Discard" and "Keep editing"; closing or reloading the page triggers the browser's own leave warning.

#### Scenario: Leaving with unsaved changes
- **GIVEN** the owner changed the scale length and did not save
- **WHEN** the owner presses "Designs"
- **THEN** the "Discard changes?" dialog is shown
- **AND** "Keep editing" returns to the designer with the change intact, while "Discard" opens `/designs` and the stored design is unchanged

#### Scenario: No prompt without changes
- **WHEN** the owner leaves a design that has no unsaved changes
- **THEN** no dialog is shown

### Requirement: Rename and Duplicate
The system SHALL let the owner rename a design with the text input dialog (`app-shell`) titled "Rename Design", which stores the new name at once without saving other changes. "Duplicate" SHALL create a new design owned by the user, named "<name> (copy)", with the stored values of the original, and open it.

#### Scenario: Renaming
- **WHEN** the owner chooses "Rename", replaces the text with "OM #2" and confirms
- **THEN** the page bar and the library card show "OM #2"

#### Scenario: Duplicating
- **GIVEN** a stored design "OM #1" with lower bout width 381
- **WHEN** the owner chooses "Duplicate"
- **THEN** a second design "OM #1 (copy)" with lower bout width 381 exists and its designer is shown
- **AND** changing the copy does not change "OM #1"

#### Scenario: Action fails
- **WHEN** the server rejects a rename or a duplication
- **THEN** "Failed to rename design" or "Failed to duplicate design" is shown and nothing changes

### Requirement: Delete Design
The system SHALL delete a design only after the user confirms a dialog titled "Delete Design" with the message "Are you sure you want to delete this design?" and the actions "Delete" and "Cancel". Confirming deletes the design permanently and returns the user to `/designs`. If the deletion fails, the user is told "Failed to delete design" and the design remains.

#### Scenario: Confirmed deletion
- **WHEN** the owner chooses "Delete Design" and then "Delete"
- **THEN** the design is removed, the user is on `/designs` and the design is no longer listed

#### Scenario: Cancelled deletion
- **WHEN** the owner chooses "Delete Design" and then "Cancel"
- **THEN** the dialog closes and the design is unchanged

### Requirement: Inaccessible Design Links
The system SHALL redirect the user to `/designs`, replacing the current history entry, when a design URL points to a design that does not exist or that the user may not read. A visitor who is not signed in is asked to sign in first and then sees the requested design.

#### Scenario: Link to another user's design
- **WHEN** a signed-in regular user opens `/designs/Y` and Y belongs to another user
- **THEN** the user is redirected to `/designs`

#### Scenario: Link to a deleted design
- **WHEN** a signed-in user opens a link to a design that has been deleted
- **THEN** the user is redirected to `/designs`

#### Scenario: Signed-out visitor follows a design link
- **WHEN** a visitor who is not signed in opens `/designs/X`
- **THEN** the sign-in screen is shown
- **AND** after signing in as the owner of X, the designer of X is shown

### Requirement: Design Ownership
The system SHALL restrict each design to its owner: a regular signed-in user SHALL only be able to list, open, change, duplicate and delete designs that the user created. Other users and anonymous visitors cannot read a design. When a user account is deleted, all designs owned by that user are deleted with it.

#### Scenario: Users see only their own designs
- **GIVEN** user A owns designs A1 and A2, and user B owns design B1
- **WHEN** user A opens the library
- **THEN** only A1 and A2 are listed

#### Scenario: Non-owner cannot change
- **WHEN** a regular user attempts to change or delete a design owned by another user
- **THEN** the server refuses and the design is unchanged

#### Scenario: Anonymous request
- **WHEN** a request without a signed-in session asks the server for designs
- **THEN** no design is returned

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

### Requirement: Design Keeps Its Own Shape
The system SHALL keep with each design its own copy of the curve constants and dimensions, so that a later change to a built-in shape does not alter a stored design.

#### Scenario: Built-in shape revised later
- **GIVEN** a design stored with the Orchestra curve constants of this specification
- **WHEN** a later release changes the Orchestra shape's constants or defaults
- **THEN** the stored design still draws the same outline and shows the same numbers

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
