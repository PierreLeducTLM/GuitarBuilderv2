## ADDED Requirements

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
