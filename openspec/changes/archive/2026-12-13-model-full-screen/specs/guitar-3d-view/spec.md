## ADDED Requirements

### Requirement: Full Screen View
The system SHALL offer a "Full screen" control in the 3D view. It shows the view on the whole screen, or fills the window where the browser cannot. The preset views, "Reset view", "Reflection lines" and "Exit full screen" stay on screen. "Exit full screen" or the Escape key returns to the page with the camera kept. A selected preset is framed again for the new size.

#### Scenario: Entering full screen
- **WHEN** the user chooses "Full screen"
- **THEN** the 3D view fills the screen, with the preset views shown

#### Scenario: A preset in full screen
- **GIVEN** the 3D view is full screen
- **WHEN** the user chooses "Playing position"
- **THEN** the guitar lies in the playing position, framed for the whole screen

#### Scenario: Leaving full screen
- **GIVEN** the 3D view is full screen
- **WHEN** the user presses Escape or chooses "Exit full screen"
- **THEN** the page shows the 3D view in its place again
