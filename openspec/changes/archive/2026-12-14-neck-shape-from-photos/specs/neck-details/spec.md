## MODIFIED Requirements

### Requirement: Heel on the Model
The system SHALL shape the 3D model's heel from its style and sizes. Over the heel length, ending at the body's neck end, the heel leaves the neck's back in a concave curve and drops straight to its flat cap, at the body's depth at the neck less the gap. Rounded has a rounded face narrowing slightly towards its cap. Pointed narrows to a point at its cap. Square has a flat face, flat sides and a foot that flares out above its cap.

#### Scenario: Heel length
- **GIVEN** a heel length of 60 mm
- **WHEN** the model is shown
- **THEN** the neck keeps its shaft's depth until 60 mm before the body's neck end

#### Scenario: Heel gap
- **GIVEN** a body depth of 92 mm at the neck and a gap of 0 mm
- **WHEN** the model is shown
- **THEN** the heel's cap is 92 mm below the top's plane

#### Scenario: Heel profile
- **GIVEN** a heel length of 50 mm and a gap of 2 mm
- **WHEN** the model is shown from the side
- **THEN** the neck's back curves down over 27.5 mm into a straight face, 22.5 mm before the body's neck end, down to the cap

### Requirement: Volute on the Model
The system SHALL show, when the volute is on, a ridge on the back of the neck behind the nut, up to 5 mm deep. From the neck's shaft it rises in a concave curve over 65 % of its length to a crest at the nut, and from the crest it blends into the headstock's back over the rest.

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

### Requirement: Headstock Veneers on the Model
The system SHALL show the chosen face veneer's species on the headstock's face, instead of the default rosewood face. It shows the chosen back veneer's species on the back of the headstock and, with a volute, over the volute up to its crest. With "None" the back of the headstock shows the neck's wood. The chosen species of the Neck part does not change the veneers.

#### Scenario: Face veneer
- **WHEN** the owner chooses ebony for the face veneer
- **THEN** the 3D model's headstock face shows ebony, without moving the camera

#### Scenario: Back veneer
- **WHEN** the owner chooses maple for the back veneer, then None
- **THEN** the back of the headstock shows maple, then the neck's wood

#### Scenario: Veneer over the volute
- **GIVEN** the volute is on and the back veneer is ebony
- **WHEN** the model is shown from the back
- **THEN** the ebony covers the volute up to its crest at the nut
