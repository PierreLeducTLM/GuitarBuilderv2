## MODIFIED Requirements

### Requirement: Volute on the Model
The system SHALL show, when the volute is on, a ridge on the back of the neck behind the nut, up to 5 mm deep. From the neck's shaft it rises in a concave curve over 65 % of its length to a crest at the nut, and from the crest it blends into the headstock's back over the rest at its sides and over 40 % of it at its centre, so that seen from the back its end is a smile. Its back is nearly flat at the crest, spanning the neck's width.

#### Scenario: Volute
- **GIVEN** the volute is on with a length of 40 mm
- **WHEN** the model is shown
- **THEN** the neck's back is 5 mm deeper at the nut and back to its shaft's depth 26 mm from the nut

#### Scenario: No volute
- **WHEN** the volute is off
- **THEN** the neck's back has no carving behind the nut

#### Scenario: Concave rise
- **GIVEN** the volute is on with a length of 40 mm
- **WHEN** the model is shown
- **THEN** the neck's back is 1.25 mm deeper than the shaft 13 mm from the nut

#### Scenario: Volute seen from the back
- **GIVEN** the volute is on with a length of 40 mm
- **WHEN** the model is shown from the back
- **THEN** behind the nut its centre meets the headstock's back 5.6 mm from the nut and its sides 14 mm from it, a smile

### Requirement: Headstock Veneers on the Model
The system SHALL show the chosen face veneer's species on the headstock's face, instead of the default rosewood face. It shows the chosen back veneer's species on the back of the headstock and, with a volute, over the volute nearly to the neck's edges, ending in a smile: at its crest at the centre, 8 mm behind it at the sides. With "None" the back of the headstock shows the neck's wood. The chosen species of the Neck part does not change the veneers.

#### Scenario: Face veneer
- **WHEN** the owner chooses ebony for the face veneer
- **THEN** the 3D model's headstock face shows ebony, without moving the camera

#### Scenario: Back veneer
- **WHEN** the owner chooses maple for the back veneer, then None
- **THEN** the back of the headstock shows maple, then the neck's wood

#### Scenario: Veneer over the volute
- **GIVEN** the volute is on and the back veneer is ebony
- **WHEN** the model is shown from the back
- **THEN** the ebony covers the volute up to its crest at the nut at its centre, and to 8 mm behind the nut at its sides
