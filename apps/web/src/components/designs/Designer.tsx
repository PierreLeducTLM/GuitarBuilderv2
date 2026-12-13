"use client";

import type { Tables } from "@gb/db";
import {
  BODY_SHAPES,
  type BodyShapeId,
  BRIDGE_SIZE,
  type BridgeShape,
  type BridgeTraceResult,
  type Design,
  type DesignCurve,
  type DesignField,
  type DesignShape,
  type DesignValues,
  warnings as designWarnings,
  type HeadstockShape,
  type HeadstockTraceResult,
  LIMITS,
  type NeckDetails,
  PICKGUARD_HOME,
  type PickguardMotif,
  type PickguardPosition,
  type RosetteMotif,
  scalePositions,
  type TraceResult,
  type TrimSlot,
  trimWarnings,
  validateDesign,
  withinLimit,
} from "@gb/geometry";
import {
  Button,
  Chip,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  useToast,
} from "@gb/ui";
import { Copy, MoreHorizontal, PencilLine, Printer, Save, Trash2 } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useConfirm, usePrompt } from "@/components/DialogProvider";
import { useNavigationGuard } from "@/components/shell/NavigationGuard";
import { PageBar } from "@/components/shell/PageBar";
import {
  curveJson,
  DESIGN_COLUMNS,
  designInsert,
  neckColumns,
  rowToDesign,
  sameNeckDetails,
  sameShapes,
  sameTrim,
  sameWoods,
  shapeColumns,
  trimColumns,
  valueColumns,
  woodColumns,
} from "@/lib/designs/columns";
import {
  fieldErrors,
  type DesignInputs as Inputs,
  inputsFromValues,
  parseEntry,
  parseInputs,
  sameValues,
} from "@/lib/designs/form";
import type { ModelTrim, WoodChoice, WoodChoices } from "@/lib/designs/model3d/woods";
import { type NeckInputs, neckInputsOf, neckInvalid, neckOf } from "@/lib/designs/neck-form";
import type {
  PartShapes,
  StoredDesign,
  DesignTrim as Trim,
  DesignWoods as Woods,
} from "@/lib/designs/types";
import type { TrimPart, WoodPart } from "@/lib/parts/types";
import { createClient } from "@/lib/supabase/client";
import { DesignInputs } from "./DesignInputs";
import { DesignReadouts, DesignWarnings, FretTable } from "./DesignNumbers";
import {
  DesignTrim,
  NO_PICKGUARD,
  POSITION_FIELDS,
  POSITION_LIMITS,
  type PositionField,
  type PositionInputs,
} from "./DesignTrim";
import { DesignWoods } from "./DesignWoods";
import { ModelView } from "./ModelView";
import { HeelFields, VeneerFields } from "./NeckDetailsFields";
import { PlanDrawing } from "./PlanDrawing";
import { TraceDialog } from "./TraceDialog";
import { useDesignView, ViewSwitch } from "./ViewSwitch";

const LIBRARY = "/designs";

type DesignRow = Tables<"guitar_designs">;

/** What "Save" stores: the shape, its curve, the values, the woods and the part shapes. */
interface Saved {
  bodyShape: DesignShape;
  curve: DesignCurve;
  values: DesignValues;
  woods: Woods;
  trim: Trim;
  shapes: PartShapes;
  neck: NeckDetails;
}

const NO_PARTS: readonly WoodPart[] = [];
const NO_TRIM_PARTS: readonly TrimPart[] = [];

const positionInputsOf = (position: PickguardPosition): PositionInputs => ({
  across: String(position.across),
  along: String(position.along),
  rotation: String(position.rotation),
});

/** A chosen part's marks and photo, when it is prepared for the 3D model (design-trim). */
function preparedTrim<K extends TrimSlot>(
  parts: readonly TrimPart[],
  id: string | null,
  kind: K,
): { motif: K extends "rosette" ? RosetteMotif : PickguardMotif; photo: string } | null {
  const part = id ? parts.find((p) => p.id === id) : undefined;
  if (!part?.motif || !part.photoUrl || part.motif.kind !== kind) return null;
  return {
    motif: part.motif as K extends "rosette" ? RosetteMotif : PickguardMotif,
    photo: part.photoUrl,
  };
}

const sameCurve = (a: DesignCurve, b: DesignCurve) => JSON.stringify(a) === JSON.stringify(b);

export interface DesignerProps {
  design: StoredDesign;
  /** An administrator viewing another user's design (Administrator Access to Designs). */
  readOnly: boolean;
  /** The owner's wood parts, offered in the Woods group (design-woods). */
  parts?: readonly WoodPart[];
  /** The owner's Rosette and Pickguard parts, offered in their group (design-trim). */
  trimParts?: readonly TrimPart[];
}

/**
 * guitar-design: Designer Page. Holds the inputs as typed strings and the last stored
 * values; every valid change redraws the plan and recomputes the numbers at once.
 */
export function Designer({
  design,
  readOnly,
  parts = NO_PARTS,
  trimParts = NO_TRIM_PARTS,
}: DesignerProps) {
  const t = useTranslations("designs");
  const tNav = useTranslations("nav");
  const tDialog = useTranslations("dialog");
  const router = useRouter();
  const confirm = useConfirm();
  const prompt = usePrompt();
  const toast = useToast();
  const readoutsId = useId();
  const [view, setView] = useDesignView();

  const [name, setName] = useState(design.name);
  const [saved, setSaved] = useState<Saved>({
    bodyShape: design.bodyShape,
    curve: design.curve,
    values: design.values,
    woods: design.woods,
    trim: design.trim,
    shapes: design.shapes,
    neck: design.neck,
  });
  const [woods, setWoods] = useState<Woods>(design.woods);
  const [trimSlots, setTrimSlots] = useState<Readonly<Record<TrimSlot, string | null>>>({
    rosette: design.trim.rosette,
    pickguard: design.trim.pickguard,
  });
  const [noPickguard, setNoPickguard] = useState(design.trim.noPickguard);
  // design-woods: Back Centre Strip.
  const [noBackStrip, setNoBackStrip] = useState(design.trim.noBackStrip);
  const [positionInputs, setPositionInputs] = useState<PositionInputs>(() =>
    positionInputsOf(design.trim.position),
  );
  const lastPosition = useRef<PickguardPosition>(design.trim.position);
  const [shapes, setShapes] = useState<PartShapes>(design.shapes);
  // The heel, volute and veneers (neck-details): the sizes as typed, and the last valid details.
  const [neckInputs, setNeckInputs] = useState<NeckInputs>(() => neckInputsOf(design.neck));
  const lastNeck = useRef<NeckDetails>(design.neck);
  const [inputs, setInputs] = useState<Inputs>(() => inputsFromValues(design.values));
  const [bodyShape, setBodyShape] = useState<DesignShape>(design.bodyShape);
  const [curve, setCurve] = useState<DesignCurve>(design.curve);
  const [busy, setBusy] = useState<null | "save" | "rename" | "duplicate" | "delete">(null);
  // Guards against a second request before React re-renders the disabled control.
  const running = useRef(false);
  // The last valid body length, from which a new length scales the positions.
  const lastLength = useRef(design.values.bodyLength);
  const [traceOpen, setTraceOpen] = useState<null | "body" | "headstock" | "bridge">(null);

  const validation = useMemo(() => validateDesign(parseInputs(inputs)), [inputs]);
  const errors = useMemo(() => fieldErrors(validation.errors), [validation]);
  // Memoized, so the 3D view rebuilds only when the valid design changes.
  const current: Design | null = useMemo(
    () =>
      validation.valid
        ? { ...validation.values, guitarType: design.guitarType, curve, ...shapes }
        : null,
    [validation, design.guitarType, curve, shapes],
  );
  const lastValid = useRef<Design>({
    ...design.values,
    guitarType: design.guitarType,
    curve: design.curve,
    ...design.shapes,
  });
  if (current) lastValid.current = current;
  const shown = lastValid.current;

  const neckErrors = useMemo(() => neckInvalid(neckInputs), [neckInputs]);
  const nextNeck = neckOf(neckInputs, lastNeck.current);
  if (!sameNeckDetails(nextNeck, lastNeck.current)) lastNeck.current = nextNeck;
  const neck = lastNeck.current;
  // Only the 3D model shows the neck details.
  const shownModel = useMemo(() => ({ ...shown, neckDetails: neck }), [shown, neck]);

  // The rosette and pickguard (design-trim): the position as typed, and its last valid value.
  const positionInvalid = useMemo(
    () =>
      new Set(
        POSITION_FIELDS.filter(
          (field) => !withinLimit(parseEntry(positionInputs[field]), POSITION_LIMITS[field]),
        ),
      ),
    [positionInputs],
  );
  if (positionInvalid.size === 0) {
    const next = {
      across: Number(parseEntry(positionInputs.across)),
      along: Number(parseEntry(positionInputs.along)),
      rotation: Number(parseEntry(positionInputs.rotation)),
    };
    const last = lastPosition.current;
    if (
      next.across !== last.across ||
      next.along !== last.along ||
      next.rotation !== last.rotation
    ) {
      lastPosition.current = next;
    }
  }
  const position = lastPosition.current;
  const trim: Trim = useMemo(
    () => ({
      rosette: trimSlots.rosette,
      pickguard: noPickguard ? null : trimSlots.pickguard,
      position,
      noPickguard,
      noBackStrip,
    }),
    [trimSlots, position, noPickguard, noBackStrip],
  );
  const modelTrim: ModelTrim = useMemo(
    () => ({
      rosette: preparedTrim(trimParts, trimSlots.rosette, "rosette"),
      pickguard: noPickguard ? null : preparedTrim(trimParts, trimSlots.pickguard, "pickguard"),
      position,
      noPickguard,
      noBackStrip,
    }),
    [trimParts, trimSlots, position, noPickguard, noBackStrip],
  );
  // A read-only view shows no part photos, but does show a design without a pickguard or
  // without a back strip.
  const readOnlyTrim: ModelTrim = useMemo(
    () => ({
      rosette: null,
      pickguard: null,
      position: PICKGUARD_HOME,
      noPickguard: design.trim.noPickguard,
      noBackStrip: design.trim.noBackStrip,
    }),
    [design.trim.noPickguard, design.trim.noBackStrip],
  );
  // The position is offered, and checked, only with a prepared pickguard.
  const positionBlocks = modelTrim.pickguard !== null && positionInvalid.size > 0;

  const shownWarnings = useMemo(() => designWarnings(shown), [shown]);
  const allWarnings = useMemo(
    () =>
      readOnly
        ? shownWarnings
        : [
            ...shownWarnings,
            ...trimWarnings(shown, {
              rosette: modelTrim.rosette?.motif ?? null,
              pickguard: modelTrim.pickguard?.motif ?? null,
              position: modelTrim.position,
              noPickguard,
            }),
          ],
    [readOnly, shown, shownWarnings, modelTrim, noPickguard],
  );

  const dirty =
    !readOnly &&
    (bodyShape !== saved.bodyShape ||
      !sameCurve(curve, saved.curve) ||
      !sameValues(inputs, saved.values) ||
      !sameWoods(woods, saved.woods) ||
      !sameTrim(trim, saved.trim) ||
      positionBlocks ||
      !sameShapes(shapes, saved.shapes) ||
      !sameNeckDetails(neck, saved.neck) ||
      neckErrors.size > 0);

  // The species, pieces and photo of each chosen part, for the 3D view (Woods on the
  // Model, Part Photos on the Model).
  const modelWoods = useMemo(() => {
    const choices: Record<string, WoodChoice> = {};
    for (const part of parts) {
      if (woods[part.category] === part.id) {
        choices[part.category] = {
          species: part.species,
          pieces: part.pieces,
          photo: part.photoUrl,
        };
      }
    }
    return choices as WoodChoices;
  }, [parts, woods]);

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

  /** Resolves true when there is nothing to lose, or the user chose "Discard". */
  async function mayLeave(): Promise<boolean> {
    if (!dirty) return true;
    return confirm({
      title: t("discard.title"),
      message: t("discard.message"),
      confirmLabel: t("discard.confirm"),
      cancelLabel: t("discard.cancel"),
    });
  }

  // The page bar's return control and the shell's navigation ask first (Unsaved Changes).
  useNavigationGuard((href) => {
    if (!dirty) return false;
    void mayLeave().then((leave) => {
      if (leave) router.push(href as Route);
    });
    return true;
  });

  function change(field: DesignField, value: string) {
    setInputs((before) => {
      const next = { ...before, [field]: value };
      if (field !== "bodyLength") return next;
      // Body Length Keeps Proportions: positions follow a valid new length.
      const length = parseEntry(value);
      if (!withinLimit(length, LIMITS.bodyLength) || length === lastLength.current) return next;
      const upper = parseEntry(before.upperBoutPosition);
      const waist = parseEntry(before.waistPosition);
      const lower = parseEntry(before.lowerBoutPosition);
      const from = lastLength.current;
      lastLength.current = length;
      if (upper === null || waist === null || lower === null) return next;
      const scaled = scalePositions(
        { upperBoutPosition: upper, waistPosition: waist, lowerBoutPosition: lower },
        from,
        length,
      );
      return {
        ...next,
        upperBoutPosition: String(scaled.upperBoutPosition),
        waistPosition: String(scaled.waistPosition),
        lowerBoutPosition: String(scaled.lowerBoutPosition),
      };
    });
  }

  /** Using a Trace: the traced shape, curve, body length, widths and positions (sketch-tracing). */
  function applyTrace(result: TraceResult) {
    setTraceOpen(null);
    setBodyShape("traced");
    setCurve(result.curve);
    lastLength.current = result.body.bodyLength;
    setInputs((before) => {
      const next = { ...before };
      for (const [field, value] of Object.entries(result.body)) {
        next[field as keyof typeof result.body] = String(value);
      }
      return next;
    });
  }

  /**
   * Tracing a Headstock: the traced outline, with the width and length it was traced at
   * (sketch-tracing).
   */
  function applyHeadstockTrace(result: HeadstockTraceResult) {
    setTraceOpen(null);
    setShapes((before) => ({
      ...before,
      headstockShape: "traced",
      headstockOutline: result.outline,
    }));
    setInputs((before) => ({
      ...before,
      headstockLength: String(result.length),
      headstockWidth: String(result.width),
    }));
  }

  /** Bridge and Headstock Inputs: leaving a traced headstock asks first, as it drops the outline. */
  async function changeHeadstockShape(shape: Exclude<HeadstockShape, "traced">) {
    if (shape === shapes.headstockShape) return;
    if (shapes.headstockShape === "traced") {
      const confirmed = await confirm({
        title: t("headstockChange.title"),
        message: t("headstockChange.message"),
        confirmLabel: t("headstockChange.confirm"),
        cancelLabel: tDialog("cancel"),
      });
      if (!confirmed) return;
    }
    setShapes((before) => ({ ...before, headstockShape: shape, headstockOutline: null }));
  }

  /** Tracing a Bridge: the traced outline, with its width and depth (traced-bridge). */
  function applyBridgeTrace(result: BridgeTraceResult) {
    setTraceOpen(null);
    setShapes((before) => ({ ...before, bridgeShape: "traced", bridgeOutline: result.outline }));
  }

  /** Bridge and Headstock Inputs: leaving a traced bridge asks first, as it drops the outline. */
  async function changeBridgeShape(shape: Exclude<BridgeShape, "traced">) {
    if (shape === shapes.bridgeShape) return;
    if (shapes.bridgeShape === "traced") {
      const confirmed = await confirm({
        title: t("bridgeChange.title"),
        message: t("bridgeChange.message"),
        confirmLabel: t("bridgeChange.confirm"),
        cancelLabel: tDialog("cancel"),
      });
      if (!confirmed) return;
    }
    setShapes((before) => ({ ...before, bridgeShape: shape, bridgeOutline: null }));
  }

  /** Changing the Body Shape: the shape's body, positions, soundhole and curve. */
  async function changeShape(shape: BodyShapeId) {
    if (shape === bodyShape) return;
    const confirmed = await confirm({
      title: t("shapeChange.title"),
      message: t("shapeChange.message"),
      confirmLabel: t("shapeChange.confirm"),
      cancelLabel: tDialog("cancel"),
    });
    if (!confirmed) return;
    const builtIn = BODY_SHAPES[shape];
    setBodyShape(shape);
    setCurve(builtIn.curve);
    lastLength.current = builtIn.body.bodyLength;
    setInputs((before) => {
      const next = { ...before };
      for (const [field, value] of Object.entries(builtIn.body)) {
        next[field as keyof typeof builtIn.body] = String(value);
      }
      return next;
    });
  }

  async function run<T>(
    kind: NonNullable<typeof busy>,
    action: () => Promise<T>,
  ): Promise<T | null> {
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

  /** Saving a Design: the shape, curve and values, by id. Zero rows is a failure. */
  async function save() {
    if (!validation.valid || !dirty) return;
    const { values } = validation;
    if (positionBlocks || neckErrors.size > 0) return;
    const snapshot: Saved = { bodyShape, curve, values, woods, trim, shapes, neck };
    const ok = await run("save", async () => {
      const { data, error } = await createClient()
        .from("guitar_designs")
        .update({
          body_shape: bodyShape,
          curve: curveJson(curve),
          ...shapeColumns(shapes),
          ...valueColumns(values),
          ...woodColumns(woods),
          ...trimColumns(trim),
          ...neckColumns(neck),
        })
        .eq("id", design.id)
        .select("id");
      return !error && (data?.length ?? 0) === 1;
    });
    if (ok === null) return;
    if (ok) {
      setSaved(snapshot);
      // A position left out of range while hidden shows what was saved.
      if (positionInvalid.size > 0) setPositionInputs(positionInputsOf(trim.position));
      toast.show({ type: "success", message: t("detail.saved") });
    } else {
      toast.show({ type: "error", message: t("detail.saveFailed") });
    }
  }

  /** Rename: stores the new name at once, without saving other changes. */
  async function rename() {
    const next = await prompt({
      title: t("rename.title"),
      inputLabel: t("rename.label"),
      initialValue: name,
    });
    if (next === null || next === "" || next === name) return;
    const ok = await run("rename", async () => {
      const { data, error } = await createClient()
        .from("guitar_designs")
        .update({ name: next })
        .eq("id", design.id)
        .select("id");
      return !error && (data?.length ?? 0) === 1;
    });
    if (ok === null) return;
    if (ok) {
      setName(next);
      router.refresh();
    } else {
      toast.show({ type: "error", message: t("rename.failed") });
    }
  }

  /** design-outputs: Leaving the Designer to Print. The print page shows the stored design. */
  async function openPrint() {
    if (await mayLeave()) router.push(`${LIBRARY}/${design.id}/print` as Route);
  }

  /** Duplicate: a copy of the stored design, named "<name> (copy)", then open it. */
  async function duplicate() {
    if (!(await mayLeave())) return;
    const id = await run("duplicate", async () => {
      const supabase = createClient();
      const { data: row, error } = await supabase
        .from("guitar_designs")
        .select(DESIGN_COLUMNS)
        .eq("id", design.id)
        .single();
      const stored = !error && row ? rowToDesign(row as unknown as DesignRow) : null;
      if (!stored) return false;
      const { data, error: insertError } = await supabase
        .from("guitar_designs")
        .insert(designInsert({ ...stored, name: t("duplicate.name", { name: stored.name }) }))
        .select("id")
        .single();
      return insertError || !data ? false : data.id;
    });
    if (id === null) return;
    if (id) router.push(`${LIBRARY}/${id}` as Route);
    else toast.show({ type: "error", message: t("duplicate.failed") });
  }

  /** Delete Design, after the confirmation; back to the library. */
  async function remove() {
    const confirmed = await confirm({
      title: t("deleteDialog.title"),
      message: t("deleteDialog.message"),
      confirmLabel: t("deleteDialog.confirm"),
      cancelLabel: tDialog("cancel"),
      variant: "danger",
    });
    if (!confirmed) return;
    const ok = await run("delete", async () => {
      const { data, error } = await createClient()
        .from("guitar_designs")
        .delete()
        .eq("id", design.id)
        .select("id");
      return !error && (data?.length ?? 0) === 1;
    });
    if (ok === null) return;
    if (ok) {
      router.replace(LIBRARY);
      router.refresh();
    } else {
      toast.show({ type: "error", message: t("deleteDialog.failed") });
    }
  }

  const canSave =
    dirty && validation.valid && !positionBlocks && neckErrors.size === 0 && busy === null;

  function changeNeck(patch: Partial<NeckInputs>) {
    setNeckInputs((before) => {
      const next = { ...before, ...patch };
      // Turning the volute off hides its length: an entry out of range goes back to the last.
      if (patch.volute === false && neckInvalid({ ...next, volute: true }).has("voluteLength")) {
        return { ...next, voluteLength: String(lastNeck.current.voluteLength) };
      }
      return next;
    });
  }
  const neckFields = {
    inputs: neckInputs,
    invalid: neckErrors,
    readOnly,
    onChange: changeNeck,
  };

  return (
    <div className="flex flex-col gap-6">
      <PageBar
        title={name}
        back={{ href: LIBRARY, label: tNav("designs") }}
        actions={
          readOnly ? (
            <Menu>
              <MenuTrigger asChild>
                <IconButton label={t("detail.more")}>
                  <MoreHorizontal className="size-5" />
                </IconButton>
              </MenuTrigger>
              <MenuContent>
                <MenuItem onSelect={() => void openPrint()}>
                  <Printer aria-hidden="true" className="size-4 text-fg-dim" />
                  {t("detail.print")}
                </MenuItem>
              </MenuContent>
            </Menu>
          ) : (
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
                  <MenuItem disabled={busy !== null} onSelect={() => void rename()}>
                    <PencilLine aria-hidden="true" className="size-4 text-fg-dim" />
                    {t("detail.rename")}
                  </MenuItem>
                  <MenuItem disabled={busy !== null} onSelect={() => void duplicate()}>
                    <Copy aria-hidden="true" className="size-4 text-fg-dim" />
                    {t("detail.duplicate")}
                  </MenuItem>
                  <MenuItem disabled={busy !== null} onSelect={() => void openPrint()}>
                    <Printer aria-hidden="true" className="size-4 text-fg-dim" />
                    {t("detail.print")}
                  </MenuItem>
                  <MenuItem
                    disabled={busy !== null}
                    onSelect={() => void remove()}
                    className="mt-1 border-t border-line text-danger-ink data-[highlighted]:bg-danger-soft"
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                    {t("detail.delete")}
                  </MenuItem>
                </MenuContent>
              </Menu>
            </>
          )
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <Chip>{t(`guitarType.${design.guitarType}`)}</Chip>
          <Chip>{t(`shape.${bodyShape}`)}</Chip>
          {dirty ? (
            <Chip tone="signal" data-testid="unsaved">
              {t("detail.unsaved")}
            </Chip>
          ) : null}
        </div>
      </PageBar>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-3 lg:col-start-2 lg:row-start-1">
          <ViewSwitch value={view} onChange={setView} />
          {view === "3d" ? (
            <ModelView
              name={name}
              design={shownModel}
              stale={!current}
              woods={readOnly ? undefined : modelWoods}
              trim={readOnly ? readOnlyTrim : modelTrim}
              describedBy={readoutsId}
            />
          ) : (
            <PlanDrawing
              name={name}
              design={shown}
              warnings={shownWarnings}
              stale={!current}
              describedBy={readoutsId}
            />
          )}
        </div>
        <section
          aria-label={t("detail.inputs")}
          className="lg:col-start-1 lg:row-span-3 lg:row-start-1"
        >
          <DesignInputs
            inputs={inputs}
            errors={errors}
            bodyShape={bodyShape}
            readOnly={readOnly}
            onChange={change}
            onShapeChange={(shape) => void changeShape(shape)}
            onTrace={readOnly ? undefined : () => setTraceOpen("body")}
            shapes={shapes}
            onHeadstockShapeChange={(shape) => void changeHeadstockShape(shape)}
            onBridgeShapeChange={(shape) => void changeBridgeShape(shape)}
            onTraceHeadstock={readOnly ? undefined : () => setTraceOpen("headstock")}
            onTraceBridge={readOnly ? undefined : () => setTraceOpen("bridge")}
            extras={{
              neck: <HeelFields {...neckFields} />,
              headstock: <VeneerFields {...neckFields} />,
            }}
          />
          {readOnly ? null : (
            <>
              <TraceDialog
                open={traceOpen === "body"}
                onOpenChange={(open) => setTraceOpen(open ? "body" : null)}
                bodyLength={
                  withinLimit(parseEntry(inputs.bodyLength), LIMITS.bodyLength)
                    ? Number(parseEntry(inputs.bodyLength))
                    : design.values.bodyLength
                }
                onUse={applyTrace}
              />
              <TraceDialog
                target="headstock"
                open={traceOpen === "headstock"}
                onOpenChange={(open) => setTraceOpen(open ? "headstock" : null)}
                headstockLength={
                  withinLimit(parseEntry(inputs.headstockLength), LIMITS.headstockLength)
                    ? Number(parseEntry(inputs.headstockLength))
                    : design.values.headstockLength
                }
                onUse={applyHeadstockTrace}
              />
              <TraceDialog
                target="bridge"
                open={traceOpen === "bridge"}
                onOpenChange={(open) => setTraceOpen(open ? "bridge" : null)}
                bridgeWidth={shapes.bridgeOutline?.width ?? BRIDGE_SIZE[design.guitarType].width}
                onUse={applyBridgeTrace}
              />
            </>
          )}
          {readOnly ? null : (
            <div className="mt-3">
              <DesignWoods
                design={shown}
                woods={woods}
                parts={parts}
                onChange={(slot, partId) => setWoods((before) => ({ ...before, [slot]: partId }))}
                backStrip={!noBackStrip}
                onBackStrip={(on) => setNoBackStrip(!on)}
              />
            </div>
          )}
          {readOnly ? null : (
            <div className="mt-3">
              <DesignTrim
                chosen={trimSlots}
                noPickguard={noPickguard}
                parts={trimParts}
                position={positionInputs}
                invalid={positionInvalid}
                onChange={(slot, partId) => {
                  if (slot === "pickguard") setNoPickguard(partId === NO_PICKGUARD);
                  const id = partId === NO_PICKGUARD ? null : partId;
                  setTrimSlots((before) => ({ ...before, [slot]: id }));
                }}
                onPosition={(field: PositionField, value) =>
                  setPositionInputs((before) => ({ ...before, [field]: value }))
                }
              />
            </div>
          )}
        </section>
        <div className="flex flex-col gap-4 lg:col-start-2">
          <DesignWarnings warnings={allWarnings} />
          <DesignReadouts design={shown} id={readoutsId} />
        </div>
        <div className="lg:col-start-2">
          <FretTable design={shown} />
        </div>
      </div>
    </div>
  );
}
