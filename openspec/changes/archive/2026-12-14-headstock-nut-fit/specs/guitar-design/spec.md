## MODIFIED Requirements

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
