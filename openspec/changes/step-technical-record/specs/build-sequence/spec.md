# Spec Delta

## MODIFIED Requirements

### Requirement: Hidden Step Data
The system SHALL keep the completion, notes, technical record, photos and measurements of steps that are hidden by the build's variant, SHALL leave them out of the diagram, the progress figures and the public story (`build-story-sharing`), and SHALL show them again if the variant changes so that the steps apply.

#### Scenario: Hidden step keeps its notes
- **GIVEN** a build whose "Fabricate CL bridge blank" step has notes, a technical record and photos
- **WHEN** the owner changes the guitar type to steel-string
- **THEN** the step and its data are no longer displayed anywhere, and the stored data is unchanged

### Requirement: Step State Persistence
The system SHALL store a build's step state as a list with one entry per template step. Each entry is identified by the step key and holds:
- completed (boolean);
- notes (text);
- photos (a list of public URL and storage name);
- measurements (a list, see Step Measurement Record);
- the technical record, once something is recorded (`step-technical-record`).

Every change is saved to the server immediately, so it survives reloads and appears on other devices.

#### Scenario: Change visible on another device
- **GIVEN** the user completed "Bend sides" on a laptop
- **WHEN** the user opens the same build's diagram on a phone
- **THEN** "Bend sides" is shown as completed

#### Scenario: Rapid edits are not lost
- **WHEN** the user types notes quickly and then completes the step
- **THEN** after a reload both the full notes and the completion are present

### Requirement: Step Screen
The system SHALL show a step on its own screen at `/builds/<build id>/steps/<step key>`. It shows "Step <n>", the group name, the step label with a check icon when completed, the step's context (Step Context), the sections Notes, Technical record (`step-technical-record`), Photos and Sound Analysis, the completion controls and the step navigation. Requirements that mention a step's dialog refer to this screen.

#### Scenario: Step screen on a phone
- **GIVEN** a viewport narrower than 1024 px
- **WHEN** the owner opens "Inlay rosette"
- **THEN** the step screen fills the screen without the bottom tab bar
- **AND** the step navigation and completion controls stay fixed at the bottom of the screen

#### Scenario: Step screen on a desktop
- **GIVEN** a viewport at least 1024 px wide
- **WHEN** the owner opens "Inlay rosette"
- **THEN** the step is shown in a panel beside the Steps checklist, whose "Inlay rosette" row is highlighted

#### Scenario: Return control
- **GIVEN** the owner opened "Inlay rosette" from the Top panel part flow
- **WHEN** the owner activates the step screen's return control
- **THEN** the Top panel part flow is shown again
- **AND** when the step screen was opened from a link or bookmark, the return control shows the Steps view instead

#### Scenario: Completed step
- **GIVEN** "Inlay rosette" is completed
- **WHEN** the owner opens it
- **THEN** a check icon appears beside the title and "Mark as Incomplete" is offered

#### Scenario: Read-only step
- **WHEN** an administrator opens a step of another user's build
- **THEN** notes, the technical record, photos and measurements are shown read-only and no completion control is offered
