## ADDED Requirements

### Requirement: Finished Look of Part Photos
The system SHALL show the photos of the Top, Back and Sides on the 3D model as under a blonde shellac finish, the owner's photos being of bare wood. Per channel, in linear light, with R the bare value and Y the pixel's luminance: f = 1 + 2.9·(1 − Y)^1.4, k = f·(1 − R)²/(2R), and the finished value is (1 + k − √(k² + 2k)) × (1, 0.965, 0.86). Dark woods change much more than light ones. The stored photo is unchanged.

#### Scenario: Rosewood deepens
- **WHEN** a bare rosewood pixel (140, 95, 75) is shown on the model
- **THEN** it is drawn as (95, 55, 39)

#### Scenario: Spruce barely changes
- **WHEN** a bare spruce pixel (222, 206, 170) is shown on the model
- **THEN** it is drawn as (213, 190, 141)

#### Scenario: The photo in the inventory
- **WHEN** the owner opens the part's photos in the parts inventory
- **THEN** they are shown as taken
