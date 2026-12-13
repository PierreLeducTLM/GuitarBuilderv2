## ADDED Requirements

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
