"use client";

import { bodyAcoustics, roundHalfAway } from "@gb/geometry";
import { Button, Chip, DialogFrame, Panel, SelectField, useToast } from "@gb/ui";
import { Calculator, PencilRuler } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { GuardedLink as Link } from "@/components/shell/NavigationGuard";
import { storedToDesign } from "@/lib/designs/design";
import { createClient } from "@/lib/supabase/client";
import { useBuild } from "./BuildProvider";

const one = { minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;

/** Sets or clears the build's design; resolves false when the server refuses. */
async function saveLink(buildId: string, designId: string | null): Promise<boolean> {
  const { data, error } = await createClient()
    .from("builds")
    .update({ design_id: designId })
    .eq("id", buildId)
    .select("id");
  return !error && Boolean(data) && (data?.length ?? 0) > 0;
}

/**
 * guitar-builds: Build Design. The linked design with its figures, the way to the wood
 * calculator, and for the owner the choice of design. The layout reloads the design
 * after a change (`router.refresh`).
 */
export function DesignSection() {
  const t = useTranslations("builds");
  const tDesigns = useTranslations("designs");
  const format = useFormatter();
  const router = useRouter();
  const toast = useToast();
  const { build, canEdit, design, variant } = useBuild();
  const [choosing, setChoosing] = useState(false);
  const [pending, setPending] = useState(false);
  const titleId = useId();

  async function unlink() {
    setPending(true);
    const saved = await saveLink(build.id, null);
    setPending(false);
    if (!saved) toast.show({ type: "error", message: t("design.saveFailed") });
    else router.refresh();
  }

  const mm = (value: number) => t("design.mm", { value: format.number(value, one) });
  const linked = design && build.designId === design.id ? design : null;
  const figures = linked ? figuresOf(linked) : null;

  return (
    <Panel as="section" aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className="text-xl font-semibold text-fg">
          {t("design.title")}
        </h2>
        {canEdit ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setChoosing(true)}>
              {linked ? t("design.change") : t("design.choose")}
            </Button>
            {linked ? (
              <Button variant="ghost" disabled={pending} onClick={() => void unlink()}>
                {t("design.unlink")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      {linked && figures ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/designs/${linked.id}` as Route}
              className="inline-flex min-h-11 items-center gap-2 text-lg font-semibold text-amber-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <PencilRuler aria-hidden="true" className="size-5" />
              {linked.name}
            </Link>
            <Chip>{tDesigns(`guitarType.${linked.guitarType}`)}</Chip>
            <Chip>{tDesigns(`shape.${linked.bodyShape}`)}</Chip>
          </div>
          {variant.guitarType && variant.guitarType !== linked.guitarType ? (
            <p className="text-sm text-amber-ink" role="note">
              {t("design.mismatch", { design: linked.guitarType, build: variant.guitarType })}
            </p>
          ) : null}
          <dl
            aria-label={t("design.figures")}
            className="grid gap-x-6 gap-y-1 text-[0.9375rem] sm:grid-cols-2"
          >
            {(
              [
                ["scaleLength", mm(figures.scaleLength)],
                ["bodyLength", mm(figures.bodyLength)],
                ["lowerBoutWidth", mm(figures.lowerBoutWidth)],
                ["airVolume", t("design.litres", { value: format.number(figures.airVolume, one) })],
                [
                  "soundholeArea",
                  t("design.cm2", { value: format.number(figures.soundholeArea, one) }),
                ],
              ] as const
            ).map(([key, value]) => (
              <div key={key} className="flex justify-between gap-3 border-b border-line py-1.5">
                <dt className="text-fg-dim">{t(`design.${key}`)}</dt>
                <dd className="font-mono font-bold whitespace-nowrap text-fg" data-figure={key}>
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <Link
            href={`/wood-properties?design=${linked.id}` as Route}
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-xl border border-line px-4 font-semibold text-fg hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <Calculator aria-hidden="true" className="size-4" />
            {t("design.open")}
          </Link>
        </>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="font-semibold text-fg">{t("design.none")}</p>
          {canEdit ? <p className="text-sm text-fg-dim">{t("design.noneHint")}</p> : null}
        </div>
      )}
      {choosing ? (
        <ChooseDesignDialog
          buildId={build.id}
          ownerId={build.ownerId}
          current={build.designId}
          onClose={() => setChoosing(false)}
          onSaved={() => {
            setChoosing(false);
            router.refresh();
          }}
        />
      ) : null}
    </Panel>
  );
}

/** The figures shown for a design, rounded half away from zero to 1 decimal. */
function figuresOf(stored: Parameters<typeof storedToDesign>[0]) {
  const design = storedToDesign(stored);
  const acoustics = bodyAcoustics(design);
  const r = (value: number) => roundHalfAway(value, 1);
  return {
    scaleLength: r(design.scaleLength),
    bodyLength: r(design.bodyLength),
    lowerBoutWidth: r(design.lowerBoutWidth),
    airVolume: r(acoustics.airVolume),
    soundholeArea: r(acoustics.soundholeArea),
  };
}

interface Choice {
  id: string;
  name: string;
}

function ChooseDesignDialog({
  buildId,
  ownerId,
  current,
  onClose,
  onSaved,
}: {
  buildId: string;
  ownerId: string;
  current: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("builds.design");
  const tDialog = useTranslations("dialog");
  const toast = useToast();
  const [choices, setChoices] = useState<Choice[] | "loading" | "failed">("loading");
  const [chosen, setChosen] = useState(current ?? "");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let live = true;
    void createClient()
      .from("guitar_designs")
      .select("id, name")
      .eq("owner_id", ownerId)
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (!live) return;
        if (error || !data) return setChoices("failed");
        setChoices(data);
        setChosen((value) => value || data[0]?.id || "");
      });
    return () => {
      live = false;
    };
  }, [ownerId]);

  async function save() {
    if (!chosen) return;
    setPending(true);
    const saved = await saveLink(buildId, chosen);
    setPending(false);
    if (!saved) {
      toast.show({ type: "error", message: t("saveFailed") });
      return;
    }
    onSaved();
  }

  const ready = Array.isArray(choices) && choices.length > 0;
  return (
    <DialogFrame
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      title={t("dialogTitle")}
      closeLabel={tDialog("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tDialog("cancel")}
          </Button>
          <Button onClick={() => void save()} disabled={pending || !ready || !chosen}>
            {tDialog("save")}
          </Button>
        </>
      }
    >
      {choices === "loading" ? (
        <p role="status" className="text-fg-dim">
          {t("loading")}
        </p>
      ) : choices === "failed" ? (
        <p role="alert" className="text-danger-ink">
          {t("loadFailed")}
        </p>
      ) : choices.length === 0 ? (
        <p className="text-fg-dim">{t("empty")}</p>
      ) : (
        <SelectField
          label={t("field")}
          value={chosen}
          onChange={(event) => setChosen(event.target.value)}
        >
          {choices.map((choice) => (
            <option key={choice.id} value={choice.id}>
              {choice.name}
            </option>
          ))}
        </SelectField>
      )}
    </DialogFrame>
  );
}
