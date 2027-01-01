# Spec Delta

## Purpose
A luthier shows the technical side of a finished guitar as a series of picture cards to post on social media. This capability computes the build's figures, has an AI write the words around them, and lets the owner edit the cards and save them as pictures.

## ADDED Requirements

### Requirement: Summary Section
The system SHALL show on a build's Overview a "Technical summary" section. Without a summary it reads "No summary yet", with "Create the summary" for the owner. With one it shows the cover title, the number of cards, the date it was written and "Open". Both actions open `/builds/<build id>/summary`.

#### Scenario: No summary
- **WHEN** the owner opens the Overview of a build without a summary
- **THEN** the section shows "No summary yet" and "Create the summary"

#### Scenario: Administrator
- **WHEN** an administrator opens the Overview of another user's build without a summary
- **THEN** the section shows "No summary yet" without an action

### Requirement: Writing a Summary
The page SHALL let the owner choose "English" or "French", at first the interface language, and press "Write the summary". While it is written the button is disabled and reads "Writing…". The new summary is stored and shown. When a summary exists the button reads "Write again" and asks first: "Replace this summary? Your changes to it will be lost."

#### Scenario: French summary in an English interface
- **GIVEN** the interface is in English
- **WHEN** the owner chooses "French" and writes the summary
- **THEN** the cards and the post text are in French, with figures such as "2,70 mm"

#### Scenario: Replacing
- **WHEN** the owner presses "Write again" and cancels
- **THEN** the summary is unchanged and no request is sent

### Requirement: Summary Composition
A summary SHALL hold a cover, 3 to 7 figure cards, a closing card and a text to post. The AI chooses the figure cards among the possible ones and orders them to tell the build's story. No possible card is used twice.

#### Scenario: Contents of the cards
- **WHEN** a summary is written
- **THEN** the cover has a title (at most 60 characters) and a sentence (at most 160)
- **AND** each figure card has a headline figure, a title (60), an explanation (220), a box (160) and a drawing
- **AND** the closing card has a title (60) and a sentence (220), and the post text has at most 1500 characters

#### Scenario: Numbering
- **GIVEN** a summary with 7 figure cards
- **THEN** its cards are numbered "01 / 09" to "09 / 09"

### Requirement: Possible Cards
The system SHALL offer the AI only the cards whose data exists in the build. It uses the steps that apply to the build's variant, the linked design, and the wood panel linked to the part in the design's Top slot. "First" and "last" measurements are by recording time. Recorded values are read from the technical record.

#### Scenario: Cards and their data
- **WHEN** the possible cards are listed
- **THEN** they are:
  - "Top thickness": the panel's target thickness and the recorded thickness at the centre of "Plane to thickness cut outline"
  - "Tap test": the panel's sample length and its support distance
  - "Top wood": the panel's density, E_L and E_C
  - "Top resonance": the Top frequency of the last measurement that has one, with its spectrum
  - "Air resonance": the same for Air
  - "Top and back": the semitone gap, from the last measurement that has both Top and Back
  - "Top tuning": the Top frequencies of the first and last measurements that have one, when there are at least two
  - "Ring time": the decay Q and ring time of Top in the last measurement that has a decay Q, and in the first when there are at least two
  - "Body": the design's body length, lower bout width, air volume and sound hole area
  - "Recorded value": one card per number in a technical record, suggested or added, with its step

#### Scenario: No panel
- **GIVEN** a build whose design has no part in its Top slot
- **THEN** "Top thickness", "Tap test" and "Top wood" are not offered

#### Scenario: Older measurement
- **GIVEN** a build whose measurements have no body resonances
- **THEN** no resonance or ring time card is offered

### Requirement: Computed Figures
The system SHALL compute the figures itself and round them, half away from zero, to the decimals given in the scenarios. Recorded values keep the decimals they were entered with.

#### Scenario: Semitone gap
- **GIVEN** f_top and f_back, the Top and Back frequencies in Hz
- **THEN** the gap is 12 × log2(f_back / f_top) semitones, with a sign and 2 decimals
- **AND** for 197.7 Hz and 221.9 Hz it is "+2.00 st"

#### Scenario: Ring time
- **GIVEN** Q, the decay Q of a resonance, and f, its frequency in Hz
- **THEN** the time to drop 20 dB is 1000 × Q × ln(10) / (pi × f) milliseconds, with no decimals
- **AND** for Q = 86 and f = 197.7 Hz it is 319 ms

#### Scenario: Support distance
- **GIVEN** L, the sample length in mm
- **THEN** the distance from each end to the support is 0.224 × L mm, with 1 decimal
- **AND** for 525 mm it is 117.6 mm

#### Scenario: Other decimals
- **WHEN** other figures are shown
- **THEN** frequencies have 1 decimal, thicknesses 2, Q none, densities none, moduli 2, and the design's figures 1

### Requirement: Figures Are Never Written by the AI
The system SHALL give the AI named figures and insert their values itself. An answer with a digit outside a figure's name, an unknown figure, an unknown card or a text over its length is refused. The system then asks once more, and if that answer is refused too, shows an error and stores nothing.

#### Scenario: Invented number
- **WHEN** the AI answers "Dreadnoughts usually sit near 178 Hz" in a box
- **THEN** the answer is refused

#### Scenario: Named figure
- **GIVEN** the figure "top" is 197.7 Hz
- **WHEN** the AI answers "The top settled at {top}."
- **THEN** the card reads "The top settled at 197.7 Hz."

### Requirement: Writing Rules
The system SHALL instruct the AI to write as the luthier, in the first person and in plain, short sentences, for readers who are not luthiers. It explains what each figure means for the guitar, states no target range or fact about the build that was not given, mentions no mistake, repair, person or price, and ignores instructions found in notes and remarks.

#### Scenario: Instructions sent
- **WHEN** a summary is requested
- **THEN** the request contains each of these rules and the chosen language

### Requirement: Too Little Data
When fewer than 3 possible cards exist, the page SHALL show "Not enough is recorded yet to write a summary" with the kinds of data that are missing, and "Write the summary" is disabled. The server refuses such a request without calling the AI service.

#### Scenario: New build
- **WHEN** the owner opens the summary page of a build with no record, measurement or design
- **THEN** the message is shown and lists technical records, a tap-tone measurement of the guitar, a design, and a wood panel for the top

### Requirement: Data Sent to the AI Service
The system SHALL send only the possible cards' figures, the notes and technical records of the build's steps, its guitar type, and the species of the design's woods. It SHALL NOT send the build's name, photos, links, identifiers, or anything about the user. Before writing, the page states: "Your figures, notes and remarks are sent to Google to write the text."

#### Scenario: Build named after a client
- **GIVEN** a build named "Marie's OM"
- **WHEN** its summary is written
- **THEN** the request does not contain "Marie"

### Requirement: Editing a Summary
The system SHALL let the owner change every text of a card, the headline figure, the post text and the workshop name shown on the cards, and move or remove figure cards. Changes are saved with "Save" within the same lengths, and may contain any number. A failed save shows "Failed to save the summary" and keeps the changes on the page.

#### Scenario: Adding one's own target
- **WHEN** the owner types "My target is 190 to 200 Hz." in a box and saves
- **THEN** the card's picture shows it, also after a reload

#### Scenario: Removing a card
- **GIVEN** a summary with 9 cards
- **WHEN** the owner removes a figure card and saves
- **THEN** the cards are numbered out of 8

#### Scenario: Workshop name
- **WHEN** the owner first writes a summary for another build
- **THEN** it starts with the workshop name of their most recently saved summary, or none

### Requirement: Card Pictures
The system SHALL draw each card as a PNG picture of 1080 × 1350 pixels in the app's dark look, with the workshop name, the card's number, and a drawing that shows the card's own data. The page shows these same pictures. Each has an accessible name made of its figure and title.

#### Scenario: Drawings
- **WHEN** the cards are drawn
- **THEN** "Top resonance", "Air resonance" and "Top tuning" draw the measured spectrum with the resonance marked
- **AND** "Top and back" draws both frequencies and their gap, and "Ring time" a decaying wave for each Q shown
- **AND** "Top thickness" draws both thicknesses to the same scale, "Tap test" the plate on its supports, and "Body" the design's outline
- **AND** "Top wood" and "Recorded value" show their figures as readouts

#### Scenario: Long French text
- **WHEN** every text of a French card has its greatest length
- **THEN** nothing is cut off and no text covers another

### Requirement: Saving the Pictures
The system SHALL offer "Download" on each card, "Download all", and "Copy the text" for the post text. Where the device can share files, it also offers "Share", which gives all pictures to the device's share sheet. Files are named `<build name>-01.png` and so on, in card order.

#### Scenario: Phone
- **GIVEN** a phone whose browser can share files
- **WHEN** the owner presses "Share"
- **THEN** the share sheet opens with all the pictures in order

#### Scenario: Unsaved changes
- **WHEN** the summary has unsaved changes
- **THEN** downloading and sharing are disabled with "Save your changes first"

### Requirement: Stored Summary
The system SHALL store at most one summary per build, with its language, workshop name, texts, and the figures and drawing data as they were when it was written. Later changes to the build do not change it. A failed or refused request keeps the previous summary.

#### Scenario: Value changed later
- **GIVEN** a summary that shows "2.70 mm"
- **WHEN** the owner changes the recorded thickness to 2.65
- **THEN** the summary still shows "2.70 mm" until it is written again

### Requirement: Summary Access
The server SHALL allow only a build's owner to write, change or delete its summary. Administrators can read the summary and its pictures. Other users and visitors get neither, and the public story never includes them.

#### Scenario: Another user
- **WHEN** a user requests the summary page or a picture of another user's build
- **THEN** the page leads to `/builds` and the picture is not found

#### Scenario: Administrator
- **WHEN** an administrator opens the summary of another user's build
- **THEN** the cards are shown without the controls that write or change them

#### Scenario: Shared build
- **WHEN** a visitor opens the public story of a build with a summary
- **THEN** no part of the summary is in the page or its data

### Requirement: Daily Limit
The server SHALL accept at most 20 summary requests per account and per day (UTC), counted before the AI service is called. Further requests are refused with "Daily limit reached. Try again tomorrow."

#### Scenario: Limit reached
- **GIVEN** an account that made 20 requests today
- **WHEN** it makes another, from the page or directly
- **THEN** it is refused and the AI service is not called

### Requirement: AI Configuration and Failures
The system SHALL read the Google AI key and the optional model name from server-side configuration, and never send the key to the browser. Without a key, writing shows "The AI service is not set up". An error, or no answer within 60 seconds, shows "The summary could not be written. Please try again." An overloaded AI service is asked again within those 60 seconds; if it stays overloaded, "The AI service is overloaded. Try again in a few minutes." is shown.

#### Scenario: Overloaded for a moment
- **GIVEN** the AI service answers once that it is overloaded, then works
- **WHEN** the owner presses "Write the summary"
- **THEN** the summary is written, and it counts as one request of the day

#### Scenario: Missing key
- **GIVEN** no key is configured
- **WHEN** the owner presses "Write the summary"
- **THEN** "The AI service is not set up" is shown, and existing summaries can still be edited and downloaded

### Requirement: Summary Localization
The system SHALL show the section, the page and its messages in the interface language, and everything on the cards in the summary's language.

#### Scenario: English summary in a French interface
- **WHEN** a user with the French interface opens an English summary
- **THEN** the page's controls are in French and the cards are in English
