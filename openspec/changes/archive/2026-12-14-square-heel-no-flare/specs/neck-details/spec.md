## MODIFIED Requirements

### Requirement: Heel on the Model
The system SHALL shape the 3D model's heel from its style and sizes. Over the heel length, ending at the body's neck end, the heel leaves the neck's back in a concave curve and drops straight to its flat cap, at the body's depth at the neck less the gap. Rounded has a rounded face narrowing slightly towards its cap. Pointed narrows to a point at its cap. Square has a flat face and flat sides that run straight down to its cap, without flaring.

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

#### Scenario: Square heel's foot
- **GIVEN** a Square heel
- **WHEN** the model is shown from the nut's side
- **THEN** the heel's sides are straight from the fillet down to its bottom, as wide there as the neck at the body
