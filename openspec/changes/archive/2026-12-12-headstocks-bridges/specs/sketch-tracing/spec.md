## ADDED Requirements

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
