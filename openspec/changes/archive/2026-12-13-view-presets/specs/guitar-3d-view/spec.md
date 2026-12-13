## MODIFIED Requirements

### Requirement: Preset Views
The system SHALL offer the preset views "Front", "Three-quarter", "Side", "Back", "Headstock", "Bridge", "Rosette" and "Playing position". Choosing one moves the camera to it, with a short movement unless the user asks for reduced motion. "Rosette" frames the rosette close up. "Playing position" lays the guitar as an audience sees a right-handed player hold it; every other preset shows it upright. The 3D view opens on "Three-quarter".

#### Scenario: Choosing a view
- **WHEN** the user chooses "Headstock"
- **THEN** the camera shows the headstock with its six tuners, and "Headstock" is marked as the selected view

#### Scenario: Reduced motion
- **GIVEN** the user's system asks for reduced motion
- **WHEN** the user chooses "Back"
- **THEN** the back view is shown at once, without movement

#### Scenario: Rosette
- **WHEN** the user chooses "Rosette"
- **THEN** the camera shows the soundhole and its rosette filling most of the view

#### Scenario: Playing position
- **WHEN** the user chooses "Playing position"
- **THEN** the guitar lies with the body on the left and the neck pointing right, raised slightly, top facing the viewer

#### Scenario: Back to upright
- **GIVEN** the guitar is in the playing position
- **WHEN** the user chooses "Front" or "Reset view"
- **THEN** the guitar stands upright again
