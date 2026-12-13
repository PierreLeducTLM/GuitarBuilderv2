# design-woods Specification

## Purpose
A luthier assembles a design from the wood on the bench. This capability lets the owner of a design choose, for each of its seven wood parts, one of their own inventory parts (`parts-inventory`), shows the chosen species on the 3D model (`guitar-3d-view`), and checks that each chosen part is at least the size the design needs.

## Requirements

### Requirement: Wood Slots
The system SHALL give every design seven wood slots, named and ordered like the wood categories of `parts-inventory`: Top, Back, Sides, Neck, Fretboard, Bridge and Binding. Each slot holds either nothing, which means the default wood, or one part of the slot's category.

#### Scenario: A new design
- **WHEN** a design is created
- **THEN** its seven slots are empty and the model shows the default finish

### Requirement: Woods Section
The system SHALL show the design's owner a collapsible "Woods" group below the designer's inputs, with one choice per slot. Each choice offers "Default (<default wood>)" and then the owner's parts of the slot's category, as "<name> · <species>", or "<name>" when the part has no species. A slot with no part of its category shows "No parts in this category" and a link to `/parts`.

#### Scenario: Choices of the top
- **GIVEN** the owner has the Top parts "Sitka top" (Spruce) and "Cedar top" (Cedar), and the Back part "EIR back"
- **WHEN** the owner opens the Top choice
- **THEN** it lists "Default (Spruce)", "Sitka top · Spruce" and "Cedar top · Cedar", and not "EIR back"

#### Scenario: Default woods
- **WHEN** the Woods group is shown
- **THEN** the defaults read Top "Default (Spruce)", Back and Sides "Default (Rosewood)", Neck "Default (Mahogany)", Fretboard and Bridge "Default (Ebony)" and Binding "Default (Ivoroid)"

#### Scenario: No part of the category
- **GIVEN** the owner has no Binding part
- **WHEN** the Woods group is shown
- **THEN** the Binding slot shows "No parts in this category" with a link to `/parts`

#### Scenario: Administrator
- **WHEN** an administrator opens another user's design
- **THEN** the Woods group is not shown and the model shows the default finish

### Requirement: Saving Wood Choices
The system SHALL save the wood choices with "Save", together with the design's values. A changed choice is an unsaved change ("Unsaved changes", "Discard changes?"), and "Duplicate" copies the stored choices.

#### Scenario: Saving a choice
- **WHEN** the owner chooses "Cedar top · Cedar" for the Top and selects "Save"
- **THEN** "Design saved" is shown, and reopening the design shows "Cedar top · Cedar" chosen

#### Scenario: Unsaved choice
- **WHEN** the owner changes the Back choice without saving
- **THEN** "Unsaved changes" is shown and "Save" is enabled

#### Scenario: Duplicate
- **GIVEN** a saved design whose Top is "Cedar top"
- **WHEN** the owner duplicates it
- **THEN** the copy's Top is "Cedar top"

### Requirement: Wood Needs
The system SHALL compute for each slot the size, in mm, that a part must at least have for the design. The sizes are listed in the scenarios. L is the body length, B the lower bout width, S the side length (`guitar-design`, Derived Readouts), D the depth at the tail, H the headstock length, N the distance from the nut to the body's neck end, and W the larger of the headstock width and the fretboard width at the neck end.

#### Scenario: Needs of one piece
- **WHEN** the needs are computed for a one-piece part
- **THEN** Top and Back need L × B × 2.5, Sides 2 × S × D × 2.0, Neck (H + N) × W × 18, Fretboard F × E × 6, Bridge 152 × 35 × 8.5 for a steel-string design, and Binding a length of S and a thickness of 2.2
- **AND** F is the distance from the nut to the fretboard's end and E the fretboard width at its end (`guitar-design`, Fretboard Geometry)

#### Scenario: Needs of two pieces
- **WHEN** the needs are computed for a two-piece part
- **THEN** each piece of a Top, Back or Neck needs half the width, each piece of Sides needs a length of S, and the Fretboard, Bridge and Binding needs are unchanged

#### Scenario: Orchestra
- **GIVEN** the Orchestra defaults of a steel-string design
- **WHEN** the needs are shown
- **THEN** a two-piece Top reads "Needs 2 pieces of 492 × 190.5 × 2.5 mm", two-piece Sides "Needs 2 pieces of 749.1 × 105 × 2 mm", a one-piece Neck "Needs 532.8 × 76 × 18 mm", the Fretboard "Needs 450 × 61.9 × 6 mm", the Bridge "Needs 152 × 35 × 8.5 mm" and the Binding "Needs 749.1 mm long and 2.2 mm thick"

### Requirement: Fit Check
The system SHALL compare each chosen part's length, width and thickness with the slot's need and show the result under the choice: "Fits" when every checked dimension is set and at least the need, otherwise one message per dimension that is too small or not measured. The comparison is exact; the values are shown to 0.1 mm, or to 0.01 mm when that is what tells them apart.

#### Scenario: A part that fits
- **GIVEN** the Orchestra defaults and a two-piece Top of 560 × 215 × 3.5 mm
- **THEN** the Top shows "Fits"

#### Scenario: Too small
- **GIVEN** the Orchestra defaults and a two-piece Top of 480 × 180 × 2 mm
- **THEN** the Top shows "Too short: 480 mm, needs 492 mm", "Too narrow: 180 mm, needs 190.5 mm" and "Too thin: 2 mm, needs 2.5 mm"

#### Scenario: Not measured
- **GIVEN** a chosen Neck part with only a length of 650 mm
- **THEN** the Neck shows "Width not measured" and "Thickness not measured", and not "Fits"

#### Scenario: One-piece sides
- **GIVEN** the Orchestra defaults and a one-piece Sides part of 800 × 110 × 2.2 mm
- **THEN** the Sides show "Too short: 800 mm, needs 1498.2 mm"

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

### Requirement: Wood Choice Rules
The system SHALL enforce on the server that each slot holds only a part owned by the design's owner and in the slot's category. Deleting a part, or changing its category, empties the slots that held it.

#### Scenario: Another user's part
- **WHEN** a request puts another user's part in a slot of a design
- **THEN** the server refuses it

#### Scenario: Wrong category
- **WHEN** a request puts a Back part in the Top slot
- **THEN** the server refuses it

#### Scenario: Part deleted
- **GIVEN** a design whose Top is "Cedar top"
- **WHEN** the owner deletes "Cedar top"
- **THEN** the design's Top is empty and the model shows the default top

#### Scenario: Category changed
- **GIVEN** a design whose Top is "Cedar top"
- **WHEN** the owner changes "Cedar top" to category Back
- **THEN** the design's Top is empty

### Requirement: Woods Localization
The system SHALL show every label and message of the Woods group in English and French, with the language's decimal separator.

#### Scenario: French
- **GIVEN** the language is French and the Orchestra defaults
- **WHEN** a two-piece Top of 480 mm long is checked
- **THEN** the group is titled "Bois" and shows "Trop court : 480 mm, il faut 492 mm" and "Il faut 2 pièces de 492 × 190,5 × 2,5 mm"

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
The system SHALL give the 3D view the photos of the owner's own parts only, through signed links that expire, as for every part photo (`parts-inventory`: Private Photo Storage). An administrator viewing another user's design sees the default finish and receives no photo link. A visitor of a story that shows its guitar (`build-story-sharing`: Anonymous Guitar Access) receives links to the photos that guitar's model uses, and no others.

#### Scenario: Administrator
- **WHEN** an administrator opens another user's design whose Top holds a part with a photo
- **THEN** the page holds no link to that photo and the model shows the default top

#### Scenario: Story visitor
- **GIVEN** a shared build showing its design, whose Top part has two photos
- **WHEN** a visitor opens the story
- **THEN** the page holds a link to the Top part's first photo and none to its second

### Requirement: Finished Look of Part Photos
The system SHALL show the photos of the Top, Back and Sides on the 3D model as under a blonde shellac finish, the owner's photos being of bare wood. Per channel, in linear light, with R the bare value and Y the pixel's luminance: f = 1 + 2.9·(1 − Y)^1.4, k = f·(1 − R)²/(2R), and the finished value is (1 + k − √(k² + 2k)) × (1, 0.965, 0.86). Dark woods change much more than light ones. The stored photo is unchanged.

#### Scenario: Rosewood deepens
- **WHEN** a bare rosewood pixel (140, 95, 75) is shown on the model
- **THEN** it is drawn as (95, 55, 39)

#### Scenario: Spruce barely changes
- **WHEN** a bare spruce pixel (222, 206, 170) is shown on the model
- **THEN** it is drawn as (213, 190, 141)

#### Scenario: The photo in the inventory
- **WHEN** the owner opens the part's photos in the parts inventory
- **THEN** they are shown as taken

### Requirement: Back Centre Strip
The system SHALL offer, under the Back choice in the designer's Woods section, a "Back centre strip" switch, on by default. With it off, the model's two-piece back is bookmatched without its ivoroid and black centre strip, whether it shows the default wood, a species or a part's photo. When the chosen Back part is one piece, the switch is disabled and reads "A one-piece back has no centre strip." The choice is saved with the design and shown wherever its model is shown.

#### Scenario: Removing the strip
- **GIVEN** a design whose Back is the default two-piece rosewood
- **WHEN** the owner turns off "Back centre strip" and saves
- **THEN** the model's back shows no centre strip, now and when the design is opened again

#### Scenario: A one-piece back
- **WHEN** the chosen Back part is one piece
- **THEN** the switch is disabled with "A one-piece back has no centre strip."

#### Scenario: Existing designs
- **WHEN** a design saved before this choice existed is opened
- **THEN** its back keeps its centre strip

#### Scenario: On the story
- **GIVEN** a shared build showing a design without a back strip
- **WHEN** a visitor views its guitar
- **THEN** the back shows no centre strip
