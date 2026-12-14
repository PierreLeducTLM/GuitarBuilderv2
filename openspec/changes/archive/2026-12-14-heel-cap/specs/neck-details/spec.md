## MODIFIED Requirements

### Requirement: Heel on the Model
The system SHALL shape the 3D model's heel from its style and sizes. Over the heel length, ending at the body's neck end, the heel leaves the neck's back in a concave curve and drops straight to its flat cap, at the body's depth at the neck less the gap. Rounded has a rounded face narrowing slightly towards its cap. Pointed narrows to a point at its cap. Square has a flat face and flat sides that flare out 3.5 mm just above its cap.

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
- **THEN** the heel's sides are straight down to 15 mm above its bottom, then flare out 3.5 mm on each side, straight again over the bottom 5 mm

## ADDED Requirements

### Requirement: Heel Cap
The system SHALL show in the Neck group "Heel cap", None or one of the eight veneer species, None by default. With a species, the heel's bottom 5 mm show that species on the 3D model, whatever the Neck part's species; with None, the neck's wood. It is saved and copied with the other neck details, and the server refuses any other value. Its label is in English and French.

#### Scenario: Ebony heel cap
- **WHEN** the owner chooses ebony for the heel cap
- **THEN** the bottom 5 mm of the 3D model's heel show ebony, without moving the camera

#### Scenario: Save and reload
- **WHEN** the owner chooses ebony for the heel cap and selects "Save"
- **THEN** opening the design again shows ebony for the heel cap

#### Scenario: Unknown species
- **WHEN** a request saves a heel cap "oak"
- **THEN** the server refuses it

#### Scenario: French label
- **WHEN** the interface is in French
- **THEN** the input reads "Calotte du talon"
