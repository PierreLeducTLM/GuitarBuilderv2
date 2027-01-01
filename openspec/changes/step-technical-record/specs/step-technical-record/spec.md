# Spec Delta

## Purpose

Each step of a build carries a private technical record of what was measured, used and decided at the bench. It keeps those facts apart from the notes that clients read, in a form from which a technical summary of the guitar can later be written.

## ADDED Requirements

### Requirement: Technical Record Section
The system SHALL show on each step screen, after Notes, a section "Technical record" with the text "Private: not shown in the build story." It holds the step's suggested values, then the other values with "Add a value", then "Remarks" with the placeholder "What did you do differently, what went wrong, and why?". Everything in it is optional and never prevents completing the step.

#### Scenario: Step with suggested values
- **WHEN** the owner opens "Plane to thickness cut outline"
- **THEN** "Technical record" offers "Thickness at the centre" in mm, "Thickness at the edges" in mm and "Weight" in g, then "Add a value" and "Remarks"

#### Scenario: Step without suggested values
- **WHEN** the owner opens "Bind rod with tape"
- **THEN** "Technical record" offers only "Add a value" and "Remarks"

#### Scenario: Completing with an empty record
- **WHEN** the owner presses "Done, next step" on a step whose record is empty
- **THEN** the step is completed without any message about the record

### Requirement: Suggested Value Fields
The system SHALL define the suggested values from a fixed set of fields. Each field has a stable key, an English and a French label, a type (number or text) and, for a number, at most one unit. A field's meaning, type and unit never change once released. The scenario lists them as key "English" / "French".

#### Scenario: Fields by type and unit
- **WHEN** the fields are listed
- **THEN** these are text: rodType "Rod type" / "Type de tige"; material "Material" / "Matériau"; woodOrigin "Wood origin or batch" / "Origine ou lot du bois"; glue "Glue" / "Colle"; threadSize "Thread size" / "Filetage"; fretWire "Fret wire" / "Fil de frette"; bracePattern "Brace pattern" / "Type de barrage"; bendMethod "Bending method" / "Méthode de cintrage"; liningType "Lining type" / "Type de contre-éclisses"; compensation "Compensation per string" / "Compensation par corde"; nutMaterial "Nut material" / "Matériau du sillet de tête"; saddleMaterial "Saddle material" / "Matériau du sillet de chevalet"; grainFiller "Grain filler" / "Bouche-pores"; finishProduct "Finish product" / "Produit de finition"; buffingCompound "Buffing compound" / "Pâte à lustrer"; tunerModel "Tuner model" / "Modèle de mécaniques"; jointMethod "Joint method" / "Méthode d'assemblage"; stringSet "String set" / "Jeu de cordes"; tuning "Tuning" / "Accordage"
- **AND** these are numbers in mm: rodLength "Rod length" / "Longueur de la tige"; rodDiameter "Rod diameter" / "Diamètre de la tige"; threadLength "Thread length" / "Longueur filetée"; length "Length" / "Longueur"; width "Width" / "Largeur"; height "Height" / "Hauteur"; depth "Depth" / "Profondeur"; thickness "Thickness" / "Épaisseur"; thicknessCentre "Thickness at the centre" / "Épaisseur au centre"; thicknessEdge "Thickness at the edges" / "Épaisseur aux bords"; slotWidth "Slot width" / "Largeur de la fente"; slotDepth "Slot depth" / "Profondeur de la fente"; radius "Radius" / "Rayon"; widthNut "Width at the nut" / "Largeur au sillet"; widthEnd "Width at the body end" / "Largeur côté caisse"; fretHeight "Fret crown height" / "Hauteur de couronne des frettes"; headThickness "Head thickness" / "Épaisseur de la tête"; soundHoleDiameter "Sound hole diameter" / "Diamètre de la bouche"; reinforcementThickness "Reinforcement thickness" / "Épaisseur du renfort"; domeRadius "Dome radius" / "Rayon du bombé"; topRadius "Top dome radius" / "Rayon du bombé de la table"; backRadius "Back dome radius" / "Rayon du bombé du fond"; depthNeck "Side depth at the neck" / "Hauteur d'éclisse au manche"; depthTail "Side depth at the tail" / "Hauteur d'éclisse au culot"; holeDiameter "Hole diameter" / "Diamètre des trous"; stringSpacing "String spacing, first to last" / "Écartement des cordes extrêmes"; wingThickness "Wing thickness" / "Épaisseur des ailes"; neckDepth1 "Neck thickness at fret 1" / "Épaisseur du manche à la frette 1"; neckDepth9 "Neck thickness at fret 9" / "Épaisseur du manche à la frette 9"; planeAtBridge "Fret plane height at the bridge" / "Hauteur du plan des frettes au chevalet"; saddleHeight "Saddle height above the bridge" / "Hauteur du sillet au-dessus du chevalet"; relief "Relief" / "Courbure du manche"; actionBass "Action at fret 12, bass" / "Hauteur à la frette 12, graves"; actionTreble "Action at fret 12, treble" / "Hauteur à la frette 12, aigus"; nutAction "Action at fret 1" / "Hauteur à la frette 1"; compensationBass "Saddle compensation, bass" / "Compensation au chevalet, graves"; compensationTreble "Saddle compensation, treble" / "Compensation au chevalet, aigus"
- **AND** these are numbers in g: weight "Weight" / "Poids"; bracedWeight "Weight with braces" / "Poids avec barrage"; finishedWeight "Finished guitar weight" / "Poids de la guitare finie"; massAdded "Mass added" / "Masse ajoutée"
- **AND** these are numbers in h: clampTime "Clamping time" / "Temps de serrage"
- **AND** these are numbers in %: humidity "Relative humidity" / "Humidité relative"
- **AND** these are numbers in °C: bendTemperature "Bending temperature" / "Température de cintrage"
- **AND** these are numbers in °: headAngle "Head angle" / "Angle de tête"; neckAngle "Neck angle" / "Angle du manche"
- **AND** these are numbers in "days" / "jours": curingTime "Curing time" / "Temps de séchage"
- **AND** these are numbers in "per cm" / "par cm": grainCount "Grain lines" / "Cernes"
- **AND** these are numbers without a unit: laminationCount "Number of laminations" / "Nombre de lamelles"; coatCount "Number of coats" / "Nombre de couches"; finalGrit "Final grit" / "Grain final"

### Requirement: Suggested Values per Step
The system SHALL offer on each step the suggested values listed for its key in the scenarios, in that order: 220 values on 108 of the 132 template steps. The other 24 steps have none and offer only other values and remarks.

#### Scenario: Truss rod values
- **WHEN** the steps of group 1 are opened
- **THEN** they suggest: TrussRod: rodType; MakeTrussNut: material; MakeTrussBlock: material; CutBendRod: rodLength, rodDiameter; ThreadRod: threadSize, threadLength; AssembleParts: weight

#### Scenario: Fretboard values
- **WHEN** the steps of group 2 are opened
- **THEN** they suggest: Fretboard: woodOrigin; ThicknessBlank: thickness; CutFrets: slotWidth, slotDepth; RoutNut: width; CLGlueBOBO1: glue, clampTime; Crown: radius; TaperFret: widthNut, widthEnd; PressFrets: fretWire, fretHeight, glue

#### Scenario: Neck values
- **WHEN** the steps of group 3 are opened
- **THEN** they suggest: Neck: woodOrigin; SquareShaft: width, thickness; CLCutBOBO: thickness; CutGlueHead: headAngle, glue, clampTime; GlueHeel: glue, clampTime; CutTrussRod: slotWidth, slotDepth; CutNeckTenon: length, width; FitLevelEars: glue; TaperThinHead: headThickness

#### Scenario: Top panel values
- **WHEN** the steps of group 4 are opened
- **THEN** they suggest: TopPanel: woodOrigin, grainCount; ReduceThickness: thickness, weight; TapTest: glue, clampTime, humidity; InlayRosette: material, slotDepth, glue; PlaneThickness: thicknessCentre, thicknessEdge, weight; ReinforceSound: soundHoleDiameter, reinforcementThickness; FitGlueBraces: bracePattern, domeRadius, glue, clampTime, humidity, bracedWeight

#### Scenario: Braces and bridge plate values
- **WHEN** the steps of group 5 are opened
- **THEN** they suggest: BraceBridgePlate: woodOrigin; SSCutBridge: material, thickness; CutBraceBlank: width, height; BendFalcate: bendMethod, bendTemperature; LaminateFalcate: laminationCount, material, glue, clampTime; GableBack: width, height; ShapeBase: domeRadius; ShapeFitFan: width, height; SSShapeBridge: length, width, thickness

#### Scenario: Back panel values
- **WHEN** the steps of group 6 are opened
- **THEN** they suggest: BackPanel: woodOrigin, grainCount; PlaneThickness2: thickness, weight; JoinPanels: glue, clampTime, humidity; PlaneTargetThickness: thicknessCentre, thicknessEdge, weight; GlueShapeBackStrip: material, width, glue; FitGlueBracesBack: domeRadius, glue, clampTime, humidity, bracedWeight

#### Scenario: Sides and bindings values
- **WHEN** the steps of group 7 are opened
- **THEN** they suggest: SidesBindings: woodOrigin; PlaneThickness3: thickness; TrimBindings: width, thickness; CutSideProfile: depthNeck, depthTail; ThinCutaway: thickness; BendSides: bendMethod, bendTemperature; ApplyPurfling: material, glue; BendBindings: bendMethod, bendTemperature

#### Scenario: End blocks and linings values
- **WHEN** the steps of group 8 are opened
- **THEN** they suggest: EndBlockLinings: material; CutLiningBlanks: width, height; FabricateHeadBlock: material, glue, weight; ShapeTailBlock: material, weight; KerfBendLinings: liningType

#### Scenario: Bridge values
- **WHEN** the steps of group 9 are opened
- **THEN** they suggest: Bridge: woodOrigin; FabricateBridge: length, width, thickness; DrillBridgePin: holeDiameter, stringSpacing; ShapeBridgeWings: wingThickness; PolishBridge: weight; RadiusBottom: domeRadius; FabricateCLBridge: length, width, thickness; DrillStringHoles: holeDiameter, stringSpacing; RoutChannels: slotWidth, slotDepth; GlueTieBlock: material, glue; ShapeBridgeWings2: wingThickness; ProfilePolish: weight; MachineCompensated: compensation; ShapeMarkString: stringSpacing

#### Scenario: Nut and saddle values
- **WHEN** the steps of group 10 are opened
- **THEN** they suggest: NutSaddle: nutMaterial, saddleMaterial; ShapeSaddleBlank: thickness, radius

#### Scenario: Neck assembly values
- **WHEN** the steps of group 11 are opened
- **THEN** they suggest: AssembleNeckRod: glue, clampTime, humidity; CLFitHeadLaminate: material, thickness, glue; CLDrillTuners: holeDiameter, slotWidth; CarveNeck: neckDepth1, neckDepth9; FitGlueHeadCap: material, thickness, glue; FitGlueFretsMarkers: material, glue; SandGrainFinish: finalGrit, grainFiller, finishProduct, coatCount; BuffNeckFitTuners: buffingCompound, tunerModel, weight

#### Scenario: Body finish setup values
- **WHEN** the steps of group 12 are opened
- **THEN** they suggest: BOBOFitLoose: width, thickness; BOBOGlueLosen: glue, clampTime; MakeHeelCap: material, thickness; SandGrainBody: finalGrit, grainFiller, finishProduct, coatCount, curingTime; BuffBody: finalGrit, buffingCompound; FixNeckBody: jointMethod, neckAngle, glue

#### Scenario: Heel assembly values
- **WHEN** the steps of group 13 are opened
- **THEN** they suggest: SSFitHeel: material, thickness, glue; SSCutHeelTuners: holeDiameter; PreFitNeck: neckAngle, planeAtBridge; MakeBoltBar: material, threadSize; RoutHeelMortise: depth

#### Scenario: Body assembly values
- **WHEN** the steps of group 14 are opened
- **THEN** they suggest: GlueTopBack: glue, clampTime; MakeMassBlocks: material, weight; GlueMassBlocks: glue, clampTime; DomeSides: topRadius, backRadius; FitGlueHeadTail: glue, clampTime; GlueBackPanel: glue, clampTime, humidity; GlueTopPanel: glue, clampTime, humidity; BindBody: material, glue, weight

#### Scenario: Final assembly values
- **WHEN** the steps of group 15 are opened
- **THEN** they suggest: FitNutSaddle: stringSpacing, saddleHeight; StringGuitar: stringSet, tuning; SetRelief: relief; SetAction: actionBass, actionTreble, nutAction; SetIntonation: compensationBass, compensationTreble; TunePlay: finishedWeight; OptimiseAcoustic: massAdded

#### Scenario: Steps without suggested values
- **WHEN** any of these steps is opened
- **THEN** no suggested value is offered: BindRod, SquareUp, SquareHeel, BandHeelProfile, CutRectangle, TrimBackStrip, CutRectOutline, TapTestPanels, CutPanelOutline, FitSideMould, CutHeadBlockParts, CutTailBlock, CutSideProfile2, ShapeTopBridge, CounterBore, CutBlanks, PolishSaddleBlank, DressEnds, BOBONeckGroove, PreCarveHeel, MortiseHeelBolt, FitTopBack, CheckFitTopPanel, AssessAcoustic

### Requirement: Suggested Value Entry
The system SHALL let the owner type a suggested value beside its label and unit. A number accepts a decimal comma or point and is shown with the language's decimal separator; it must lie between -100000 and 100000. Other input shows "Enter a number" under the field and is not saved, and the value saved before is kept. A text value is trimmed and holds at most 200 characters. Clearing a field removes its value.

#### Scenario: Decimal comma
- **GIVEN** the interface language is French
- **WHEN** the owner types "2,75" in "Épaisseur au centre"
- **THEN** the value 2.75 is saved and the field shows "2,75" after a reload
- **AND** in English it shows "2.75"

#### Scenario: Not a number
- **GIVEN** "Weight" holds 182
- **WHEN** the owner replaces it with "about 180"
- **THEN** "Enter a number" is shown under the field
- **AND** after a reload the field shows 182

#### Scenario: Clearing a value
- **GIVEN** "Weight" holds 182
- **WHEN** the owner empties the field
- **THEN** after a reload the field is empty, and no value is stored for it, not 0

### Requirement: Other Values
The system SHALL let the owner add values that are not suggested, with a dialog holding "Name" (required, at most 80 characters), "Value" (required, at most 200) and "Unit" (optional, at most 20), all text and trimmed. They are listed in the order added, each with edit and delete controls. A step holds at most 50.

#### Scenario: Add a value
- **WHEN** the owner adds the name "Plane angle", the value "50" and the unit "°" on "Plane to thickness cut outline"
- **THEN** the record lists "Plane angle" with "50 °", also after a reload

#### Scenario: Missing name or value
- **WHEN** the name or the value is blank
- **THEN** the dialog's Save is disabled

#### Scenario: Edit and delete
- **GIVEN** the record lists "Plane angle" and "Blade"
- **WHEN** the owner changes the value of "Plane angle" to "55" and deletes "Blade"
- **THEN** only "Plane angle" with "55 °" is listed, in the same place

#### Scenario: Limit reached
- **GIVEN** a step with 50 other values
- **WHEN** the owner opens it
- **THEN** "Add a value" is disabled with "A step holds at most 50 added values."

### Requirement: Remarks
The system SHALL provide a multi-line Remarks field of at most 5000 characters in the technical record. Line breaks are preserved. The field accepts no more text once the limit is reached.

#### Scenario: Multi-line remarks
- **WHEN** the owner enters "Tear-out near the rosette." and, on a second line, "Filled with spruce dust and hide glue."
- **THEN** both lines are shown again after a reload

### Requirement: Technical Record Autosave
The system SHALL save suggested values and remarks automatically while the owner types, and at the latest when the owner leaves the step or hides the page, without a save button. When a save fails, "Failed to save changes" is shown; typed text stays in its field and is sent again with the next edit of that field. An other value that could not be saved, changed or deleted is shown as it was before.

#### Scenario: Leaving at once
- **WHEN** the owner types 182 in "Weight" and immediately presses Next
- **THEN** returning to the step, even after a reload, shows 182

#### Scenario: Several fields typed quickly
- **WHEN** the owner types a thickness, a weight and a remark one after the other and completes the step
- **THEN** after a reload all three and the completion are present

#### Scenario: Save fails
- **GIVEN** the connection drops while the owner types a remark
- **WHEN** the save fails
- **THEN** "Failed to save changes" is shown and the typed remark stays in the field

#### Scenario: Two devices
- **GIVEN** the same step is open on a phone and a laptop
- **WHEN** the owner enters the weight on the phone and the thickness on the laptop
- **THEN** both values are stored

### Requirement: Technical Record Storage
The system SHALL store the record with its step: suggested values by field key, as numbers or text; other values in order, each with a unique identifier, name, value and unit; and the remarks. The server SHALL refuse a change that breaks the limits of this specification. A step without a stored record, or a malformed part of one, is read as empty. The record is deleted with its build.

#### Scenario: Modified client
- **WHEN** a modified client sends a suggested value that is a list, a text of 201 characters, a remark of 5001 characters, or a 51st other value
- **THEN** the change is refused and the stored record is unchanged

#### Scenario: Build from before this feature
- **WHEN** the owner opens a step stored before technical records existed
- **THEN** its record is empty and its completion, notes, photos and measurements are unchanged

### Requirement: Technical Record Access
The system SHALL let only the build's owner change a technical record. An administrator who views another user's build sees it read-only: filled values and remarks as text, without empty fields or controls, or "Nothing recorded." Nobody else can read it.

#### Scenario: Another user
- **WHEN** a signed-in user who does not own the build tries to read or change a technical record
- **THEN** the server refuses

#### Scenario: Administrator
- **GIVEN** a step of another user's build with only "Weight" 182 recorded
- **WHEN** an administrator opens the step
- **THEN** "Weight" with "182 g" is shown, and no field or "Add a value" is offered

### Requirement: Technical Record Kept Out of the Story
The system SHALL never give any part of a technical record to a visitor of the public story (`build-story-sharing`), whether or not the step is completed. A record does not make a step documented, so a completed step that holds only a record is not in the story's timeline and causes no notification.

#### Scenario: Completed step with notes and a record
- **GIVEN** a shared build whose completed step "Carve neck" has notes, a neck thickness and remarks
- **WHEN** a visitor requests the story data with its token
- **THEN** the notes are returned, and no value or remark

#### Scenario: Only a record
- **GIVEN** a shared build with updates requested by a visitor
- **WHEN** the owner completes a step that holds only a technical record
- **THEN** the timeline does not gain a step and no notification is sent

### Requirement: Technical Record Localization
The system SHALL present the labels, units, placeholders and messages of the technical record in English and French. Text that the owner typed is shown as written, never translated.

#### Scenario: French step
- **GIVEN** the user selected French
- **WHEN** the user opens "Régler la hauteur des cordes aux sillets"
- **THEN** the suggested values read "Hauteur à la frette 12, graves", "Hauteur à la frette 12, aigus" and "Hauteur à la frette 1", in mm
