# Spec Delta

## MODIFIED Requirements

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
