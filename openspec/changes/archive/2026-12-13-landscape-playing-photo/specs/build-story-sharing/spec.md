## MODIFIED Requirements

### Requirement: Story Guitar Photos
The system SHALL show on the story, between the progress and the timeline, a section "The Guitar" when the switch is on and the linked design is steel-string. It shows five views rendered in the visitor's browser (Three-quarter, Front, Back, Headstock, Playing position) with the design's woods, part photos, rosette and pickguard; Playing position is landscape. "Preparing the photos…" shows while they render. A view opens full size, with previous and next. Without WebGL, the 3D unavailable message shows instead.

#### Scenario: Five views
- **GIVEN** a shared build showing its steel-string design
- **WHEN** a visitor opens the story
- **THEN** "The Guitar" shows five photos named Three-quarter, Front, Back, Headstock and Playing position

#### Scenario: Switch off or classical design
- **WHEN** the switch is off, no design is linked, or the linked design is classical
- **THEN** the story shows no "The Guitar" section

#### Scenario: A view full size
- **WHEN** the visitor opens the Front photo and presses next
- **THEN** the Back photo is shown with the counter "3 / 5"

#### Scenario: Sharp when enlarged
- **GIVEN** a phone whose screen is 844 points tall at 3 device pixels per point
- **WHEN** the story renders the photos
- **THEN** each standing photo is 1899 × 2532 pixels: as tall as the screen in device pixels, at least 1600 and at most 2880 pixels tall
- **AND** the Playing position photo is 2532 × 1899 pixels, landscape
