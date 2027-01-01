"use client";

import type { StepRecord, StepRecordOther } from "@gb/db";
import { Button, DialogFrame, IconButton, TextField } from "@gb/ui";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useId, useState } from "react";
import { useConfirm } from "@/components/DialogProvider";
import {
  formatRecordNumber,
  parseRecordNumber,
  RECORD_FIELDS,
  type RecordField,
  type RecordFieldKey,
  recordFieldsOf,
} from "@/lib/sequence/recordFields";
import { EMPTY_RECORD } from "@/lib/sequence/state";
import type { StepStore } from "@/lib/sequence/store";
import type { StepKey } from "@/lib/sequence/template";

const MAX_OTHERS = 50;
const MAX_TEXT = 200;
const MAX_NAME = 80;
const MAX_UNIT = 20;
const MAX_REMARKS = 5000;

export interface StepTechnicalRecordProps {
  stepKey: StepKey;
  record: StepRecord | undefined;
  store: StepStore;
  canEdit: boolean;
}

/** A stored value as text; empty when there is none or it is not of the field's type. */
function valueText(
  type: RecordField["type"],
  value: number | string | undefined,
  locale: string,
): string {
  if (typeof value !== type || value === undefined) return "";
  return typeof value === "number" ? formatRecordNumber(value, locale) : value;
}

/** The unit's text in the user's language, or undefined for a field without one. */
function useFieldUnit() {
  const t = useTranslations("sequence.record.units");
  return (field: RecordFieldKey) => {
    const { unit }: RecordField = RECORD_FIELDS[field];
    return unit ? t(unit) : undefined;
  };
}

/**
 * step-technical-record: the private record of a step. Suggested values and remarks save
 * while typing; values the builder adds save from their dialog.
 */
export function StepTechnicalRecord(props: StepTechnicalRecordProps) {
  const t = useTranslations("sequence.record");
  return (
    <section aria-label={t("title")} className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-base font-semibold text-fg">{t("title")}</h3>
        <p className="text-sm text-fg-dim">{t("hint")}</p>
      </div>
      {props.canEdit ? <RecordEditor {...props} /> : <RecordReading {...props} />}
    </section>
  );
}

function RecordEditor({ stepKey, record = EMPTY_RECORD, store }: StepTechnicalRecordProps) {
  const t = useTranslations("sequence.record");
  const remarksId = useId();
  const fields = recordFieldsOf(stepKey, record.values);
  return (
    <>
      {fields.length > 0 ? (
        <div className="grid grid-cols-2 gap-x-3">
          {fields.map((field) => (
            <SuggestedValue
              key={field}
              stepKey={stepKey}
              field={field}
              value={record.values[field]}
              store={store}
            />
          ))}
        </div>
      ) : null}
      <OtherValues stepKey={stepKey} others={record.others} store={store} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={remarksId} className="text-sm font-semibold text-fg">
          {t("remarks")}
        </label>
        <textarea
          id={remarksId}
          value={record.remarks}
          maxLength={MAX_REMARKS}
          placeholder={t("remarksPlaceholder")}
          onChange={(event) =>
            store.type(stepKey, { op: "set_record_remarks", remarks: event.target.value })
          }
          rows={3}
          className="min-h-20 w-full resize-y rounded-xl border border-line bg-panel px-3.5 py-2.5 text-base text-fg outline-none placeholder:text-fg-faint focus:border-amber focus:shadow-[0_0_0_3px_var(--gb-glow-amber)]"
        />
      </div>
    </>
  );
}

interface SuggestedValueProps {
  stepKey: StepKey;
  field: RecordFieldKey;
  value: number | string | undefined;
  store: StepStore;
}

/** One suggested value. The field keeps the typed text; only valid text reaches the store. */
function SuggestedValue({ stepKey, field, value, store }: SuggestedValueProps) {
  const t = useTranslations("sequence.record");
  const locale = useLocale();
  const unit = useFieldUnit();
  const { type, unit: unitKey }: RecordField = RECORD_FIELDS[field];
  const [text, setText] = useState(() => valueText(type, value, locale));
  const isNumber = type === "number";
  const invalid = isNumber && text.trim() !== "" && parseRecordNumber(text) === null;

  function change(next: string) {
    setText(next);
    const trimmed = next.trim();
    const parsed = isNumber ? parseRecordNumber(next) : trimmed;
    if (trimmed === "") {
      store.type(stepKey, { op: "set_record_value", field, value: null });
    } else if (parsed === null) {
      store.discardValue(stepKey, field);
    } else {
      store.type(stepKey, { op: "set_record_value", field, value: parsed });
    }
  }

  return (
    <TextField
      label={t(`fields.${field}`)}
      // Label, input and error share the grid's rows, so that neighbours stay aligned when a
      // label wraps or an error shows.
      fieldClassName="row-span-3 mb-3 grid! grid-cols-1 grid-rows-subgrid gap-y-1.5! [&>label]:self-end"
      unit={unit(field)}
      mono={isNumber}
      // Phones' decimal keypads have no minus sign, which an angle may need.
      inputMode={isNumber && unitKey !== "degree" ? "decimal" : "text"}
      autoComplete="off"
      maxLength={isNumber ? undefined : MAX_TEXT}
      value={text}
      error={invalid ? t("notANumber") : undefined}
      onChange={(event) => change(event.target.value)}
    />
  );
}

function OtherValues({
  stepKey,
  others,
  store,
}: {
  stepKey: StepKey;
  others: StepRecordOther[];
  store: StepStore;
}) {
  const t = useTranslations("sequence.record");
  const tDialog = useTranslations("dialog");
  const confirm = useConfirm();
  const [editing, setEditing] = useState<StepRecordOther | null>(null);
  const full = others.length >= MAX_OTHERS;

  async function remove(other: StepRecordOther) {
    const confirmed = await confirm({
      title: t("deleteTitle"),
      message: t("deleteMessage", { name: other.name }),
      confirmLabel: t("deleteConfirm"),
      cancelLabel: tDialog("cancel"),
      variant: "danger",
    });
    if (confirmed) await store.change(stepKey, { op: "remove_record_other", id: other.id });
  }

  return (
    <div className="flex flex-col gap-2">
      {others.length > 0 ? (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
          {others.map((other) => (
            <li key={other.id} className="flex items-center gap-1 py-1 pr-1 pl-3.5">
              <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
                <span className="text-sm break-words text-fg-dim">{other.name}</span>
                <span className="font-mono text-base font-bold break-words text-fg">
                  {otherText(other)}
                </span>
              </div>
              <IconButton
                label={t("edit", { name: other.name })}
                variant="ghost"
                onClick={() => setEditing(other)}
              >
                <Pencil className="size-4" />
              </IconButton>
              <IconButton
                label={t("delete", { name: other.name })}
                variant="ghost"
                onClick={() => remove(other)}
              >
                <Trash2 className="size-4" />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : null}
      <Button
        variant="secondary"
        className="self-start"
        icon={<Plus className="size-4" />}
        disabled={full}
        onClick={() => setEditing({ id: crypto.randomUUID(), name: "", value: "", unit: "" })}
      >
        {t("add")}
      </Button>
      {full ? <p className="text-sm text-fg-dim">{t("limit", { max: MAX_OTHERS })}</p> : null}
      {editing ? (
        <OtherValueDialog
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={(other) => void store.change(stepKey, { op: "put_record_other", other })}
        />
      ) : null}
    </div>
  );
}

const otherText = (other: StepRecordOther) =>
  other.unit ? `${other.value} ${other.unit}` : other.value;

function OtherValueDialog({
  initial,
  onClose,
  onSave,
}: {
  initial: StepRecordOther;
  onClose: () => void;
  onSave: (other: StepRecordOther) => void;
}) {
  const t = useTranslations("sequence.record");
  const tDialog = useTranslations("dialog");
  const [name, setName] = useState(initial.name);
  const [value, setValue] = useState(initial.value);
  const [unit, setUnit] = useState(initial.unit);
  const complete = name.trim() !== "" && value.trim() !== "";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!complete) return;
    onSave({ id: initial.id, name: name.trim(), value: value.trim(), unit: unit.trim() });
    onClose();
  }

  return (
    <DialogFrame
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={initial.name ? t("edit", { name: initial.name }) : t("add")}
      closeLabel={tDialog("close")}
      dismissOnOutsideClick={false}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label={t("name")}
          value={name}
          maxLength={MAX_NAME}
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <TextField
            label={t("value")}
            value={value}
            maxLength={MAX_TEXT}
            autoComplete="off"
            onChange={(event) => setValue(event.target.value)}
          />
          <TextField
            label={t("unit")}
            value={unit}
            maxLength={MAX_UNIT}
            autoComplete="off"
            onChange={(event) => setUnit(event.target.value)}
          />
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            {tDialog("cancel")}
          </Button>
          <Button type="submit" disabled={!complete}>
            {tDialog("save")}
          </Button>
        </div>
      </form>
    </DialogFrame>
  );
}

/** What an administrator sees on another user's build: only what is filled, as text. */
function RecordReading({ stepKey, record = EMPTY_RECORD }: StepTechnicalRecordProps) {
  const t = useTranslations("sequence.record");
  const locale = useLocale();
  const unit = useFieldUnit();
  const rows = [
    ...recordFieldsOf(stepKey, record.values).flatMap((field) => {
      const value = valueText(RECORD_FIELDS[field].type, record.values[field], locale);
      const text = [value, unit(field)].filter(Boolean).join(" ");
      return value ? [{ id: field as string, name: t(`fields.${field}`), text }] : [];
    }),
    ...record.others.map((other) => ({ id: other.id, name: other.name, text: otherText(other) })),
  ];
  if (rows.length === 0 && !record.remarks.trim()) {
    return <p className="text-sm text-fg-dim">{t("empty")}</p>;
  }
  return (
    <>
      {rows.length > 0 ? (
        <dl className="flex flex-col divide-y divide-line rounded-xl border border-line">
          {rows.map((row) => (
            <div key={row.id} className="flex flex-wrap items-baseline gap-x-3 px-3.5 py-2">
              <dt className="text-sm break-words text-fg-dim">{row.name}</dt>
              <dd className="font-mono text-base font-bold break-words text-fg">{row.text}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {record.remarks.trim() ? (
        <div className="flex flex-col gap-1">
          <h4 className="text-sm font-semibold text-fg">{t("remarks")}</h4>
          <p className="break-words whitespace-pre-wrap text-fg">{record.remarks}</p>
        </div>
      ) : null}
    </>
  );
}
