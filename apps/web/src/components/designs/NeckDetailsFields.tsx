"use client";

import { HEEL_STYLES, type HeelStyle, VENEER_SPECIES, type VeneerSpecies } from "@gb/geometry";
import { SelectField, Switch, TextField } from "@gb/ui";
import { useFormatter, useTranslations } from "next-intl";
import { NECK_SIZE_LIMITS, type NeckInputs, type NeckSizeField } from "@/lib/designs/neck-form";

const WIDE = "sm:col-span-2 lg:col-span-1 xl:col-span-2";
/** The value of the "Default" and "None" veneer options. */
const NO_VENEER = "";

export interface NeckDetailsFieldsProps {
  inputs: NeckInputs;
  invalid: ReadonlySet<NeckSizeField>;
  readOnly: boolean;
  onChange: (patch: Partial<NeckInputs>) => void;
}

/** A select of None or one of the veneer species (neck-details). */
function useSpeciesSelect({ inputs, readOnly, onChange }: NeckDetailsFieldsProps) {
  const t = useTranslations("designs");
  const tSpecies = useTranslations("parts.species");
  return (key: "faceVeneer" | "backVeneer" | "heelCap", none: string, className?: string) => (
    <SelectField
      key={key}
      label={t(`neck.${key}`)}
      value={inputs[key] ?? NO_VENEER}
      disabled={readOnly}
      fieldClassName={className}
      onChange={(event) =>
        onChange({
          [key]: event.target.value === NO_VENEER ? null : (event.target.value as VeneerSpecies),
        })
      }
    >
      <option value={NO_VENEER}>{none}</option>
      {VENEER_SPECIES.map((species) => (
        <option key={species} value={species}>
          {tSpecies(species)}
        </option>
      ))}
    </SelectField>
  );
}

function useSizeField({ inputs, invalid, readOnly, onChange }: NeckDetailsFieldsProps) {
  const t = useTranslations("designs");
  const format = useFormatter();
  return (field: NeckSizeField) => {
    const limit = NECK_SIZE_LIMITS[field];
    const label = t(`neck.${field}`);
    const error = invalid.has(field)
      ? t("validation.range", {
          field: label,
          min: format.number(limit.min),
          max: format.number(limit.max),
        })
      : undefined;
    return (
      <TextField
        key={field}
        label={label}
        type="number"
        inputMode="decimal"
        step={0.5}
        unit="mm"
        mono
        value={inputs[field]}
        readOnly={readOnly}
        error={error}
        aria-invalid={error ? true : undefined}
        data-field={field}
        onChange={(event) => onChange({ [field]: event.target.value })}
      />
    );
  };
}

/** The heel's style, sizes and cap and the volute, in the Neck group (neck-details). */
export function HeelFields(props: NeckDetailsFieldsProps) {
  const { inputs, readOnly, onChange } = props;
  const t = useTranslations("designs");
  const size = useSizeField(props);
  const species = useSpeciesSelect(props);
  return (
    <>
      <SelectField
        label={t("neck.heelStyle")}
        value={inputs.heelStyle}
        disabled={readOnly}
        fieldClassName={WIDE}
        onChange={(event) => onChange({ heelStyle: event.target.value as HeelStyle })}
      >
        {HEEL_STYLES.map((style) => (
          <option key={style} value={style}>
            {t(`neck.style.${style}`)}
          </option>
        ))}
      </SelectField>
      {size("heelLength")}
      {size("heelGap")}
      {species("heelCap", t("neck.veneerNone"), WIDE)}
      <Switch
        label={t("neck.volute")}
        description={t("neck.voluteHint")}
        checked={inputs.volute}
        disabled={readOnly}
        className={WIDE}
        onCheckedChange={(volute) => onChange({ volute })}
      />
      {inputs.volute ? size("voluteLength") : null}
    </>
  );
}

/** The headstock's face and back veneers, in the Headstock group (neck-details). */
export function VeneerFields(props: NeckDetailsFieldsProps) {
  const t = useTranslations("designs");
  const species = useSpeciesSelect(props);
  return (
    <>
      {species("faceVeneer", t("neck.veneerDefault"))}
      {species("backVeneer", t("neck.veneerNone"))}
    </>
  );
}
