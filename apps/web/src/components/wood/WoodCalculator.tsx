"use client";

import { woodProperties } from "@gb/dsp";
import { Button, Panel } from "@gb/ui";
import { AudioLines } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useReducer, useState } from "react";
import { PageBar } from "@/components/shell/PageBar";
import { TapToneDialog } from "@/components/tap-tone/TapToneDialog";
import { parentOf } from "@/lib/routes";
import { DEFAULT_INPUTS, parseInputs, validateInputs } from "@/lib/wood/calculator";
import { type CalculatorState, calculatorReducer, INITIAL_CALCULATOR } from "@/lib/wood/panel";
import type { WoodPanelSummary } from "@/lib/wood/types";
import { useWoodPanels } from "./useWoodPanels";
import { useWoodReport } from "./useWoodReport";
import { WoodInputs } from "./WoodInputs";
import { WoodLibrary } from "./WoodLibrary";
import { WoodResults } from "./WoodResults";
import { WoodSaveForm } from "./WoodSaveForm";

function Area({
  id,
  title,
  className,
  children,
}: {
  id: string;
  title: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={className}>
      <Panel padding="none" className="flex flex-col gap-5 p-4 sm:p-5">
        <h2 id={id} className="text-xl font-semibold text-fg">
          {title}
        </h2>
        {children}
      </Panel>
    </section>
  );
}

const positive = (value: number) => (value > 0 && Number.isFinite(value) ? [value] : []);

/** The fields' current values, as the reader preselects the nearest peak (Tap-Tone Spectrum Review). */
const plateValues = (inputs: CalculatorState["inputs"]) => {
  const values = parseInputs(inputs);
  return Object.fromEntries([
    ...positive(values.fLongHz).map((value) => ["longitudinal", value] as const),
    ...positive(values.fCrossHz).map((value) => ["crossGrain", value] as const),
    ...positive(values.fDiagHz).map((value) => ["diagonal", value] as const),
  ]);
};

/** The target plate of a design: body length by lower bout width (Plate Size from a Design). */
export interface DesignPlate {
  name: string;
  length: number;
  width: number;
}

const startingState = (plate: DesignPlate | null): CalculatorState =>
  plate
    ? {
        ...INITIAL_CALCULATOR,
        inputs: {
          ...DEFAULT_INPUTS,
          plateLength: String(plate.length),
          plateWidth: String(plate.width),
        },
      }
    : INITIAL_CALCULATOR;

/** wood-panel-properties: the calculator page with its three areas. */
export function WoodCalculator({
  panels,
  fromDesign = null,
}: {
  panels: WoodPanelSummary[] | null;
  fromDesign?: DesignPlate | null;
}) {
  const t = useTranslations("wood");
  const format = useFormatter();
  const [state, dispatch] = useReducer(calculatorReducer, fromDesign, startingState);
  // The note stays until the inputs are reset or a saved panel replaces them.
  const [designNote, setDesignNote] = useState(fromDesign);
  const actions = useWoodPanels(state, dispatch);
  const downloadReport = useWoodReport(state);
  const [measuring, setMeasuring] = useState(false);
  const tTapTone = useTranslations("tapTone");
  const tNav = useTranslations("nav");
  const tools = parentOf("woodPanels");
  const errors = validateInputs(state.inputs);
  const properties =
    Object.keys(errors).length === 0 ? woodProperties(parseInputs(state.inputs)) : null;

  return (
    <div className="flex flex-col gap-6">
      <PageBar
        title={t("title")}
        back={tools ? { href: tools.href, label: tNav(tools.id) } : undefined}
      />
      {designNote ? (
        <p
          role="status"
          className="rounded-xl border border-line bg-inset px-4 py-3 text-sm text-fg"
          data-testid="design-plate"
        >
          {t("plate.fromDesign", {
            name: designNote.name,
            length: format.number(designNote.length, { maximumFractionDigits: 1 }),
            width: format.number(designNote.width, { maximumFractionDigits: 1 }),
          })}
        </p>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Area id="wood-inputs-title" title={t("areas.inputs")}>
          <WoodInputs
            inputs={state.inputs}
            errors={errors}
            quality={state.quality}
            groupActions={{
              frequency: (
                <Button
                  variant="secondary"
                  icon={<AudioLines className="size-4" />}
                  onClick={() => setMeasuring(true)}
                >
                  {t("plate.measure")}
                </Button>
              ),
            }}
            onChange={(key, value) => dispatch({ type: "edited", key, value })}
            onReset={() => {
              setDesignNote(null);
              dispatch({ type: "reset" });
            }}
          />
        </Area>
        <Area id="wood-results-title" title={t("areas.results")} className="lg:sticky lg:top-6">
          <WoodResults properties={properties}>
            <WoodSaveForm
              name={state.name}
              updating={state.loadedId !== null}
              saving={actions.saving}
              onNameChange={(name) => dispatch({ type: "named", name })}
              onSave={actions.save}
            />
          </WoodResults>
        </Area>
      </div>
      <Area id="wood-library-title" title={t("areas.library")}>
        <WoodLibrary
          panels={panels}
          loadedId={state.loadedId}
          onOpen={(panel) => {
            setDesignNote(null);
            return actions.open(panel);
          }}
          onDelete={actions.remove}
          onLoadDefaults={actions.loadDefaults}
          loadingDefaults={actions.loadingDefaults}
          onReport={(panel) => downloadReport(panel.name)}
        />
      </Area>
      {measuring ? (
        <TapToneDialog
          open
          mode="plate"
          label={tTapTone("plateLabel")}
          currentValues={plateValues(state.inputs)}
          savedRecords={state.spectra}
          onConfirm={(takes) => {
            dispatch({ type: "measured", takes });
            setMeasuring(false);
          }}
          onCancel={() => setMeasuring(false)}
        />
      ) : null}
    </div>
  );
}
