"use client";

import { PART_PHOTOS_BUCKET, partPhotoPath } from "@gb/db";
import type { Motif } from "@gb/geometry";
import {
  Button,
  Chip,
  Field,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  SelectField,
  TextField,
  useToast,
} from "@gb/ui";
import { Box, MoreHorizontal, Save, Trash2 } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useConfirm } from "@/components/DialogProvider";
import { useNavigationGuard } from "@/components/shell/NavigationGuard";
import { PageBar } from "@/components/shell/PageBar";
import {
  DIMENSIONS,
  type Dimension,
  isWoodCategory,
  PART_CATEGORIES,
  PART_LIMITS,
  type PartCategory,
  SPECIES,
  type Species,
} from "@/lib/parts/catalog";
import {
  inputsFromPart,
  type PartError,
  type PartInputs,
  type PartValues,
  type StoredPart,
  sameValues,
  validatePart,
  valueColumns,
} from "@/lib/parts/form";
import { isTrimCategory, motifJson } from "@/lib/parts/motif";
import type { PanelOption, PartPhoto } from "@/lib/parts/types";
import { createClient } from "@/lib/supabase/client";
import { MotifDialog } from "./MotifDialog";
import { PartPhotos } from "./PartPhotos";

const LIBRARY = "/parts";

export interface PartEditorProps {
  part: StoredPart;
  photos: PartPhoto[];
  panels: PanelOption[];
}

/**
 * parts-inventory: Part Page, Part Inputs, Wood Panel Link, Saving a Part, Unsaved Part
 * Changes and Delete Part. The inputs are saved together with "Save"; photos are stored
 * as soon as they are added (PartPhotos).
 */
export function PartEditor({ part, photos, panels }: PartEditorProps) {
  const t = useTranslations("parts");
  const tNav = useTranslations("nav");
  const tDialog = useTranslations("dialog");
  const format = useFormatter();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();

  const [saved, setSaved] = useState<PartValues>(part);
  const [inputs, setInputs] = useState<PartInputs>(() => inputsFromPart(part));
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const running = useRef(false);
  // The photos as they are now, and the marks made on one of them (design-trim).
  const [photoList, setPhotoList] = useState<PartPhoto[]>(photos);
  const [motif, setMotif] = useState<Motif | null>(part.motif);
  const [motifOpen, setMotifOpen] = useState(false);

  const validation = useMemo(() => validatePart(inputs), [inputs]);
  const errors = useMemo(() => {
    const found: Partial<Record<PartError["field"], PartError>> = {};
    for (const error of validation.errors) found[error.field] = error;
    return found;
  }, [validation]);
  const dirty = validation.valid ? !sameValues(validation.values, saved) : true;
  const wood = isWoodCategory(inputs.category);
  const linked = wood ? panels.find((panel) => panel.id === inputs.woodPanelId) : undefined;

  // Closing or reloading the page with unsaved changes: the browser's own warning.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // The page bar's "Parts" control and the shell's navigation ask first.
  useNavigationGuard((href) => {
    if (!dirty) return false;
    void confirm({
      title: t("discard.title"),
      message: t("discard.message"),
      confirmLabel: t("discard.confirm"),
      cancelLabel: t("discard.cancel"),
    }).then((leave) => {
      if (leave) router.push(href as Route);
    });
    return true;
  });

  function change<K extends keyof PartInputs>(field: K, value: PartInputs[K]) {
    setInputs((before) => ({ ...before, [field]: value }));
  }

  async function run<T>(kind: "save" | "delete", action: () => Promise<T>): Promise<T | null> {
    if (running.current) return null;
    running.current = true;
    setBusy(kind);
    try {
      return await action();
    } finally {
      running.current = false;
      setBusy(null);
    }
  }

  /** Saving a Part: every input, by id. Zero rows is a failure. */
  async function save() {
    if (!validation.valid || !dirty) return;
    const { values } = validation;
    const ok = await run("save", async () => {
      const { data, error } = await createClient()
        .from("parts")
        .update(valueColumns(values))
        .eq("id", part.id)
        .select("id");
      return !error && (data?.length ?? 0) === 1;
    });
    if (ok === null) return;
    if (ok) {
      // A new category clears the marks (design-trim: Motif Storage Rules).
      if (values.category !== saved.category) setMotif(null);
      setSaved(values);
      setInputs(inputsFromPart(values));
      toast.show({ type: "success", message: t("detail.saved") });
      router.refresh();
    } else {
      toast.show({ type: "error", message: t("detail.saveFailed") });
    }
  }

  /** Delete Part: its photo files, then the part, then back to the library. */
  async function remove() {
    const confirmed = await confirm({
      title: t("deleteDialog.title", { name: saved.name }),
      message: t("deleteDialog.message"),
      confirmLabel: t("deleteDialog.confirm"),
      cancelLabel: tDialog("cancel"),
      variant: "danger",
    });
    if (!confirmed) return;
    const ok = await run("delete", async () => {
      const supabase = createClient();
      const { data: current } = await supabase
        .from("parts")
        .select("photos")
        .eq("id", part.id)
        .maybeSingle();
      const names = current?.photos ?? [];
      if (names.length > 0) {
        const { error } = await supabase.storage
          .from(PART_PHOTOS_BUCKET)
          .remove(names.map((name) => partPhotoPath(part.id, name)));
        if (error) return false;
      }
      const { data, error } = await supabase.from("parts").delete().eq("id", part.id).select("id");
      const deleted = !error && (data?.length ?? 0) === 1;
      // The files are gone: a part kept after a failure must not list them.
      if (!deleted && names.length > 0) {
        await supabase.from("parts").update({ photos: [] }).eq("id", part.id);
      }
      return deleted;
    });
    if (ok === null) return;
    if (ok) {
      toast.show({ type: "success", message: t("deleteDialog.deleted") });
      router.replace(LIBRARY);
      router.refresh();
    } else {
      toast.show({ type: "error", message: t("deleteDialog.failed") });
    }
  }

  /** Removing the marked photo clears the marks (design-trim: Motif Storage Rules). */
  function photosChanged(next: PartPhoto[]) {
    setPhotoList(next);
    setMotif((before) =>
      before && next.some((photo) => photo.name === before.photo) ? before : null,
    );
  }

  /** Stores or clears the part's marks, by id. Zero rows is a failure. */
  async function storeMotif(next: Motif | null): Promise<boolean> {
    const { data, error } = await createClient()
      .from("parts")
      .update({ motif: next ? motifJson(next) : null })
      .eq("id", part.id)
      .select("id");
    const ok = !error && (data?.length ?? 0) === 1;
    if (ok) {
      setMotif(next);
      toast.show({ type: "success", message: next ? t("motif.saved") : t("motif.removed") });
    }
    return ok;
  }

  const trim = isTrimCategory(saved.category) ? saved.category : null;

  const errorText = (field: PartError["field"]): string | undefined => {
    const error = errors[field];
    if (!error) return undefined;
    return field === "name" ? t("errors.nameRequired") : t(`errors.${field}`);
  };

  const dimension = (field: Dimension) => {
    const { min, max } = PART_LIMITS[field];
    return (
      <TextField
        key={field}
        label={t(`fields.${field}`)}
        hint={field === "width" && inputs.pieces === "2" ? t("fields.widthHint") : undefined}
        unit="mm"
        mono
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step="any"
        value={inputs[field]}
        onChange={(event) => change(field, event.target.value)}
        error={errorText(field)}
      />
    );
  };

  const canSave = dirty && validation.valid && busy === null;

  return (
    <div className="flex flex-col gap-6">
      <PageBar
        title={saved.name}
        back={{ href: LIBRARY, label: tNav("parts") }}
        actions={
          <>
            <Button
              icon={<Save className="size-4" />}
              disabled={!canSave}
              onClick={() => void save()}
            >
              {busy === "save" ? t("detail.saving") : t("detail.save")}
            </Button>
            <Menu>
              <MenuTrigger asChild>
                <IconButton label={t("detail.more")}>
                  <MoreHorizontal className="size-5" />
                </IconButton>
              </MenuTrigger>
              <MenuContent>
                <MenuItem
                  disabled={busy !== null}
                  onSelect={() => void remove()}
                  className="text-danger-ink data-[highlighted]:bg-danger-soft"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  {t("detail.delete")}
                </MenuItem>
              </MenuContent>
            </Menu>
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <Chip>{t(`category.${saved.category}`)}</Chip>
          {saved.species ? <Chip>{t(`species.${saved.species}`)}</Chip> : null}
          {dirty ? (
            <Chip tone="signal" data-testid="unsaved">
              {t("detail.unsaved")}
            </Chip>
          ) : null}
        </div>
      </PageBar>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start">
        <section aria-label={t("detail.inputs")} className="flex flex-col gap-4">
          <TextField
            label={t("fields.name")}
            value={inputs.name}
            onChange={(event) => change("name", event.target.value)}
            error={errorText("name")}
            autoComplete="off"
          />
          <SelectField
            label={t("fields.category")}
            value={inputs.category}
            onChange={(event) => change("category", event.target.value as PartCategory)}
          >
            {PART_CATEGORIES.map((code) => (
              <option key={code} value={code}>
                {t(`category.${code}`)}
              </option>
            ))}
          </SelectField>
          {wood ? (
            <SelectField
              label={t("fields.species")}
              value={inputs.species}
              onChange={(event) => change("species", event.target.value as Species | "")}
            >
              <option value="">{t("fields.speciesNone")}</option>
              {SPECIES.map((code) => (
                <option key={code} value={code}>
                  {t(`species.${code}`)}
                </option>
              ))}
            </SelectField>
          ) : null}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{DIMENSIONS.map(dimension)}</div>
          <SelectField
            label={t("fields.pieces")}
            value={inputs.pieces}
            onChange={(event) => change("pieces", event.target.value === "2" ? "2" : "1")}
          >
            <option value="1">1</option>
            <option value="2">2</option>
          </SelectField>
          {wood ? (
            <SelectField
              label={t("fields.panel")}
              hint={panels.length === 0 ? t("panel.noPanels") : undefined}
              value={inputs.woodPanelId}
              onChange={(event) => change("woodPanelId", event.target.value)}
            >
              <option value="">{t("fields.panelNone")}</option>
              {panels.map((panel) => (
                <option key={panel.id} value={panel.id}>
                  {panel.name}
                </option>
              ))}
            </SelectField>
          ) : null}
          <Field label={t("fields.notes")} hint={t("fields.optional")} error={errorText("notes")}>
            {(control) => (
              <textarea
                {...control}
                value={inputs.notes}
                onChange={(event) => change("notes", event.target.value)}
                rows={4}
                className="min-h-24 w-full resize-y rounded-xl border border-line bg-panel px-3.5 py-2.5 text-base text-fg outline-none placeholder:text-fg-faint focus:border-amber focus:shadow-[0_0_0_3px_var(--gb-glow-amber)] aria-[invalid]:border-danger-ink"
              />
            )}
          </Field>
        </section>

        <div className="flex flex-col gap-6">
          {wood ? (
            <section
              data-testid="panel-summary"
              className="flex flex-col gap-1 rounded-xl border border-line bg-inset px-4 py-3"
            >
              <h2 className="text-sm font-semibold text-fg-dim">{t("fields.panel")}</h2>
              {linked ? (
                <>
                  <p className="text-base font-semibold text-fg">{linked.name}</p>
                  {linked.targetThickness !== null ? (
                    <p className="font-mono text-sm text-fg">
                      {t("panel.target", {
                        value: format.number(linked.targetThickness, { maximumFractionDigits: 2 }),
                      })}
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="text-sm text-fg-dim">{t("panel.none")}</p>
              )}
              <Link
                href="/wood-properties"
                className="w-fit text-sm font-medium text-amber-ink underline underline-offset-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-focus"
              >
                {t("panel.open")}
              </Link>
            </section>
          ) : null}
          <PartPhotos
            partId={part.id}
            partName={saved.name}
            photos={photos}
            onPhotosChange={photosChanged}
          />
          {trim ? (
            <section
              aria-labelledby="part-motif-title"
              data-testid="part-motif"
              className="flex flex-col gap-2 rounded-xl border border-line bg-inset px-4 py-3"
            >
              <h2 id="part-motif-title" className="text-sm font-semibold text-fg-dim">
                {t("motif.section")}
              </h2>
              <p className="text-base font-semibold text-fg" data-testid="motif-state">
                {motif ? t("motif.prepared") : t("motif.notPrepared")}
              </p>
              <p className="text-sm text-fg-dim">
                {photoList.some((photo) => photo.url)
                  ? t(`motif.hint.${trim}`)
                  : t("motif.needsPhoto")}
              </p>
              <Button
                variant="secondary"
                icon={<Box className="size-4" />}
                className="w-fit"
                disabled={!photoList.some((photo) => photo.url)}
                onClick={() => setMotifOpen(true)}
              >
                {t("motif.prepare")}
              </Button>
              <MotifDialog
                open={motifOpen}
                onOpenChange={setMotifOpen}
                kind={trim}
                photos={photoList}
                motif={motif}
                onSave={(next) => storeMotif(next)}
                onRemove={() => storeMotif(null)}
              />
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
