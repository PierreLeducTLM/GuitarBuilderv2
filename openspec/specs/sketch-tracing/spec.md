# sketch-tracing Specification

## Purpose
A luthier often starts from a drawing. This capability turns a photo of a sketch, a full-size template, a half outline or a tracing of a real guitar into the body shape of a design (`guitar-design`), with a fixed algorithm whose result the user checks before using it. No AI is involved, and the photo never leaves the device.

## Requirements

### Requirement: Trace Action
The system SHALL offer the owner of a design "Trace from photo" in the designer's "Body" group. It opens a dialog titled "Trace a Sketch". The action is not shown in a read-only designer.

#### Scenario: Opening the dialog
- **WHEN** the owner selects "Trace from photo"
- **THEN** the "Trace a Sketch" dialog opens with "Choose photo" and the hint "Photograph the drawing from straight above, with the whole body in view. A half outline works too."

#### Scenario: Administrator
- **WHEN** an administrator opens another user's design
- **THEN** "Trace from photo" is not shown

### Requirement: Choosing a Photo
The system SHALL accept a photo chosen from the device, or taken with the camera on a phone, and process it only on the device: the photo is never uploaded or stored. The image is scaled so that its long side is at most 1200 px. A file that cannot be read as an image shows "This photo can't be read. Choose a JPEG, PNG or WebP image." and nothing else changes.

#### Scenario: A photo is chosen
- **WHEN** the owner chooses a photo
- **THEN** the photo is shown with the prompt "Tap the neck end of the body"
- **AND** no request carries the photo

#### Scenario: Not an image
- **WHEN** the owner chooses a text file
- **THEN** "This photo can't be read. Choose a JPEG, PNG or WebP image." is shown

### Requirement: Marking the Ends
The system SHALL let the owner mark the neck end and then the tail end of the body on the photo, with a "Body length" field in mm that defaults to the design's body length and accepts 300 to 600. "Trace" is enabled once both ends are marked and the length is valid. The marks can be moved with the arrow keys, by 1 px of the image or 10 px with Shift. "Start over" removes both marks.

#### Scenario: Marking
- **WHEN** the owner taps the photo twice
- **THEN** the first tap places "Neck end", the prompt becomes "Tap the tail end of the body", and the second tap places "Tail end"
- **AND** "Trace" is enabled

#### Scenario: Body length out of range
- **WHEN** both ends are marked and the body length is 250
- **THEN** "Trace" is disabled and "Body length must be between 300 and 600 mm" is shown

#### Scenario: Keyboard
- **WHEN** the "Neck end" mark has focus and the owner presses Shift+Right Arrow
- **THEN** the mark moves 10 px of the image to the right

### Requirement: Tracing Algorithm
The system SHALL trace the sketch with a fixed algorithm, the same on every device. The outline is the ink line through the two marks, between the two ends, with small gaps closed, measured across the centreline at the middle of the line; a half outline is mirrored. The trace is then fitted to the outline model of `guitar-design`: widths and positions from the traced extremes, rounded to 0.1 mm, and each span's curve constants by least squares, in steps of 0.01 from 0.05 to 0.95.

#### Scenario: A drawn Orchestra
- **GIVEN** a drawing of the Orchestra default outline with its soundhole and bridge, photographed slightly rotated, and the marks on its two ends with a body length of 492
- **WHEN** it is traced
- **THEN** the upper bout, waist and lower bout widths are within 1 mm of 286, 238 and 381
- **AND** the fitted outline is within 2 mm of the drawn one

#### Scenario: A half outline
- **GIVEN** a drawing of one half of the Orchestra outline along a centreline
- **WHEN** it is traced
- **THEN** the other half is mirrored and the result reads "Half outline, mirrored"

#### Scenario: Drawings attached to the body
- **GIVEN** a drawing whose neck lines run from the body to the edge of the page
- **WHEN** it is traced
- **THEN** the neck and the page edge are not taken as part of the outline

#### Scenario: Scale
- **WHEN** the same photo is traced with a body length of 984 instead of 492
- **THEN** every width and position is doubled, within 2 mm

### Requirement: Trace Result
The system SHALL show the result before anything changes: over the photo, the traced line in amber and the fitted outline in dashed teal, each with a halo so it reads on any photo, with a legend; the body length, the three widths, the three positions and "Largest gap: <n> mm", the largest distance from the traced line to the fitted outline; "Half outline, mirrored" when it was one; and "Use this outline", "Start over" and "Cancel".

#### Scenario: Large gap
- **WHEN** the largest gap is more than 3 mm
- **THEN** "The outline differs from the sketch by up to <n> mm. Check the marks, or adjust the values after using it." is shown

#### Scenario: Result of a clean drawing
- **WHEN** a clean drawing of the Orchestra outline is traced with a body length of 492
- **THEN** the result shows "Body length 492 mm" and a largest gap of 2 mm or less, without the warning

### Requirement: Trace Failures
The system SHALL show one message per reason a trace fails, and keep the marks so that they can be moved and the sketch traced again.

#### Scenario: Messages
- **WHEN** a trace fails
- **THEN** no line near the tail mark shows "No line was found at the tail end. Put the mark on the outline."
- **AND** marks less than 100 px of the image apart show "The marks are too close together."
- **AND** a line found on too few rows shows "The outline was not found on enough of the body. Use a sharper photo with the whole body in view."
- **AND** no upper bout, waist and lower bout in order shows "No waist was found. The outline needs an upper bout, a waist and a lower bout."

#### Scenario: Tail mark off the line
- **WHEN** the tail mark is placed on blank paper far from any line and the owner selects "Trace"
- **THEN** "No line was found at the tail end. Put the mark on the outline." is shown and both marks stay

### Requirement: Using a Trace
The system SHALL, on "Use this outline", close the dialog and set the design's shape to "Traced", its curve constants, body length, widths and positions to the result. The depths, the soundhole, the neck, the bridge, the headstock and the woods are kept. The design is unsaved until "Save". Values outside the designer's ranges show the designer's usual errors. "Cancel" and the close control change nothing.

#### Scenario: Using and saving a trace
- **GIVEN** an Orchestra design with scale length 632.5
- **WHEN** the owner traces a sketch, selects "Use this outline" and then "Save"
- **THEN** the bar shows "Traced", the plan shows the traced outline, the scale length is still 632.5, and "Design saved" is shown
- **AND** reopening the design shows "Traced" and the traced values

#### Scenario: Cancel
- **WHEN** the owner traces a sketch and selects "Cancel"
- **THEN** the design's values and shape are unchanged and nothing is unsaved

### Requirement: Traced Shape
The system SHALL name a traced design's shape "Traced" on its library card, in the designer's bar and in the "Body shape" select, which lists "Traced" only for a traced design. "New Design" does not offer it. "Duplicate" keeps it.

#### Scenario: Library card
- **GIVEN** a saved traced design "Sketch #1"
- **WHEN** the library is shown
- **THEN** its card shows "Traced" and the traced outline

### Requirement: Tracing Localization
The system SHALL show every label and message of the trace dialog in English and French, with the language's decimal separator.

#### Scenario: French
- **GIVEN** the language is French
- **WHEN** the owner opens the trace dialog on a traced design
- **THEN** the title reads "Tracer un croquis", the action "Tracer depuis une photo" and the shape "Tracé"

### Requirement: Tracing a Headstock
The system SHALL offer the owner "Trace headstock from photo" in the "Headstock" group, not in a read-only designer. It opens "Trace a Headstock", which works as "Trace a Sketch" except that the marks are "Nut" (the middle of the nut) and "Tip", the scale is "Headstock length" (120 to 250 mm, the design's by default), and the result shows the headstock length and width. "Use this headstock" sets the headstock shape to "Traced", with the traced outline, width and length, unsaved until "Save".

#### Scenario: Opening the dialog
- **WHEN** the owner selects "Trace headstock from photo"
- **THEN** the "Trace a Headstock" dialog opens with "Choose photo" and the hint "Photograph the headstock from straight above, with its whole outline in view. Draw the outline only, without the tuners."

#### Scenario: Marking
- **WHEN** a photo is chosen and the owner taps it twice
- **THEN** the prompt reads "Tap the middle of the nut", then "Tap the tip of the headstock", and the marks are "Nut" and "Tip"

#### Scenario: Using and saving a traced headstock
- **GIVEN** a design with scale length 632.5
- **WHEN** the owner traces a drawn headstock with a headstock length of 190, selects "Use this headstock" and then "Save"
- **THEN** the headstock select shows "Traced", the headstock length is 190, the plan shows the traced headstock, the scale length is still 632.5 and "Design saved" is shown
- **AND** reopening the design shows the traced headstock

#### Scenario: Failures
- **WHEN** a headstock trace fails
- **THEN** no line near the tip shows "No line was found at the tip. Put the mark on the headstock's outline."
- **AND** a line found on too little of the headstock shows "The outline was not found on enough of the headstock. Use a sharper photo with the whole headstock in view."
- **AND** marks too close together show "The marks are too close together."

#### Scenario: Administrator
- **WHEN** an administrator opens another user's design
- **THEN** "Trace headstock from photo" is not shown

### Requirement: Headstock Tracing Algorithm
The system SHALL trace a headstock with the fixed line finding of "Tracing Algorithm", between the nut and the tip marks: rows across the centreline from the nut to 85 % of the length, rays to the tip beyond, a half outline mirrored. The width is twice the widest row. The outline keeps the fewest points, at most 64, within 0.25 mm of the trace, as fractions of half the width and of the length. The largest gap is the trace's distance to that outline.

#### Scenario: A drawn crowned headstock
- **GIVEN** a drawing of a crowned headstock 76 mm wide, with the neck's sides, a nut line and tuner holes, and the marks on the middle of the nut and the tip with a headstock length of 175
- **WHEN** it is traced
- **THEN** the width is within 1 mm of 76 and every point of the outline is within 1 mm of the drawn one

#### Scenario: A half outline
- **GIVEN** a drawing of one half of a paddle headstock along a centreline
- **WHEN** it is traced
- **THEN** the other half is mirrored and the result reads "Half outline, mirrored"

### Requirement: Tracing a Bridge
The system SHALL offer the owner "Trace bridge from photo" in the "Bridge" group, not in a read-only designer. It opens "Trace a Bridge", which works as "Trace a Headstock" except that the marks are "Front" and "Back" (the middle of the bridge's front edge, on the neck side, and of its back edge), the scale is "Bridge width" (100 to 220 mm), and the result shows the bridge width and depth. "Use this bridge" sets the bridge shape to "Traced", unsaved until "Save".

#### Scenario: Opening the dialog
- **WHEN** the owner selects "Trace bridge from photo" on a steel-string design
- **THEN** the "Trace a Bridge" dialog opens with "Choose photo", the hint "Photograph a drawing or a template of the bridge from straight above, with its whole outline in view." and a bridge width of 152

#### Scenario: Marking
- **WHEN** a photo is chosen and the owner taps it twice
- **THEN** the prompt reads "Tap the middle of the bridge's front edge, on the neck side", then "Tap the middle of its back edge", and the marks are "Front" and "Back"

#### Scenario: Using and saving a traced bridge
- **WHEN** the owner traces a drawn bridge with a bridge width of 160, selects "Use this bridge" and then "Save"
- **THEN** the bridge select shows "Traced", the Bridge group shows the traced size, the plan shows the traced bridge and "Design saved" is shown
- **AND** reopening the design shows the traced bridge

#### Scenario: Failures
- **WHEN** a bridge trace fails
- **THEN** no line at the marks shows "No line was found at the marks. Put the marks on the bridge's outline."
- **AND** a line found on too little of the bridge shows "The outline was not found all round the bridge. Use a sharper photo with the whole bridge in view."
- **AND** marks too close together show "The marks are too close together."
- **AND** a trace less than 15 or more than 80 mm deep shows "The traced bridge is <depth> mm deep; a bridge is 15 to 80 mm deep. Check the marks and the width."

#### Scenario: Administrator
- **WHEN** an administrator opens another user's design
- **THEN** "Trace bridge from photo" is not shown

### Requirement: Bridge Tracing Algorithm
The system SHALL trace a bridge with the line finding of "Tracing Algorithm", by rays from the middle of the two marks every 0.25° from the neck side to the tail side, on each side, a side counting when 90 % of its rays from 5° to 175° find the line. The widest point is half the entered width. The half outline is kept as at most 96 points within 0.15 mm of the trace, as fractions of half the width and of the depth.

#### Scenario: A drawn belly bridge
- **GIVEN** a drawing of a belly bridge 152 mm wide and 35 mm deep, with a saddle slot and pin holes, marked on the middle of its front and back edges with a bridge width of 152
- **WHEN** it is traced
- **THEN** the depth is within 1 mm of 35 and every point of the kept outline is within 1 mm of the drawn one

#### Scenario: A half outline
- **GIVEN** a drawing of one half of a bridge along a centreline
- **WHEN** it is traced
- **THEN** the other half is mirrored and the result reads "Half outline, mirrored"
