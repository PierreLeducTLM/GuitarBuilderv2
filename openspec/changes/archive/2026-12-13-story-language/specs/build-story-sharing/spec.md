## MODIFIED Requirements

### Requirement: Sharing Localization
The system SHALL present the share dialog and the public story, including prompts, notifications and dates, in English and French. The share dialog follows the user's selected language. The story's labels follow the visitor's choice on a story in this browser (Story Language Switch), otherwise the build's story language (Story Language). The owner's notes, measurements and the build name are shown as written, never translated.

#### Scenario: French owner shares
- **GIVEN** the owner selected French
- **WHEN** the owner opens the share dialog
- **THEN** all of its labels and messages are in French

#### Scenario: Visitor without a preference
- **GIVEN** a build whose story language is French
- **WHEN** a visitor who never chose a language on a story opens it, whatever the app language stored in their browser
- **THEN** the story's labels are in French and the owner's notes are shown as written

## ADDED Requirements

### Requirement: Story Language
The system SHALL keep for each build a story language, English or French, French by default, including for builds shared before it existed. The share dialog offers "Story language" with English and Français whether sharing is on or off. Only the owner can change it. If saving fails, "Failed to update the story language" is shown and the choice keeps its value. Anyone with the token of a shared build may read its story language and nothing more.

#### Scenario: Default French
- **GIVEN** a build shared before the story language existed
- **WHEN** a visitor without a choice opens its story
- **THEN** the story's labels are in French

#### Scenario: Owner chooses English
- **WHEN** the owner chooses English under "Story language"
- **THEN** a visitor without a choice sees the story and its 3D viewer in English

#### Scenario: Only the owner
- **WHEN** another user or an administrator tries to change a build's story language
- **THEN** it is not changed

### Requirement: Story Language Switch
The system SHALL show an EN/FR switch in the story's header. Choosing a language shows the story's labels in it at once, is remembered in this browser for every story and its 3D viewer, and wins over the story language. It does not change the app's language.

#### Scenario: Visitor switches
- **GIVEN** a story shown in French
- **WHEN** the visitor chooses EN
- **THEN** the labels are in English, and stay in English when the visitor opens another story
- **AND** the app's language in this browser is unchanged
