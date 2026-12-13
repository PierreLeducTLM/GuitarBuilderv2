## MODIFIED Requirements

### Requirement: Part Photo Privacy on the Model
The system SHALL give the 3D view the photos of the owner's own parts only, through signed links that expire, as for every part photo (`parts-inventory`: Private Photo Storage). An administrator viewing another user's design sees the default finish and receives no photo link. A visitor of a story that shows its guitar (`build-story-sharing`: Anonymous Guitar Access) receives links to the photos that guitar's model uses, and no others.

#### Scenario: Administrator
- **WHEN** an administrator opens another user's design whose Top holds a part with a photo
- **THEN** the page holds no link to that photo and the model shows the default top

#### Scenario: Story visitor
- **GIVEN** a shared build showing its design, whose Top part has two photos
- **WHEN** a visitor opens the story
- **THEN** the page holds a link to the Top part's first photo and none to its second
