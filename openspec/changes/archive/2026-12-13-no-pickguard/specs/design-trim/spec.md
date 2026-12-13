## ADDED Requirements

### Requirement: No Pickguard
The system SHALL offer "None" in the Pickguard choice, after "Default", even when the owner has no Pickguard parts. With "None" the 3D model shows no pickguard, and the pickguard position and pickguard warnings do not apply. "None" is saved with the design, copied by "Duplicate" and shown on read-only views. The server refuses a design with both "None" and a pickguard part.

#### Scenario: Removing the pickguard
- **GIVEN** a design showing the default pickguard
- **WHEN** the owner chooses "None" for the pickguard and selects "Save"
- **THEN** the 3D model shows no pickguard, and after a reload the Pickguard choice still reads "None"

#### Scenario: No pickguard parts
- **GIVEN** an owner with no Pickguard parts
- **WHEN** the "Rosette and pickguard" group is shown
- **THEN** the Pickguard choice offers "Default" and "None", with a link to Parts

#### Scenario: Both at once
- **WHEN** a request saves a design with "None" and a pickguard part
- **THEN** the server refuses it

#### Scenario: Read-only view
- **GIVEN** a design saved with "None"
- **WHEN** an administrator opens it
- **THEN** the 3D model shows no pickguard
