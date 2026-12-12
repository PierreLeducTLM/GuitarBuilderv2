"use client";

import { Button, DialogFrame, SelectField, TextField } from "@gb/ui";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useRef, useState } from "react";
import { PART_CATEGORIES, type PartCategory } from "@/lib/parts/catalog";
import { createClient } from "@/lib/supabase/client";

export interface NewPartDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * parts-inventory: New Part Dialog and New Part Submission. The part is created as the
 * signed-in user (the database sets the owner), then its page opens.
 */
export function NewPartDialog({ open, onOpenChange }: NewPartDialogProps) {
  const t = useTranslations("parts.create");
  const tParts = useTranslations("parts");
  const tDialog = useTranslations("dialog");
  const router = useRouter();
  const [name, setName] = useState("");
  const [category, setCategory] = useState<PartCategory | "">("");
  const [errors, setErrors] = useState({ name: false, category: false });
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  // Guards against a second submission before React re-renders the disabled button.
  const submitting = useRef(false);

  function reset() {
    setName("");
    setCategory("");
    setErrors({ name: false, category: false });
    setFailed(false);
  }

  function changeOpen(next: boolean) {
    if (pending) return;
    if (!next) reset();
    onOpenChange(next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    const trimmed = name.trim();
    const found = { name: trimmed === "", category: category === "" };
    setErrors(found);
    setFailed(false);
    if (found.name || category === "") return;

    submitting.current = true;
    setPending(true);
    const { data, error } = await createClient()
      .from("parts")
      .insert({ name: trimmed, category })
      .select("id")
      .single();
    if (error || !data) {
      setFailed(true);
      setPending(false);
      submitting.current = false;
      return;
    }
    router.push(`/parts/${data.id}` as Route);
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
      title={t("title")}
      closeLabel={tDialog("close")}
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label={t("nameLabel")}
          placeholder={t("namePlaceholder")}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setErrors((current) => ({ ...current, name: false }));
          }}
          error={errors.name ? t("nameRequired") : undefined}
          disabled={pending}
          autoComplete="off"
        />
        <SelectField
          label={t("categoryLabel")}
          value={category}
          onChange={(event) => {
            setCategory(event.target.value as PartCategory | "");
            setErrors((current) => ({ ...current, category: false }));
          }}
          error={errors.category ? t("categoryRequired") : undefined}
          disabled={pending}
        >
          <option value="" disabled>
            {t("categoryPlaceholder")}
          </option>
          {PART_CATEGORIES.map((code) => (
            <option key={code} value={code}>
              {tParts(`category.${code}`)}
            </option>
          ))}
        </SelectField>
        {failed ? (
          <p
            role="alert"
            className="rounded-xl border border-danger-ink bg-danger-soft px-3.5 py-2.5 text-sm text-danger-ink"
          >
            {t("failed")}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => changeOpen(false)} disabled={pending}>
            {tDialog("cancel")}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? t("submitting") : t("submit")}
          </Button>
        </div>
      </form>
    </DialogFrame>
  );
}
