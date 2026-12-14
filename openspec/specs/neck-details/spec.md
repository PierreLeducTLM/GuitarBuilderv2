# neck-details Specification

## Purpose
The heel's style and sizes, an optional volute behind the nut, and the headstock's face and back veneers of a guitar design. They are set in the designer, shown on the 3D model, saved with the design and checked by the database.

## Requirements

### Requirement: Neck Details Inputs
The system SHALL show in the Neck group "Heel style" (Rounded, Pointed or Square; Rounded by default), "Heel length" from 40 to 120 mm (80), "Heel gap above the back" from 0 to 40 mm (2), "Volute" (off) and, while it is on, "Volute length" from 20 to 80 mm (45). The Headstock group shows "Face veneer" (Default or a species) and "Back veneer" (None or a species). The species are spruce, cedar, mahogany, rosewood, maple, koa, walnut and ebony.

#### Scenario: Defaults
- **WHEN** the owner opens a new design
- **THEN** the heel is Rounded, 80 mm long with a 2 mm gap, the volute is off, the face veneer is Default and the back veneer is None

#### Scenario: Volute length
- **WHEN** the owner turns the volute on
- **THEN** "Volute length" appears with 45 mm

#### Scenario: Out of range
- **WHEN** the owner enters a heel length of 30 mm
- **THEN** the field says it must be between 40 and 120 mm, and "Save" is disabled

#### Scenario: Read-only
- **WHEN** an administrator opens another user's design
- **THEN** the inputs show the saved values and cannot be changed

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

### Requirement: Saving Neck Details
The system SHALL save the neck details with "Save", with the design's other values. A change is an unsaved change, "Duplicate" copies them, and opening the design again shows them.

#### Scenario: Save and reload
- **WHEN** the owner chooses a Pointed heel, turns the volute on, chooses walnut for the back veneer and selects "Save"
- **THEN** opening the design again shows the same choices

#### Scenario: Unsaved change
- **WHEN** the owner changes the heel style
- **THEN** the designer shows that the design has unsaved changes

### Requirement: Neck Details Rules
The system SHALL enforce on the server that the heel style is one of the three, the sizes are within their ranges and the veneers are empty or one of the eight species. A design's neck details can be changed only by its owner.

#### Scenario: Unknown style
- **WHEN** a request saves a heel style "carved"
- **THEN** the server refuses it

#### Scenario: Out of range
- **WHEN** a request saves a volute length of 100 mm
- **THEN** the server refuses it

#### Scenario: Another user
- **WHEN** a request changes another user's design's heel style
- **THEN** the server changes nothing

### Requirement: Neck Details Localization
The system SHALL show every label, option, hint and message of the neck details in English and French.

#### Scenario: French
- **WHEN** the interface is in French
- **THEN** the inputs read "Style du talon", "Longueur du talon", "Écart du talon au-dessus du fond", "Volute", "Longueur de la volute", "Placage de la tête" and "Placage du dos de la tête"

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
