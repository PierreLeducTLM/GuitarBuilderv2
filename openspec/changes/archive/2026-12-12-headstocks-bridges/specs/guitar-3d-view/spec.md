## MODIFIED Requirements

### Requirement: Model Follows the Flat Geometry
The system SHALL build the model from the same geometry as the plan, so that every part placed in the plan sits at the same place in the model, measured on the top's plane. The parts are listed in the scenarios. Lengths are in mm and measured as in `guitar-design`: y from the body's neck end along the centreline, x from the centreline, bass side negative.

#### Scenario: Outline and parts at the Orchestra defaults
- **GIVEN** a steel-string design with the Orchestra shape at its defaults
- **WHEN** its model is built
- **THEN** the edge of the top follows the design's outline: 492 long, and 286, 238 and 381 wide at 95, 188 and 352
- **AND** the soundhole is 100 across, centred at 146
- **AND** the nut's face is 357.8 before the body's neck end
- **AND** the saddle runs from (−28.5, 291.9) to (28.5, 289.4)
- **AND** the bridge covers y from 277.4 to 312.4 and x from −76 to 76
- **AND** the fretboard ends at 92.2

#### Scenario: Frets
- **GIVEN** a scale length S and a fret count F
- **WHEN** the model is built
- **THEN** it has F frets, fret n lying across the fretboard at d(n) = S − S / 2^(n/12) from the nut
- **AND** with S = 645.2, fret 12 is 322.60 from the nut

#### Scenario: Headstock paddle
- **GIVEN** a nut width of 44.5, a headstock length of 175 and a headstock width of 76
- **WHEN** the model is built
- **THEN** the headstock's outline, measured along its own face, is the plan's paddle: 44.5 wide at the nut, 76 wide from 25 to 175 from the nut

#### Scenario: Other headstock shapes
- **WHEN** the design's headstock is tapered, crowned or traced
- **THEN** the headstock's outline, measured along its own face, is the plan's headstock of that shape

#### Scenario: Live geometry
- **WHEN** the owner changes the scale length from 645.2 to 632.5
- **THEN** the frets, the nut, the headstock, the saddle, the bridge and the strings move in the model without any further action

### Requirement: Construction of the Model
The system SHALL build a steel-string guitar with a fixed construction that the design does not change. The parts and their sizes are listed in the scenarios.

#### Scenario: Neck and fretboard
- **WHEN** the neck is built
- **THEN** the fretboard is 6 mm thick, with a pearl dot between frets 2 and 3, 4 and 5, 6 and 7, 8 and 9, 14 and 15, and 16 and 17, and two dots between frets 11 and 12
- **AND** the neck, fretboard included, is 21 mm thick at the nut and 24 mm at the body's neck end, with a rounded back that grows into a heel against the body

#### Scenario: Headstock
- **WHEN** the headstock is built
- **THEN** it is tilted back 14° from the fretboard's plane at the nut and is 14 mm thick, with a rosewood face veneer
- **AND** it carries six tuners, three on each side, with their posts on the face and their buttons beside the edges
- **AND** each post is 13 mm in from the headstock's edge at its distance from the nut, and never past the middle of that side

#### Scenario: Bridge and strings
- **WHEN** the bridge is built
- **THEN** it is an ebony bridge of the design's shape on the plan's bridge footprint, with a bone saddle along the saddle line and six bridge pins behind it
- **AND** a belly bridge has corners rounded 8 mm and wings that slope down beyond 38 mm from the centreline to 55 % of its height at the ends; a rectangle bridge is a flat block with corners rounded 3 mm; a pyramid bridge is that block with each end sloping down over its last 16 mm to 40 % of its height
- **AND** six strings run from the pins over the saddle and the nut to the tuner posts: they are evenly spaced across the saddle line, the lowest string on the bass side ends at the bass post nearest the nut, and the four lowest strings are wound

#### Scenario: Body trim
- **WHEN** the body is built
- **THEN** the top and the back have a binding 2.2 mm wide around their edges, with a black purfling line inside the top's binding
- **AND** the soundhole has a rosette with an abalone ring, a pickguard lies beside the soundhole on the treble side, and a strap button sits at the tail
