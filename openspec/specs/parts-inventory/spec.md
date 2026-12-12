# parts-inventory Specification

## Purpose
A luthier keeps an inventory of the wood and hardware on the bench: tops, backs, necks, tuners, bridges and the rest. This capability lets a signed-in user catalogue each part with its category, species, dimensions, photos and, for wood, the measured wood panel it was tested as, so that a design can later be assembled from parts the user really has. It also defines who may see and change a part and its photos.

## Requirements

### Requirement: Parts Library Access
The system SHALL show at `/parts` the signed-in user's own parts. Parts are private: no other user, administrators included, can see or change them.

#### Scenario: Opening the library
- **GIVEN** a signed-in user who owns 3 parts
- **WHEN** the user opens `/parts`
- **THEN** the page bar shows "Parts" with a "Tools" return control
- **AND** the heading reads "Parts (3)" and the 3 parts are listed

#### Scenario: Administrator's library
- **GIVEN** an administrator who owns 1 part and another user who owns 2
- **WHEN** the administrator opens `/parts`
- **THEN** only the administrator's own part is listed

### Requirement: Parts List
The system SHALL list the user's parts as cards, most recently changed first. A card shows the part's cover photo (its first photo) or a placeholder, its name, its category, its species when set, and its dimensions when set. Selecting a card opens the part.

#### Scenario: Card content
- **GIVEN** a part "Sitka top" in category Top, species Spruce, length 560, width 215, thickness 3.5, 2 pieces and 2 photos
- **WHEN** the library is shown
- **THEN** its card shows the first photo, "Sitka top", "Top", "Spruce", "560 × 215 × 3.5 mm" and "2 pieces"

#### Scenario: Partial dimensions
- **GIVEN** a part with only a length of 650 and no photo
- **WHEN** the library is shown
- **THEN** its card shows the placeholder and "L 650 mm"

#### Scenario: Order
- **GIVEN** parts "A" changed yesterday and "B" changed today
- **WHEN** the library is shown
- **THEN** "B" is listed before "A"

#### Scenario: Opening a part
- **WHEN** the user selects the card of "Sitka top"
- **THEN** the URL becomes `/parts/<its id>` and the part page is shown

### Requirement: Parts List Loading, Errors and Empty State
The system SHALL show "Loading parts..." while the library loads, "Failed to load parts" when it cannot be read, and an empty state when the user has no part.

#### Scenario: Empty library
- **GIVEN** a user with no part
- **WHEN** the library is shown
- **THEN** the heading reads "Parts (0)"
- **AND** "No parts yet" and "Add the wood and hardware on your bench, with photos." are shown

#### Scenario: Load failure
- **WHEN** the parts cannot be read
- **THEN** the heading reads "Parts" and "Failed to load parts" is shown
- **AND** the empty state is not shown

### Requirement: Category Filter
The system SHALL offer above the list a "Category" filter with "All categories" followed by the fifteen categories. Choosing a category lists only that category's parts; "All categories" lists every part.

#### Scenario: Filtering
- **GIVEN** parts in categories Top, Top and Tuners
- **WHEN** the user chooses "Top"
- **THEN** only the two Top parts are listed

#### Scenario: Nothing in the category
- **GIVEN** no part in category Nut
- **WHEN** the user chooses "Nut"
- **THEN** "No parts in this category" is shown

### Requirement: Categories and Species
The system SHALL classify every part in one of fifteen categories, seven of which are wood categories, and SHALL offer nine species for wood parts. The names, in English and French, are listed in the scenarios.

#### Scenario: Wood categories
- **WHEN** the categories are listed
- **THEN** the wood categories are, in order: Top / Table, Back / Fond, Sides / Éclisses, Neck / Manche, Fretboard / Touche, Bridge / Chevalet and Binding / Filets

#### Scenario: Other categories
- **WHEN** the categories are listed
- **THEN** after the wood categories come Tuners / Mécaniques, Nut / Sillet de tête, Saddle / Sillet de chevalet, Bridge pins / Chevilles de chevalet, Pickguard / Plaque de protection, Rosette / Rosace, Strings / Cordes and Other / Autre

#### Scenario: Species
- **WHEN** the species are listed
- **THEN** they are, in order: Spruce / Épicéa, Cedar / Cèdre, Mahogany / Acajou, Rosewood / Palissandre, Maple / Érable, Koa / Koa, Walnut / Noyer, Ebony / Ébène and Other wood / Autre essence

### Requirement: New Part Dialog
The system SHALL open, from "New Part", a dialog titled "New Part" with a "Name" text field and a "Category" choice, both required, and the actions "Cancel" and "Create Part".

#### Scenario: Required fields
- **WHEN** the user selects "Create Part" with an empty name and no category
- **THEN** "Name is required" and "Category is required" are shown and nothing is created

#### Scenario: Cancel
- **WHEN** the user selects "Cancel"
- **THEN** the dialog closes and nothing is created

### Requirement: New Part Submission
The system SHALL create the part, owned by the submitting user, when "Create Part" is selected with valid fields, then open its page. While it is being created the button reads "Creating..." and a second selection creates nothing more. A failure keeps the dialog open with the entered values.

#### Scenario: Successful creation
- **WHEN** the user enters "Sitka top", chooses "Top" and selects "Create Part"
- **THEN** the part page of "Sitka top" opens with category Top, one piece and no other value set

#### Scenario: Double submission
- **WHEN** the user selects "Create Part" twice quickly
- **THEN** exactly one part is created

#### Scenario: Creation failure
- **WHEN** the server refuses the new part
- **THEN** "Failed to create part. Please try again." is shown and the dialog keeps the entered values

### Requirement: Part Page
The system SHALL show a part at `/parts/<part id>` with: a page bar holding the part's name, a "Parts" control that returns to `/parts`, "Save" and a "More actions" menu with "Delete Part"; the part's inputs; the linked wood panel's summary for a wood part; and the photos.

#### Scenario: Opening a part
- **WHEN** the owner opens `/parts/<id of "Sitka top">`
- **THEN** the bar shows "Sitka top" with "Parts", "Save" and "More actions"
- **AND** the inputs show the part's values and the photos are listed in upload order

#### Scenario: Loading
- **WHEN** the part is loading
- **THEN** "Loading part..." is shown

### Requirement: Part Inputs
The system SHALL offer the inputs Name, Category, Species, Length, Width, Thickness, Pieces, Wood panel and Notes. Species and Wood panel are shown only for a wood category. Length, width and thickness are in mm and optional; their ranges are listed in the scenarios. The width of a two-piece part is the width of one piece.

#### Scenario: Ranges
- **WHEN** the inputs are validated
- **THEN** Length must be between 1 and 1500, Width between 1 and 600, and Thickness between 0.1 and 150
- **AND** Pieces is 1 or 2, and Notes holds at most 2000 characters

#### Scenario: Messages
- **WHEN** the length is 1600, the width 0, the thickness 200, the name blank and the notes 2001 characters long
- **THEN** "Length must be between 1 and 1500", "Width must be between 1 and 600", "Thickness must be between 0.1 and 150", "Name is required" and "Notes must be at most 2000 characters" are shown

#### Scenario: Cleared dimension
- **WHEN** the user clears the thickness
- **THEN** no message is shown and the thickness is saved as not set

#### Scenario: Leaving a wood category
- **GIVEN** a part in category Top with species Spruce and a linked wood panel
- **WHEN** the user changes the category to Tuners
- **THEN** the Species and Wood panel inputs are hidden
- **AND** saving stores the part with no species and no wood panel

### Requirement: Wood Panel Link
The system SHALL let a wood part link to one of its owner's wood panels (`wood-panel-properties`), chosen from the owner's panels or "None". The part page then shows the panel's name, its target thickness and a link to `/wood-properties`. Deleting the panel removes the link.

#### Scenario: Linking a panel
- **GIVEN** the owner has a wood panel "Sitka #4" with a target thickness of 2.8 mm
- **WHEN** the owner chooses "Sitka #4" as the wood panel of "Sitka top" and saves
- **THEN** the part page shows "Sitka #4" and "Target thickness 2.8 mm"

#### Scenario: Panel deleted
- **GIVEN** "Sitka top" is linked to "Sitka #4"
- **WHEN** the owner deletes "Sitka #4"
- **THEN** "Sitka top" has no wood panel

#### Scenario: Another user's panel
- **WHEN** a request links a part to a wood panel the part's owner does not own
- **THEN** the server refuses it

### Requirement: Saving a Part
The system SHALL save the part's inputs only when "Save" is selected. "Save" is enabled only when an input changed and every input is valid. While saving it reads "Saving..."; a success shows "Part saved", and a failure shows "Failed to save part. Please try again." and keeps the entered values.

#### Scenario: Saving a change
- **WHEN** the owner changes the thickness to 3.2 and selects "Save"
- **THEN** "Part saved" is shown and reopening the part shows 3.2

#### Scenario: Nothing to save
- **WHEN** no input changed, or an input is invalid
- **THEN** "Save" is disabled

### Requirement: Unsaved Part Changes
The system SHALL mark a part with unsaved changes with "Unsaved changes" in the page bar, and SHALL ask "Discard changes?" with "Keep editing" and "Discard" before the "Parts" control or the shell navigation leaves the page. A reload or closing the tab asks the browser's own question.

#### Scenario: Leaving with changes
- **GIVEN** the owner changed the width without saving
- **WHEN** the owner selects "Parts"
- **THEN** "Discard changes?" is asked
- **AND** "Keep editing" stays on the part, and "Discard" opens `/parts` without saving

### Requirement: Part Photo Upload
The system SHALL let the owner add photos to a part with "Add Photos" (one or more files) and, on a device with a camera, "Camera". Photos are stored as soon as they are added, independently of "Save". While uploading, the button reads "Uploading...". The photo count is shown as "Photos (2 of 8)".

#### Scenario: Adding photos
- **GIVEN** a part with no photo
- **WHEN** the owner adds two JPEG files
- **THEN** both are listed in the order chosen, "Photos (2 of 8)" is shown and the first is the card's cover

#### Scenario: Upload failure
- **WHEN** a photo cannot be stored
- **THEN** "Failed to upload photo" is shown and the photos stored before stay listed

### Requirement: Part Photo Limits
The system SHALL accept at most 8 photos per part, each a JPEG, PNG or WebP image of at most 10 MB. Files beyond the limit or of another kind are not uploaded, with a message, and the server refuses them too.

#### Scenario: Too many photos
- **GIVEN** a part with 7 photos
- **WHEN** the owner adds 2 files
- **THEN** none is uploaded and "A part holds at most 8 photos" is shown

#### Scenario: Wrong kind or size
- **WHEN** the owner adds a PDF file or a 12 MB image
- **THEN** it is not uploaded and "Only JPEG, PNG or WebP images up to 10 MB" is shown

#### Scenario: Full part
- **GIVEN** a part with 8 photos
- **WHEN** its page is shown
- **THEN** "Add Photos" and "Camera" are disabled

### Requirement: Part Photo Gallery and Deletion
The system SHALL show a part's photos as thumbnails that open full size, and SHALL let the owner delete a photo after confirming "Delete this photo?". A failed deletion shows "Failed to delete photo" and keeps the photo.

#### Scenario: Viewing a photo
- **WHEN** the owner selects the second thumbnail
- **THEN** the photo opens full size with a close control

#### Scenario: Deleting a photo
- **WHEN** the owner selects the delete control of a photo and confirms with "Delete"
- **THEN** the photo is removed from the part and from storage

### Requirement: Private Photo Storage
The system SHALL store part photos in a private storage bucket under `<part id>/<file>`, where the file name is the upload time in milliseconds, an underscore, eight random lowercase letters or digits and the extension `jpg`, `png` or `webp`. Only the part's owner can upload, read, list or delete them, and the app shows them through links signed for one hour.

#### Scenario: No public link
- **WHEN** anyone requests a part photo without a signed link
- **THEN** the photo is not returned

#### Scenario: Another user's photos
- **WHEN** a user other than the owner tries to read, upload to or delete from `<part id>/`
- **THEN** the storage refuses it

### Requirement: Delete Part
The system SHALL offer "Delete Part" in "More actions", ask "Delete "<name>"?" with "The part and its photos will be deleted. This cannot be undone." and the actions "Cancel" and "Delete", and on confirmation delete the part's photos, then the part, and open `/parts` with "Part deleted".

#### Scenario: Confirmed deletion
- **GIVEN** "Sitka top" with 2 photos
- **WHEN** the owner selects "Delete Part" and confirms
- **THEN** `/parts` is shown with "Part deleted", and the part and both photo files are gone

#### Scenario: Deletion failure
- **WHEN** the deletion fails
- **THEN** "Failed to delete part. Please try again." is shown and the part page stays open

### Requirement: Inaccessible Part Links
The system SHALL send a user who opens `/parts/<id>` for a part that does not exist or that they do not own to `/parts`, replacing the history entry.

#### Scenario: Another user's part
- **WHEN** a user opens the URL of another user's part
- **THEN** `/parts` is shown and the other user's part is not revealed

### Requirement: Part Ownership
The system SHALL enforce on the server that only a part's owner reads, creates, changes or deletes it, that the owner and the timestamps are not writable by clients, and that every value rule of the part holds. The rules are listed in the scenarios.

#### Scenario: Other users and anonymous visitors
- **WHEN** another signed-in user, an administrator or an anonymous visitor requests a part
- **THEN** nothing is returned and no change is made

#### Scenario: Value rules
- **WHEN** a part is written with a blank name, an unknown category or species, a dimension out of its range, pieces other than 1 or 2, notes over 2000 characters, a species or wood panel on a non-wood category, more than 8 photos, a repeated photo name or a photo name not in the storage format
- **THEN** the server refuses the write

#### Scenario: Owner removed
- **WHEN** the owner's account is deleted
- **THEN** their parts are deleted with it

### Requirement: Persisted Part Attributes
The system SHALL store for each part: its id, owner, name, category, species (optional), length, width and thickness in mm (each optional), pieces, the linked wood panel (optional), notes (optional), the ordered list of photo file names, and the creation and last-change times.

#### Scenario: A new part's stored values
- **WHEN** "Brass nut" is created in category Nut
- **THEN** it is stored with 1 piece, no species, dimensions, wood panel or notes, and no photo

### Requirement: Parts Localization
The system SHALL show every label and message of the parts inventory in English and French, and SHALL format dimensions with the language's decimal separator.

#### Scenario: French
- **GIVEN** the language is French
- **WHEN** the library shows "Sitka top" with a thickness of 3.5
- **THEN** the heading reads "Pièces (1)", the category reads "Table" and the dimensions end with "3,5 mm"
