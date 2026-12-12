# design-outputs Specification

## Purpose
A design becomes useful in the workshop on paper. This capability prints a design (`guitar-design`) as a fret table and as full-size (1:1) templates of the body and of the neck and headstock, tiled over A4 or Letter pages with overlaps and registration crosses so that an ordinary printer can make them, and saves each template as a full-size SVG file.

## Requirements

### Requirement: Print Page
The system SHALL show, at `/designs/<design id>/print`, a page titled "Print and templates" for a design the user may read (its owner, or an administrator). The page bar returns to the designer. It prints the stored design: its options, the fret table and a preview of each template with its page count. A design that does not exist or that the user may not read sends the user to `/designs`.

#### Scenario: Opening the page
- **GIVEN** a stored steel-string design "OM #1" with the Orchestra shape
- **WHEN** its owner opens `/designs/<its id>/print`
- **THEN** "Print and templates" and "OM #1" are shown with the options, the fret table and the two template previews

#### Scenario: Another user's design
- **WHEN** a user who is neither the owner nor an administrator opens the print page of a design
- **THEN** `/designs` is shown

#### Scenario: Administrator
- **WHEN** an administrator opens the print page of another user's design
- **THEN** the page is shown with the same outputs

### Requirement: Leaving the Designer to Print
Choosing "Print and templates" in the designer SHALL open the print page. With unsaved changes, the "Discard changes?" dialog (`guitar-design`: Unsaved Changes) is shown first, and the page opens only if the user discards them.

#### Scenario: Unsaved changes
- **GIVEN** the owner changed the scale length without saving
- **WHEN** they choose "Print and templates"
- **THEN** "Discard changes?" is shown
- **AND** "Keep editing" keeps the designer with the change, and "Discard" opens the print page with the stored values

### Requirement: Print Options
The page SHALL offer:
- "Paper": "A4" or "Letter". The default is Letter when the browser's language region is US, CA, MX, CL, CO, PH, VE or PR, else A4. The choice is remembered on the device.
- "Print": the checkboxes "Fret table", "Body template" and "Neck and headstock template", all checked at first.
- "Body template": "Whole" (the default) or "Half".
- A "Print" button that opens the browser's print dialog, disabled while nothing is checked.

#### Scenario: Default paper
- **WHEN** the browser's language is "en-US" or "fr-CA" and no paper was chosen before
- **THEN** "Letter" is selected
- **AND** with "fr-FR", "A4" is selected

#### Scenario: Nothing to print
- **WHEN** the user unchecks the three outputs
- **THEN** "Print" is disabled

#### Scenario: Remembered paper
- **WHEN** the user chooses "A4" and opens the page again
- **THEN** "A4" is selected

### Requirement: Printing Instructions
The page SHALL state: "Print at 100 % (Actual size), not Fit to page. Check the 100 mm bar with a ruler before cutting."

#### Scenario: Instructions shown
- **WHEN** the print page is shown
- **THEN** the instruction is shown above the previews

### Requirement: Printable Fret Table
The fret table sheet SHALL show the design name and guitar type, then the scale length, fret count, body join fret, nut width, fretboard width at the 12th fret, and the saddle compensations, then every fret from 1 to the fret count with its distance from the nut and from the previous fret. Distances are in mm with 2 decimals, the values of `guitar-design`: Fret Positions.

#### Scenario: 650 mm scale
- **GIVEN** a classical design with scale length 650 and 19 frets
- **WHEN** the fret table is shown
- **THEN** it has 19 rows, and fret 12 is at 325.00 mm from the nut
- **AND** fret 2 is 34.43 mm from the previous fret

### Requirement: Body Template
The body template SHALL draw at 1:1: the outline, the centreline, the soundhole, the bridge with its shape's corners and ridges, the saddle line, the part of the fretboard over the body, and dashed lines across the upper bout, waist and lower bout labelled with their widths. A half template keeps the treble side only (x ≥ 0) and labels its centreline edge "Centreline: flip here".

#### Scenario: Widths
- **GIVEN** a design with lower bout width 381 at position 352
- **WHEN** the body template is drawn
- **THEN** a dashed line 381 mm long crosses the body 352 mm from the neck end, labelled "Lower bout 381.0 mm"

#### Scenario: Half template
- **WHEN** "Half" is chosen
- **THEN** only the treble half of every line is drawn, with "Centreline: flip here"

### Requirement: Neck Template
The neck template SHALL draw at 1:1: the fretboard, the nut, every fret numbered on the bass side, the headstock in its shape, the centreline, and a dashed line labelled "Body" where the body's neck end crosses the fretboard.

#### Scenario: Frets
- **GIVEN** a design with 20 frets
- **WHEN** the neck template is drawn
- **THEN** 20 fret lines numbered 1 to 20 are drawn, each as wide as the fretboard at that fret

### Requirement: Page Tiling
A template's box SHALL be its drawing with 10 mm all round. The box is covered by pages whose printable area is the paper less 10 mm per side. Neighbours overlap 10 mm, and the pages are centred on the box. The orientation needing fewer pages is used, portrait on a tie. Pages are labelled by column letter and row number ("A1", "B1", …) and numbered row by row.

#### Scenario: Orchestra body on A4
- **GIVEN** a steel-string design with the Orchestra defaults, whose body template box is 401 × 512 mm
- **WHEN** the whole body template is tiled on A4
- **THEN** it takes 6 portrait pages, 3 columns by 2 rows, labelled A1, B1, C1, A2, B2, C2

#### Scenario: Half dreadnought body on Letter
- **GIVEN** a steel-string design with the Dreadnought defaults
- **WHEN** the half body template is tiled on Letter
- **THEN** it takes 3 landscape pages, 1 column by 3 rows

#### Scenario: Small drawing
- **WHEN** a box fits the printable area
- **THEN** it takes one page and has no registration crosses

### Requirement: Template Sheets
Each template SHALL print a first sheet with its title, the design name, the paper, the page count with columns and rows, a map of the pages over the drawing, a 100 mm calibration bar and the printing instructions. Each page then shows its label, "Page n of N" and the template title. A registration cross sits in the middle of each overlap, on each page row's or column's centre and where overlaps cross, printed on every page it falls on.

#### Scenario: Page labels
- **GIVEN** a body template tiled on 6 pages
- **WHEN** it is printed
- **THEN** the first sheet shows "6 pages (3 × 2)" and the calibration bar
- **AND** the second page shows "B1" and "Page 2 of 6"

#### Scenario: Registration crosses
- **WHEN** a template is tiled on more than one page
- **THEN** every registration cross prints on at least two pages

### Requirement: Printed Output
Printing SHALL produce only the checked outputs, in order: the fret table sheet, then each template's first sheet and pages. Each page is the paper's size in the template's orientation. The navigation, the page bar and the options are not printed. Every sheet prints dark lines and text on white, in either theme.

#### Scenario: Page count
- **GIVEN** an Orchestra-defaults steel-string design, A4, all outputs, whole body
- **WHEN** the page is printed to PDF
- **THEN** the PDF has 12 pages: 1 fret table, 1 + 6 for the body, 1 + 3 for the neck

#### Scenario: Dark theme
- **GIVEN** the dark theme
- **WHEN** the page is printed
- **THEN** the sheets use the light theme's colours

### Requirement: SVG Download
Each template preview SHALL offer "Download SVG": one SVG file of the whole template at 1:1, its width and height in mm, black lines, without pages. The file is named "<design name> - body.svg" or "<design name> - neck.svg", with any of `\ / : * ? " < > |` in the name replaced by "-".

#### Scenario: Body SVG
- **GIVEN** an Orchestra-defaults steel-string design "OM #1"
- **WHEN** the user chooses "Download SVG" under the body template
- **THEN** a file "OM #1 - body.svg" is saved whose root has width "401mm" and height "512mm"

### Requirement: Outputs Localization
Every label, instruction, page label and template text of the print page and the sheets SHALL exist in English and French, and numbers SHALL be formatted for the language.

#### Scenario: French
- **WHEN** the language is French
- **THEN** the page is titled "Impression et gabarits" and pages read "Page 2 sur 6"
