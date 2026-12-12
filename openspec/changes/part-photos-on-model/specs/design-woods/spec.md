## MODIFIED Requirements

### Requirement: Woods on the Model
The system SHALL show on the 3D model the species of each chosen part in place of the slot's default wood, on the parts listed in the scenarios, unless the part's photo is shown (Part Photos on the Model). A two-piece Top or Back is bookmatched, a two-piece Back with its centre strip; a one-piece one is not. A part whose species is "Other wood", or not set, keeps the default.

#### Scenario: Parts of the model per slot
- **WHEN** a wood is chosen for a slot
- **THEN** Top changes the top, Back the back, Sides the sides, Neck the neck, heel cap and headstock, Fretboard the fretboard, Bridge the bridge, and Binding the top, back and side bindings
- **AND** the headstock face, the bridge pins and the rosette keep their default materials

#### Scenario: Species finishes
- **WHEN** the species are shown on the model
- **THEN** Spruce, Cedar, Mahogany, Rosewood, Maple, Koa, Walnut and Ebony each have their own wood finish from the `finish` tokens

#### Scenario: A choice that changes nothing
- **WHEN** the chosen species is the slot's default wood, in two pieces for a Top or Back, and the part has no photo
- **THEN** the model looks exactly like the default finish

#### Scenario: Live update
- **WHEN** the owner changes a choice, before saving
- **THEN** the model shows the new wood without moving the camera

## ADDED Requirements

### Requirement: Part Photos on the Model
The system SHALL show on the 3D model the cover photo (first photo) of the part chosen for the Top, Back or Sides, in place of its species. The photo keeps its proportions: it covers the surface, centred and cropped, its long side along the board's length. A two-piece part shows the photo on one half and its mirror image on the other; a two-piece Back keeps its centre strip. Neck, Fretboard, Bridge and Binding keep the species.

#### Scenario: A top with a photo
- **GIVEN** the owner's Top part "Sitka top" has two photos
- **WHEN** the owner chooses "Sitka top" for the Top
- **THEN** the model's top shows the first photo of "Sitka top" without moving the camera
- **AND** the Top choice reads "The 3D view shows this part's photo."

#### Scenario: Bookmatched sides
- **GIVEN** a two-piece Sides part with a photo
- **WHEN** it is chosen for the Sides
- **THEN** each half of the sides shows the photo, the second mirrored

#### Scenario: No photo
- **WHEN** the chosen part has no photo
- **THEN** the model shows its species as in Woods on the Model, and the choice shows no photo note

#### Scenario: A photo that cannot be loaded
- **WHEN** the photo of a chosen part cannot be loaded
- **THEN** the surface keeps the species finish, or the default finish when the species has none

#### Scenario: Neck with a photo
- **WHEN** a Neck part with a photo is chosen
- **THEN** the neck shows its species, not the photo, and the choice shows no photo note

### Requirement: Part Photo Privacy on the Model
The system SHALL give the 3D view the photos of the owner's own parts only, through signed links that expire, as for every part photo (`parts-inventory`: Private Photo Storage). An administrator viewing another user's design sees the default finish and receives no photo link.

#### Scenario: Administrator
- **WHEN** an administrator opens another user's design whose Top holds a part with a photo
- **THEN** the page holds no link to that photo and the model shows the default top
