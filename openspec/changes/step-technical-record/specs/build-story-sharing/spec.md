# Spec Delta

## MODIFIED Requirements

### Requirement: Story Hidden Information
The system SHALL show nothing on the story beyond the header, the progress, the guitar when the owner shows it (Story Guitar Photos) and the timeline. The story SHALL NOT show any of the following:
- editing controls;
- steps that are incomplete or undocumented;
- the owner's identity;
- steps hidden by the build's construction variant;
- the build's saved acoustic results;
- wood data;
- the technical records of the steps (`step-technical-record`);
- the design's numbers, plan or name.

#### Scenario: No owner information
- **WHEN** a visitor views a story
- **THEN** no owner name, email or account information appears
- **AND** no control to change the build is offered

### Requirement: Anonymous Story Access
The system SHALL let anyone who presents the exact share token of a build with sharing on read that build's story data without signing in. The story data is the build name, guitar type, BOBO neck choice, creation date and the state of the steps that apply to the build's variant. The notes, photos and measurements of a step are part of it only when the step is completed. The same token-based access governs live updates. Step photos remain readable by anyone who has their URLs.

#### Scenario: Valid token
- **WHEN** an anonymous visitor requests the story data with a valid token
- **THEN** the build name, guitar type, BOBO neck choice, creation date and applicable step state are returned and nothing else

#### Scenario: Incomplete step content withheld
- **GIVEN** a shared build whose step "Carve neck" has notes and photos but is not completed
- **WHEN** an anonymous visitor requests the story data with its token
- **THEN** "Carve neck" is returned as not completed, without its notes, photos or measurements

#### Scenario: Hidden step withheld
- **GIVEN** a shared classical build with a completed steel-string-only step left over from before a variant change
- **WHEN** an anonymous visitor requests the story data with its token
- **THEN** that step is not returned

#### Scenario: Sharing turned off
- **WHEN** an anonymous visitor requests the story data of a build whose sharing is off
- **THEN** nothing is returned

#### Scenario: Live updates need a valid token
- **WHEN** a client asks to receive the live updates of a token that matches no build with sharing on
- **THEN** the request is refused

#### Scenario: Technical record withheld
- **GIVEN** a shared build whose completed step "Carve neck" has notes and a technical record
- **WHEN** an anonymous visitor requests the story data with its token
- **THEN** "Carve neck" is returned with its notes and without any part of its technical record
