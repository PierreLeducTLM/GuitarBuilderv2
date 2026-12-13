# guitar-3d-view Specification

## Purpose
Shows a guitar design as a realistic 3D instrument generated from its exact flat geometry and body depths, so a luthier can judge the design in the round and check the smoothness of its outline before building it.

## Requirements

### Requirement: Plan and 3D Switch
The system SHALL show above the designer's drawing a switch with the options "Plan" and "3D". The designer opens on "Plan". Choosing "3D" replaces the plan with the 3D view and adds `?view=3d` to the address, so that a reload or a shared link reopens the 3D view. Switching SHALL NOT change the design's values or its unsaved state.

#### Scenario: Opening the 3D view
- **GIVEN** a steel-string design opened at `/designs/<id>`
- **WHEN** the owner chooses "3D"
- **THEN** the 3D model of the design is shown in place of the plan
- **AND** the address is `/designs/<id>?view=3d`

#### Scenario: Reopening from the address
- **WHEN** a user who may read the design opens `/designs/<id>?view=3d`
- **THEN** the designer opens with "3D" selected

#### Scenario: Unsaved changes survive the switch
- **GIVEN** the owner changed the waist width and did not save
- **WHEN** the owner switches to "3D" and back to "Plan"
- **THEN** the changed waist width is still in its input and "Unsaved changes" is still shown

#### Scenario: Read-only viewer
- **WHEN** an administrator opens another user's steel-string design and chooses "3D"
- **THEN** the 3D view is shown, and the inputs stay read-only

### Requirement: Steel-string Designs Only
The system SHALL generate the 3D model for steel-string designs only. For a classical design, choosing "3D" SHALL show the message "The 3D view is available for steel-string designs for now." instead of a model.

#### Scenario: Classical design
- **GIVEN** a classical design
- **WHEN** the owner chooses "3D"
- **THEN** "The 3D view is available for steel-string designs for now." is shown and no model is drawn

### Requirement: Model Follows the Flat Geometry
The system SHALL build the model from the same geometry as the plan, so that every part placed in the plan sits at the same place in the model, measured on the top's plane. The parts are listed in the scenarios. Lengths are in mm and measured as in `guitar-design`: y from the body's neck end along the centreline, x from the centreline, bass side negative.

#### Scenario: Outline and parts at the Orchestra defaults
- **GIVEN** a steel-string design with the Orchestra shape at its defaults
- **WHEN** its model is built
- **THEN** the edge of the top follows the design's outline: 492 long, and 286, 238 and 381 wide at 95, 188 and 352
- **AND** the soundhole is 100 across, centred at 146
- **AND** the nut's face is 357.8 before the body's neck end
- **AND** the saddle runs from (−28.5, 291.9) to (28.5, 289.4)
- **AND** the bridge covers y from 277.4 to 312.4 and x from −76 to 76
- **AND** the fretboard ends at 92.2

#### Scenario: Frets
- **GIVEN** a scale length S and a fret count F
- **WHEN** the model is built
- **THEN** it has F frets, fret n lying across the fretboard at d(n) = S − S / 2^(n/12) from the nut
- **AND** with S = 645.2, fret 12 is 322.60 from the nut

#### Scenario: Headstock paddle
- **GIVEN** a nut width of 44.5, a headstock length of 175 and a headstock width of 76
- **WHEN** the model is built
- **THEN** the headstock's outline, measured along its own face, is the plan's paddle: 44.5 wide at the nut, 76 wide from 25 to 175 from the nut

#### Scenario: Other headstock shapes
- **WHEN** the design's headstock is tapered, crowned or traced
- **THEN** the headstock's outline, measured along its own face, is the plan's headstock of that shape

#### Scenario: Live geometry
- **WHEN** the owner changes the scale length from 645.2 to 632.5
- **THEN** the frets, the nut, the headstock, the saddle, the bridge and the strings move in the model without any further action

### Requirement: Body Depth in the Model
The system SHALL give the body sides a depth that varies along the centreline from the design's depth at the neck end to its depth at the tail. The top is flat. The back is arched outward, with its rise given in the scenarios.

#### Scenario: Depth along the body
- **GIVEN** a body length L, a depth at the neck end Dn and a depth at the tail Dt
- **WHEN** the sides are built
- **THEN** at distance y from the neck end the sides are D(y) = Dn + (Dt − Dn) × y / L deep, measured from the top's plane to the back's edge
- **AND** for the Orchestra defaults (L 492, Dn 92, Dt 105) the sides are 97.0 deep at the waist position 188

#### Scenario: Arched back
- **GIVEN** the half-width w(y) of the outline at distance y, and a point of the back at distance x from the centreline
- **WHEN** the back is built
- **THEN** it lies 4 × (1 − (x / w(y))²) × sin(π × y / L) mm below the edge plane at that y
- **AND** its rise is 4 mm at the centreline halfway along the body, and 0 at the edge

### Requirement: Construction of the Model
The system SHALL build a steel-string guitar with a fixed construction that the design does not change. The parts and their sizes are listed in the scenarios.

#### Scenario: Neck and fretboard
- **WHEN** the neck is built
- **THEN** the fretboard is 6 mm thick, with a pearl dot between frets 2 and 3, 4 and 5, 6 and 7, 8 and 9, 14 and 15, and 16 and 17, and two dots between frets 11 and 12
- **AND** the neck, fretboard included, is 21 mm thick at the nut and 24 mm at the body's neck end, with a rounded back that grows into a heel against the body

#### Scenario: Headstock
- **WHEN** the headstock is built
- **THEN** it is tilted back 14° from the fretboard's plane at the nut and is 14 mm thick, with a rosewood face veneer
- **AND** it carries six tuners, three on each side, with their posts on the face and their buttons beside the edges
- **AND** each post is 13 mm in from the headstock's edge at its distance from the nut, and never past the middle of that side

#### Scenario: Bridge and strings
- **WHEN** the bridge is built
- **THEN** it is an ebony bridge of the design's shape on the plan's bridge footprint, with a bone saddle along the saddle line and six bridge pins behind it
- **AND** a belly bridge has corners rounded 8 mm and wings that slope down beyond 38 mm from the centreline to 55 % of its height at the ends; a rectangle bridge is a flat block with corners rounded 3 mm; a pyramid bridge is that block with each end sloping down over its last 16 mm to 40 % of its height
- **AND** six strings run from the pins over the saddle and the nut to the tuner posts: they are evenly spaced across the saddle line, the lowest string on the bass side ends at the bass post nearest the nut, and the four lowest strings are wound

#### Scenario: Body trim
- **WHEN** the body is built
- **THEN** the top and the back have a binding 2.2 mm wide around their edges, with a black purfling line inside the top's binding
- **AND** the soundhole has a rosette with an abalone ring, a pickguard lies beside the soundhole on the treble side, and a strap button sits at the tail

### Requirement: Default Finish
The system SHALL show every model in one default finish, listed in the scenarios, except where a design's wood slot holds a part whose species replaces it (`design-woods`, Woods on the Model). The default woods and materials SHALL look like the approved reference images (Approved Look).

#### Scenario: Woods and materials
- **WHEN** a model is shown
- **THEN** the top is Sitka spruce and the back and sides East Indian rosewood, the back bookmatched with a centre strip
- **AND** the neck is mahogany, the fretboard, bridge and pins ebony, the nut and saddle bone, and the binding ivoroid
- **AND** the pickguard is tortoiseshell, the frets nickel, the tuners chrome, the four wound strings bronze and the two plain strings steel
- **AND** the wood surfaces have a gloss finish that reflects the surroundings

#### Scenario: A chosen wood
- **GIVEN** a design whose Top slot holds a Cedar part
- **WHEN** its model is shown
- **THEN** the top is cedar and every other part keeps the default finish

### Requirement: Approved Look
The system SHALL match the look of the reference images the owner approved, kept in `docs/design/guitar-3d-look/`. The look covers the woods, the lighting, the gloss and the parts visible from the six preset views. A difference SHALL be reviewed with the owner before the reference changes.

#### Scenario: Review against the references
- **GIVEN** the Orchestra and Dreadnought defaults of a steel-string design
- **WHEN** the six preset views and the reflection-line check are captured from the designer
- **THEN** each capture shows the same parts, woods and finish as the reference image of that view

### Requirement: Viewing the Model
The system SHALL let the user turn the model by dragging on it (one finger on a touch screen), and zoom with the scroll wheel or a pinch, between limits that keep the whole guitar or a part of about 150 mm in view. "Reset view" returns to the Three-quarter view. The model is shown on a stage that follows the light and dark themes.

#### Scenario: Turning and zooming
- **WHEN** the user drags across the model and then scrolls
- **THEN** the model turns with the drag and the view zooms in

#### Scenario: Reset
- **GIVEN** the user has turned and zoomed the model
- **WHEN** the user presses "Reset view"
- **THEN** the Three-quarter view is shown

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

### Requirement: Reflection Lines Check
The system SHALL offer a "Reflection lines" option that shows the top, back, sides and binding as a mirror reflecting evenly spaced black and white stripes, so that a kink in the outline shows as a break in the stripes. Turning it off restores the finish.

#### Scenario: Turning the check on
- **WHEN** the user turns on "Reflection lines"
- **THEN** the body is shown as a striped mirror, and the neck, fretboard, bridge and hardware keep their finish

#### Scenario: Smooth joints in the outline
- **WHEN** the outline of any built-in shape is computed
- **THEN** at the upper bout, waist and lower bout points the outline's direction is the same on both sides of the point, along the centreline
- **AND** at the neck end and the tail end it is square to the centreline on both sides, so the two halves meet without a corner

### Requirement: 3D View Updates
The system SHALL rebuild the model whenever an input changes to a valid value. While any input is invalid, the 3D view SHALL keep the last valid model and be marked "Fix input errors to update the 3D view". The camera position is kept across updates.

#### Scenario: Valid change
- **GIVEN** the 3D view is shown
- **WHEN** the owner changes the depth at the tail from 105 to 115
- **THEN** the sides at the tail become 115 deep without any further action, and the camera does not move

#### Scenario: Invalid input
- **GIVEN** the 3D view shows a valid design
- **WHEN** the owner clears the body length
- **THEN** the last valid model stays and "Fix input errors to update the 3D view" is shown

### Requirement: 3D View Loading and Unavailability
The system SHALL show "Loading 3D view..." while the 3D view is being prepared. When the browser cannot draw 3D graphics, it SHALL show "Your browser can't show the 3D view." in place of the model, and "Plan" keeps working.

#### Scenario: No 3D graphics
- **GIVEN** a browser without WebGL
- **WHEN** the user chooses "3D"
- **THEN** "Your browser can't show the 3D view." is shown
- **AND** choosing "Plan" shows the plan

### Requirement: 3D View Accessibility
The system SHALL announce the model to assistive technology as "3D view of <design name>", described by the readouts, so that every number shown by the model is also available as text. The view switch, the preset views, "Reset view" and "Reflection lines" SHALL be reachable and operable from the keyboard, and their text SHALL meet WCAG AA contrast in both themes.

#### Scenario: Text alternative
- **WHEN** the 3D view of "OM #1" is read by assistive technology
- **THEN** it is announced as "3D view of OM #1" and described by the readouts list

#### Scenario: Keyboard only
- **WHEN** a keyboard user moves through the 3D view's controls
- **THEN** each control receives focus, shows a visible focus indicator and works with Enter or Space

### Requirement: 3D View Layout
The system SHALL size the 3D view like the plan in the designer's layout. On a viewport narrower than 1024 px it is shown above the input groups, at least 360 px tall, with the preset views and options below it.

#### Scenario: Phone layout
- **GIVEN** a viewport 390 px wide
- **WHEN** the 3D view is shown
- **THEN** the model is above the input groups, at least 360 px tall, and no control is wider than the screen

### Requirement: 3D View Localization
The system SHALL present all text of the 3D view in English and French according to the user's selected language.

#### Scenario: French interface
- **GIVEN** the interface language is French
- **WHEN** the user opens the 3D view
- **THEN** the switch reads "Plan" and "3D", the preset views read "Face", "Trois-quarts", "Profil", "Dos", "Tête" and "Chevalet", and the options read "Réinitialiser la vue" and "Lignes de reflet"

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
