## MODIFIED Requirements

### Requirement: Story Notification Switch
The system SHALL show a header switch reading "Get Updates" when updates are off and "Updates On" when they are on. Turning updates on requests browser permission. If the browser does not support notifications, the visitor is told so, or on an iPhone or iPad how to get them (Story on the Home Screen). Turning updates off is remembered for this link in this browser. A remembered "on" is restored on later visits if permission is still granted.

#### Scenario: Turn updates off
- **GIVEN** updates are on
- **WHEN** the visitor presses "Updates On"
- **THEN** the switch reads "Get Updates" and stays off on the next visit
- **AND** no further notification of this story reaches this browser

#### Scenario: Unsupported browser
- **WHEN** the visitor presses "Get Updates" in a browser without notification support, other than on an iPhone or iPad
- **THEN** the message "This browser does not support notifications." is shown

### Requirement: Live Story Updates
The system SHALL refresh the story in place from the server whenever the build changes, while updates are on and the story page is open. It also refreshes when the visitor comes back to the page or clicks a notification, since a phone suspends pages in the background. No reload is needed.

#### Scenario: Owner documents a step
- **GIVEN** a visitor has the story open with updates on
- **WHEN** the owner completes a step and adds a photo to it
- **THEN** the visitor's story shows the new step and the updated progress without reloading

#### Scenario: Coming back to the page
- **GIVEN** updates are on and the story page was in the background while the owner documented a step
- **WHEN** the visitor returns to the page
- **THEN** the story shows the new step without a further notification

### Requirement: Story Update Notifications
The system SHALL notify visitors with updates on, whether or not the story page is open, when the number of documented, completed steps grows. The notification is titled "Update: <build name>" with the body "New progress has been posted! Click to see.", in the language the visitor reads the story in. A newer notification for the same build replaces an older one. Clicking it opens or focuses the story; an open story scrolls to the last step card.

#### Scenario: New documented step
- **GIVEN** updates are on and the timeline has 4 steps
- **WHEN** the owner's change brings the timeline to 5 steps
- **THEN** one notification "Update: <build name>" is shown

#### Scenario: Edit without new step
- **GIVEN** updates are on and the timeline has 5 steps
- **WHEN** the owner edits the notes of an existing timeline step or adds a photo to it
- **THEN** the story refreshes but no notification is shown

#### Scenario: Page closed
- **GIVEN** the visitor turned updates on and closed the story page
- **WHEN** the owner documents a new step
- **THEN** the notification is delivered, and clicking it opens the story

#### Scenario: Push not available
- **WHEN** the visitor turns updates on but the site has no push keys or the browser refuses the subscription
- **THEN** the visitor is told that notifications arrive only while the page is open
- **AND** the open page shows the notifications itself

## ADDED Requirements

### Requirement: Story Update Subscriptions
The system SHALL keep a visitor's push subscription for a story only with a valid share token, and only for the push service of a known browser over HTTPS. No visitor, owner or administrator can read subscriptions; only the server uses them. A build holds at most 200. Only the build's owner can cause a notification to be sent, by documenting a step.

#### Scenario: Invalid token or address
- **WHEN** a subscription is sent with an unknown or revoked token, or with an address outside the browsers' push services
- **THEN** nothing is stored

#### Scenario: Sharing turned off
- **WHEN** the owner turns sharing off, or deletes the build
- **THEN** the build's subscriptions are deleted, and turning sharing on again does not bring them back

#### Scenario: Subscription expired
- **WHEN** the push service answers that a subscription no longer exists
- **THEN** the subscription is deleted

#### Scenario: Another user asks for an announcement
- **WHEN** a user who does not own the build asks the server to announce it
- **THEN** nothing is sent

### Requirement: Story on the Home Screen
On an iPhone or iPad where the browser offers no notifications, pressing "Get Updates" SHALL explain that the story must first be added to the Home Screen, with the steps to do so. A story added to the Home Screen opens on that story, without the browser's controls, and offers updates there.

#### Scenario: Story in a Safari tab
- **WHEN** a visitor presses "Get Updates" on an iPhone in a Safari tab
- **THEN** the steps are shown: tap Share, choose "Add to Home Screen", open the story from there and turn on "Get Updates"

#### Scenario: Opened from the Home Screen
- **WHEN** the visitor opens the story from the Home Screen
- **THEN** the same story opens, and "Get Updates" asks for the notification permission
