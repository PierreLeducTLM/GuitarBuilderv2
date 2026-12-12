"use client";

import {
  BODY_SHAPE_IDS,
  BODY_SHAPES,
  type BodyShapeId,
  GUITAR_TYPES,
  type GuitarType,
  newDesignValues,
  SUGGESTED_SHAPE,
} from "@gb/geometry";
import { Button, cx, DialogFrame, TextField } from "@gb/ui";
import { CircleAlert } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useId, useRef, useState } from "react";
import { designInsert } from "@/lib/designs/columns";
import { createClient } from "@/lib/supabase/client";

export interface NewDesignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface Errors {
  name?: boolean;
  guitarType?: boolean;
  bodyShape?: boolean;
}

/**
 * guitar-design: New Design Dialog and New Design Submission. The design is created as
 * the signed-in user (the database sets the owner) with the shape's and type's defaults.
 */
export function NewDesignDialog({ open, onOpenChange }: NewDesignDialogProps) {
  const t = useTranslations("designs");
  const tDialog = useTranslations("dialog");
  const router = useRouter();
  const [name, setName] = useState("");
  const [guitarType, setGuitarType] = useState<GuitarType | null>(null);
  const [bodyShape, setBodyShape] = useState<BodyShapeId | null>(null);
  const [shapeChosen, setShapeChosen] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  // Guards against a second submission before React re-renders the disabled button.
  const submitting = useRef(false);

  function reset() {
    setName("");
    setGuitarType(null);
    setBodyShape(null);
    setShapeChosen(false);
    setErrors({});
    setFailed(false);
  }

  function changeOpen(next: boolean) {
    if (pending) return;
    if (!next) reset();
    onOpenChange(next);
  }

  function chooseType(value: GuitarType) {
    setGuitarType(value);
    // The type suggests a shape until the user picks one (Guitar type suggests a shape).
    if (!shapeChosen) setBodyShape(SUGGESTED_SHAPE[value]);
    setErrors((current) => ({ ...current, guitarType: false, bodyShape: false }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    const trimmed = name.trim();
    const found: Errors = {
      name: trimmed === "",
      guitarType: guitarType === null,
      bodyShape: bodyShape === null,
    };
    setErrors(found);
    setFailed(false);
    if (found.name || guitarType === null || bodyShape === null) return;

    submitting.current = true;
    setPending(true);
    const { curve, guitarType: _, ...values } = newDesignValues(guitarType, bodyShape);
    const { data, error } = await createClient()
      .from("guitar_designs")
      .insert(designInsert({ name: trimmed, guitarType, bodyShape, curve, values }))
      .select("id")
      .single();
    if (error || !data) {
      setFailed(true);
      setPending(false);
      submitting.current = false;
      return;
    }
    router.push(`/designs/${data.id}` as Route);
    router.refresh();
    reset();
    setPending(false);
    submitting.current = false;
    onOpenChange(false);
  }

  return (
    <DialogFrame
      open={open}
      onOpenChange={changeOpen}
      title={t("create.title")}
      closeLabel={tDialog("close")}
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label={t("create.nameLabel")}
          placeholder={t("create.namePlaceholder")}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setErrors((current) => ({ ...current, name: false }));
          }}
          error={errors.name ? t("create.nameRequired") : undefined}
          disabled={pending}
          autoComplete="off"
        />
        <Choice
          legend={t("create.typeLabel")}
          options={GUITAR_TYPES.map((value) => ({ value, label: t(`guitarType.${value}`) }))}
          selected={guitarType}
          onSelect={chooseType}
          error={errors.guitarType ? t("create.typeRequired") : undefined}
          disabled={pending}
          columns="grid-cols-2"
        />
        <Choice
          legend={t("create.shapeLabel")}
          options={BODY_SHAPE_IDS.map((value) => ({
            value,
            label: t(`shape.${BODY_SHAPES[value].id}`),
          }))}
          selected={bodyShape}
          onSelect={(value) => {
            setBodyShape(value);
            setShapeChosen(true);
            setErrors((current) => ({ ...current, bodyShape: false }));
          }}
          error={errors.bodyShape ? t("create.shapeRequired") : undefined}
          disabled={pending}
          columns="grid-cols-1 sm:grid-cols-3"
        />
        {failed ? (
          <p
            role="alert"
            className="rounded-xl border border-danger-ink bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink"
          >
            {t("create.failed")}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => changeOpen(false)} disabled={pending}>
            {tDialog("cancel")}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? t("create.submitting") : t("create.submit")}
          </Button>
        </div>
      </form>
    </DialogFrame>
  );
}

interface ChoiceProps<T extends string> {
  legend: string;
  options: { value: T; label: string }[];
  selected: T | null;
  onSelect: (value: T) => void;
  error?: string;
  disabled: boolean;
  columns: string;
}

/** Native radios as tiles, nothing preselected. */
function Choice<T extends string>({
  legend,
  options,
  selected,
  onSelect,
  error,
  disabled,
  columns,
}: ChoiceProps<T>) {
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;
  return (
    <fieldset disabled={disabled} className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
      <legend className="mb-1.5 text-sm font-semibold text-fg">{legend}</legend>
      <div className={cx("grid gap-2", columns)}>
        {options.map((option) => (
          <label
            key={option.value}
            className={cx(
              "relative flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3.5 text-[0.9375rem] transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-55",
              selected === option.value
                ? "border-amber bg-amber-soft font-semibold text-fg"
                : error
                  ? "border-danger-ink bg-panel text-fg"
                  : "border-line bg-panel text-fg hover:bg-raised",
            )}
          >
            <input
              type="radio"
              name={`${id}-choice`}
              value={option.value}
              checked={selected === option.value}
              onChange={() => onSelect(option.value)}
              aria-describedby={errorId}
              aria-invalid={error ? true : undefined}
              className="size-4 shrink-0 accent-amber"
            />
            {option.label}
          </label>
        ))}
      </div>
      {error ? (
        <p id={errorId} className="flex items-start gap-1.5 text-sm text-danger-ink">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </fieldset>
  );
}
