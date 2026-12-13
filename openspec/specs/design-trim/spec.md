# design-trim Specification

## Purpose
A rosette and a pickguard from the user's parts inventory on the designer's 3D model. The owner marks the rosette, or traces the pickguard, on one of the part's photos and says which side the neck points to. The model then shows the photo at its real size, turned to face the neck. The pickguard can be moved and turned, and warnings flag when the trim meets the body's edge, the soundhole or each other.

## Requirements

### Requirement: Trim Slots
The system SHALL give every design a Rosette slot and a Pickguard slot. Each slot holds either nothing, which means the model's default rosette or pickguard, or one part of the Rosette or Pickguard category of `parts-inventory`.

#### Scenario: A new design
- **WHEN** a design is created
- **THEN** both slots are empty and the model shows the default rosette and pickguard

### Requirement: Trim Section
The system SHALL show the design's owner a collapsible "Rosette and pickguard" group below the Woods group, with one choice per slot. Each choice offers "Default" and then the owner's parts of the slot's category by name. A slot with no part of its category shows "No parts in this category" and a link to `/parts`. A chosen part that is not prepared shows "Not prepared for the 3D model" and a link to its page.

#### Scenario: Choices of the rosette
- **GIVEN** the owner has the Rosette parts "Abalone rosette" and "Herringbone rosette", and the Pickguard part "Tortoise guard"
- **WHEN** the owner opens the Rosette choice
- **THEN** it lists "Default", "Abalone rosette" and "Herringbone rosette", and not "Tortoise guard"

#### Scenario: A part not prepared
- **WHEN** the owner chooses a Rosette part that has no marks
- **THEN** the choice shows "Not prepared for the 3D model" with a link to the part's page, and the model keeps the default rosette

#### Scenario: Administrator
- **WHEN** an administrator opens another user's design
- **THEN** the group is not shown and the model shows the default rosette and pickguard

### Requirement: Preparing a Rosette Photo
The system SHALL let the owner of a Rosette part with photos open "Prepare for the 3D model", choose one of its photos, mark the rosette's centre, inner edge and outer edge on it, and enter its outer diameter, from 40 to 250 mm. The dialog shows the inner diameter that follows. "Save" stores the marks with the part; "Remove" clears them.

#### Scenario: Marking a rosette
- **GIVEN** a Rosette part with a photo
- **WHEN** the owner marks a centre, an inner edge at 300 px and an outer edge at 400 px from it, enters 120 mm and selects "Save"
- **THEN** the dialog showed "Inner diameter: 90 mm", and the part reads "Prepared for the 3D model"

#### Scenario: Diameter out of range
- **WHEN** the owner enters an outer diameter of 30 mm
- **THEN** "Save" is disabled and the field says it must be from 40 to 250 mm

#### Scenario: Keyboard
- **WHEN** the owner focuses a mark and presses an arrow key
- **THEN** the mark moves by one photo pixel, or ten with Shift

### Requirement: Preparing a Pickguard Photo
The system SHALL let the owner of a Pickguard part with photos open "Prepare for the 3D model", choose one of its photos, click from 3 to 200 points around the pickguard's outline, and enter its length, the largest distance across it, from 30 to 400 mm. "Undo last point" and "Start over" correct the outline. "Save" stores the outline with the part; "Remove" clears it.

#### Scenario: Tracing a pickguard
- **GIVEN** a Pickguard part with a photo
- **WHEN** the owner clicks 12 points around the pickguard, enters 150 mm and selects "Save"
- **THEN** the part reads "Prepared for the 3D model"

#### Scenario: Too few points
- **WHEN** the owner has clicked 2 points
- **THEN** "Save" is disabled and the dialog asks for at least 3 points

#### Scenario: Undo
- **WHEN** the owner has clicked 5 points and selects "Undo last point"
- **THEN** 4 points remain

### Requirement: Neck Side of a Photo
The system SHALL ask, when a rosette or pickguard photo is prepared, on which side of the photo the guitar's neck points: "Top", "Right", "Bottom" or "Left", "Top" by default, with a "Neck" tag on that side of the photo. The model turns the photo so that side faces the neck, without mirroring it. Marks stored without a side have the neck at the top.

#### Scenario: Neck on the photo's right
- **GIVEN** a rosette photo taken with the neck pointing to the photo's right, an abalone arc on the photo's left
- **WHEN** the owner chooses "Right", marks the rosette and the design shows it
- **THEN** the photo is turned a quarter counterclockwise: its right faces the neck, and the arc is round the tail side of the soundhole

#### Scenario: Default side
- **WHEN** the owner opens the dialog on a part with no marks
- **THEN** "Neck side of the photo" reads "Top"

### Requirement: Motif Storage Rules
The system SHALL enforce on the server that a part's marks match its category, name one of its photos, lie on that photo, and keep their sizes in range. Removing that photo, or changing the part's category, clears the marks. Only the part's owner can change them.

#### Scenario: Marks for another category
- **WHEN** a request stores rosette marks on a Pickguard part
- **THEN** the server refuses it

#### Scenario: Unknown neck side
- **WHEN** a request stores marks whose neck side is "up"
- **THEN** the server refuses it

#### Scenario: Photo removed
- **GIVEN** a prepared Rosette part
- **WHEN** the owner removes the photo the marks were made on
- **THEN** the part is no longer prepared and designs using it show the default rosette

#### Scenario: Another user
- **WHEN** a request changes the marks of another user's part
- **THEN** the server changes nothing

### Requirement: Rosette on the Model
The system SHALL show a prepared rosette on the 3D model in place of the default rosette rings, as a ring of the photo centred on the soundhole, the photo's neck side towards the neck. Its outer diameter is the one entered; its inner edge is the marked one at the same scale, or the soundhole's edge when that is larger. The photo fades into the top over the last 6 % of its outer radius.

#### Scenario: Real size
- **GIVEN** a rosette prepared with an outer diameter of 120 mm and an inner diameter of 90 mm, and a soundhole of 100 mm
- **WHEN** it is chosen for the design
- **THEN** the model shows the photo's ring from 50 mm to 60 mm from the soundhole's centre, without moving the camera

#### Scenario: A photo that cannot be loaded
- **WHEN** the rosette's photo cannot be loaded
- **THEN** the model shows the default rosette

### Requirement: Pickguard on the Model
The system SHALL show a prepared pickguard on the 3D model in place of the default one: the traced outline, smoothed, at its real size, showing its photo. At rotation 0, the photo's neck side is towards the neck. It is centred where the default pickguard is, then moved and turned by the design's pickguard position.

#### Scenario: Shape and size
- **GIVEN** a pickguard traced with a length of 150 mm
- **WHEN** it is chosen for the design
- **THEN** the model's pickguard is the traced shape, 150 mm at its longest, showing the photo inside the outline

#### Scenario: A photo that cannot be loaded
- **WHEN** the pickguard's photo cannot be loaded
- **THEN** the model shows the default pickguard

### Requirement: Pickguard Position
The system SHALL show, when a prepared pickguard is chosen, "Across" and "Along" from −150 to 150 mm and "Rotation" from −180 to 180°, all 0 by default. Across moves the pickguard towards the treble side, Along towards the neck, and Rotation turns it counterclockwise as seen from the front. Values out of range are refused like the designer's other inputs.

#### Scenario: Moving the pickguard
- **WHEN** the owner sets Along to 10 mm
- **THEN** the model's pickguard moves 10 mm towards the neck

#### Scenario: Out of range
- **WHEN** the owner enters 200 in Across
- **THEN** the input shows the range error and the design cannot be saved

### Requirement: Saving Trim Choices
The system SHALL save the trim choices and the pickguard position with "Save", together with the design's values. A changed choice or position is an unsaved change, and "Duplicate" copies them. The server keeps the position within its ranges.

#### Scenario: Saving
- **WHEN** the owner chooses "Abalone rosette", sets Rotation to 15° and selects "Save"
- **THEN** reopening the design shows "Abalone rosette" and a rotation of 15°

#### Scenario: Duplicate
- **GIVEN** a saved design whose Pickguard is "Tortoise guard" with Across 5 mm
- **WHEN** the owner duplicates it
- **THEN** the copy's Pickguard is "Tortoise guard" with Across 5 mm

### Requirement: Trim Warnings
The system SHALL add to the designer's warnings: "The pickguard goes past the body's edge" when a point of the placed pickguard is outside the body, "The pickguard covers the soundhole" when it reaches into the soundhole, "The pickguard overlaps the rosette" when it reaches into a prepared rosette, and "The rosette's inner edge is inside the soundhole" when its inner radius is more than 0.5 mm smaller than the soundhole's.

#### Scenario: Past the edge
- **WHEN** the owner sets Across to 150 mm
- **THEN** "The pickguard goes past the body's edge" is shown

#### Scenario: Rosette too small
- **GIVEN** a soundhole of 100 mm
- **WHEN** a rosette with an inner diameter of 90 mm is chosen
- **THEN** "The rosette's inner edge is inside the soundhole" is shown

#### Scenario: No warning by default
- **WHEN** both slots are empty
- **THEN** none of these warnings is shown

### Requirement: Trim Choice Rules
The system SHALL enforce on the server that the Rosette and Pickguard slots hold only a part owned by the design's owner and in the slot's category. Deleting a part, or changing its category, empties the slots that held it.

#### Scenario: Another user's part
- **WHEN** a request puts another user's Rosette part in a design's Rosette slot
- **THEN** the server refuses it

#### Scenario: Wrong category
- **WHEN** a request puts a Pickguard part in the Rosette slot
- **THEN** the server refuses it

#### Scenario: Part deleted
- **GIVEN** a design whose Pickguard is "Tortoise guard"
- **WHEN** the owner deletes "Tortoise guard"
- **THEN** the design's Pickguard is empty and the model shows the default pickguard

### Requirement: Trim Photo Privacy
The system SHALL give the designer and the dialog the photos of the owner's own parts only, through signed links that expire (`parts-inventory`: Private Photo Storage). An administrator viewing another user's design receives no photo link and sees the default rosette and pickguard.

#### Scenario: Administrator
- **WHEN** an administrator opens another user's design whose Rosette holds a prepared part
- **THEN** the page holds no link to that part's photo

### Requirement: Trim Localization
The system SHALL show every label and message of the trim group, the pickguard position, the warnings and the dialog in English and French, with the language's decimal separator.

#### Scenario: French
- **GIVEN** the language is French
- **WHEN** the designer shows the group
- **THEN** it is titled "Rosace et plaque de protection"

### Requirement: No Pickguard
The system SHALL offer "None" in the Pickguard choice, after "Default", even when the owner has no Pickguard parts. With "None" the 3D model shows no pickguard, and the pickguard position and pickguard warnings do not apply. "None" is saved with the design, copied by "Duplicate" and shown on read-only views. The server refuses a design with both "None" and a pickguard part.

#### Scenario: Removing the pickguard
- **GIVEN** a design showing the default pickguard
- **WHEN** the owner chooses "None" for the pickguard and selects "Save"
- **THEN** the 3D model shows no pickguard, and after a reload the Pickguard choice still reads "None"

#### Scenario: No pickguard parts
- **GIVEN** an owner with no Pickguard parts
- **WHEN** the "Rosette and pickguard" group is shown
- **THEN** the Pickguard choice offers "Default" and "None", with a link to Parts

#### Scenario: Both at once
- **WHEN** a request saves a design with "None" and a pickguard part
- **THEN** the server refuses it

#### Scenario: Read-only view
- **GIVEN** a design saved with "None"
- **WHEN** an administrator opens it
- **THEN** the 3D model shows no pickguard
