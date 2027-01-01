"use client";

import { type Json, SUMMARY_LIMITS, type SummaryCards, type SummaryFigureCard } from "@gb/db";
import { Button, cx, Field, IconButton, Panel, TextField, useToast } from "@gb/ui";
import { Check, ChevronDown, ChevronUp, Copy, Download, Save, Share2, Trash2 } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { useBuild } from "@/components/builds/BuildProvider";
import { useConfirm } from "@/components/DialogProvider";
import { fileName, saveFile } from "@/components/designs/print/download";
import { useNavigationGuard } from "@/components/shell/NavigationGuard";
import { rowToSummary, SUMMARY_COLUMNS } from "@/lib/summary/stored";
import type { StoredSummary } from "@/lib/summary/types";
import { createClient } from "@/lib/supabase/client";
import { type Picture, usePictures } from "./usePictures";

const PNG = "image/png";
const COPIED_MS = 2000;
/** Some browsers keep only the last of several downloads started at once. */
const DOWNLOAD_GAP_MS = 300;

async function downloadAll(files: readonly File[]) {
  for (const [index, file] of files.entries()) {
    if (index > 0) await new Promise((resolve) => setTimeout(resolve, DOWNLOAD_GAP_MS));
    saveFile(file, file.name, PNG);
  }
}

const TEXTAREA =
  "w-full resize-y rounded-xl border border-line bg-panel px-3.5 py-2.5 text-base text-fg outline-none focus:border-amber focus:shadow-[0_0_0_3px_var(--gb-glow-amber)] disabled:opacity-55";

type Draft = Pick<StoredSummary, "workshop" | "post" | "cards">;
const toDraft = ({ workshop, post, cards }: Draft): Draft => ({ workshop, post, cards });

async function save(buildId: string, draft: Draft): Promise<StoredSummary | null> {
  const { data, error } = await createClient()
    .from("build_summaries")
    .update({
      workshop: draft.workshop.trim(),
      post: draft.post,
      cards: draft.cards as unknown as NonNullable<Json>,
    })
    .eq("build_id", buildId)
    .select(SUMMARY_COLUMNS);
  const row = error ? undefined : data?.[0];
  return row ? rowToSummary(row) : null;
}

/**
 * The cards of a stored summary with their pictures (build-summary-cards: Editing a
 * Summary, Card Pictures, Saving the Pictures). An administrator sees them without the
 * controls that change them.
 */
export function SummaryEditor({
  summary,
  busy,
  onSaved,
}: {
  summary: StoredSummary;
  /** While a new summary is being written. */
  busy: boolean;
  onSaved: (summary: StoredSummary) => void;
}) {
  const t = useTranslations("summary");
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const { build, canEdit } = useBuild();
  const [draft, setDraft] = useState<Draft>(() => toDraft(summary));
  const [saving, setSaving] = useState(false);
  const figures = draft.cards.figures;
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(summary));
  const disabled = saving || busy;

  const count = summary.cards.figures.length + 2;
  const { pictures, retry } = usePictures(build.id, summary.updatedAt, count);
  const files = pictures.flatMap((picture, index) =>
    typeof picture === "object"
      ? [
          new File(
            [picture.blob],
            `${fileName(build.name)}-${String(index + 1).padStart(2, "0")}.png`,
            { type: PNG },
          ),
        ]
      : [],
  );
  const ready = files.length === count;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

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

  const setCards = (change: (cards: SummaryCards) => SummaryCards) =>
    setDraft((before) => ({ ...before, cards: change(before.cards) }));
  const setFigure = (id: string, change: Partial<SummaryFigureCard>) =>
    setCards((cards) => ({
      ...cards,
      figures: cards.figures.map((card) => (card.id === id ? { ...card, ...change } : card)),
    }));

  // Moving or removing a card keeps the keyboard focus near it.
  const list = useRef<HTMLOListElement>(null);
  const focusCard = useRef<string | null>(null);
  useEffect(() => {
    const id = focusCard.current;
    if (!id || figures.length === 0) return;
    focusCard.current = null;
    list.current?.querySelector<HTMLElement>(`[data-card="${CSS.escape(id)}"] h3`)?.focus();
  }, [figures]);

  function move(index: number, by: -1 | 1) {
    const moved = figures[index];
    const other = figures[index + by];
    if (!moved || !other) return;
    focusCard.current = moved.id;
    setCards((cards) => ({
      ...cards,
      figures: cards.figures.map((card, i) =>
        i === index ? other : i === index + by ? moved : card,
      ),
    }));
  }
  function remove(index: number) {
    focusCard.current = (figures[index + 1] ?? figures[index - 1])?.id ?? null;
    setCards((cards) => ({ ...cards, figures: cards.figures.filter((_, i) => i !== index) }));
  }

  async function saveDraft() {
    setSaving(true);
    const saved = await save(build.id, draft).catch(() => null);
    setSaving(false);
    if (!saved) {
      toast.show({ type: "error", message: t("errors.save") });
      return;
    }
    setDraft(toDraft(saved));
    onSaved(saved);
  }

  const canShare = useCanShareFiles();
  async function share() {
    try {
      await navigator.share({ files });
    } catch (error) {
      // Closing the share sheet is not a failure.
      if ((error as Error).name === "AbortError") return;
      toast.show({ type: "error", message: t("errors.share") });
    }
  }
  const outdated = dirty ? t("pictures.saveFirst") : null;
  const noteId = useId();

  /** A card's picture and its own "Download"; `saved` is its position in the stored summary. */
  const picture = (saved: number, number: number, name: string) => (
    <div className="flex flex-col gap-2">
      <CardImage picture={pictures[saved] ?? "loading"} name={name} onRetry={() => retry(saved)} />
      <Button
        variant="secondary"
        icon={<Download className="size-4" />}
        aria-label={t("pictures.downloadCard", { number })}
        aria-describedby={dirty ? noteId : undefined}
        disabled={dirty || typeof pictures[saved] !== "object"}
        onClick={() => {
          const file = files.find((f) =>
            f.name.endsWith(`-${String(saved + 1).padStart(2, "0")}.png`),
          );
          if (file) saveFile(file, file.name, PNG);
        }}
      >
        {t("pictures.download")}
      </Button>
      {dirty ? <p className="text-sm text-fg-dim">{t("edit.pictureOutdated")}</p> : null}
    </div>
  );
  const input = (value: string, max: number, onChange: (value: string) => void) => ({
    value,
    maxLength: max,
    disabled,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  });
  const area = (
    label: string,
    value: string,
    max: number,
    rows: number,
    onChange: (value: string) => void,
  ) => (
    <Field label={label}>
      {(control) => (
        <textarea {...control} {...input(value, max, onChange)} rows={rows} className={TEXTAREA} />
      )}
    </Field>
  );
  const { cover, closing } = draft.cards;
  const stored = summary.cards;
  const last = figures.length + 2;

  return (
    <>
      <Panel className="flex flex-col gap-3">
        {canEdit ? <p className="text-sm text-fg">{t("page.check")}</p> : null}
        <div className="flex flex-wrap gap-2">
          {canShare ? (
            <Button
              icon={<Share2 className="size-4" />}
              disabled={dirty || !ready}
              aria-describedby={dirty ? noteId : undefined}
              onClick={() => void share()}
            >
              {t("pictures.share")}
            </Button>
          ) : null}
          <Button
            variant={canShare ? "secondary" : "primary"}
            icon={<Download className="size-4" />}
            disabled={dirty || !ready}
            aria-describedby={dirty ? noteId : undefined}
            onClick={() => void downloadAll(files)}
          >
            {t("pictures.downloadAll")}
          </Button>
        </div>
        {outdated ? (
          <p id={noteId} className="text-sm text-amber-ink">
            {outdated}
          </p>
        ) : null}
        {canEdit ? (
          <TextField
            label={t("edit.workshop")}
            fieldClassName="max-w-md"
            {...input(draft.workshop, SUMMARY_LIMITS.workshop, (workshop) =>
              setDraft((before) => ({ ...before, workshop })),
            )}
          />
        ) : null}
      </Panel>

      <ol ref={list} className={cx("grid gap-4", !canEdit && "sm:grid-cols-2 xl:grid-cols-3")}>
        <CardPanel
          heading={t("edit.cover")}
          picture={picture(0, 1, t("pictures.cover", { title: stored.cover.title }))}
        >
          {canEdit ? (
            <>
              <TextField
                label={t("edit.title")}
                {...input(cover.title, SUMMARY_LIMITS.title, (title) =>
                  setCards((cards) => ({ ...cards, cover: { ...cards.cover, title } })),
                )}
              />
              {area(t("edit.text"), cover.text, SUMMARY_LIMITS.coverText, 3, (text) =>
                setCards((cards) => ({ ...cards, cover: { ...cards.cover, text } })),
              )}
            </>
          ) : null}
        </CardPanel>
        {figures.map((card, index) => {
          const saved = stored.figures.findIndex(({ id }) => id === card.id);
          const before = stored.figures[saved] ?? card;
          const number = index + 2;
          return (
            <CardPanel
              key={card.id}
              id={card.id}
              heading={t("edit.card", { number })}
              picture={picture(
                saved + 1,
                number,
                t("pictures.card", { figure: before.figure, title: before.title }),
              )}
              actions={
                canEdit ? (
                  <div className="flex gap-1.5">
                    <IconButton
                      label={t("edit.moveUp", { number })}
                      disabled={disabled || index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ChevronUp className="size-5" />
                    </IconButton>
                    <IconButton
                      label={t("edit.moveDown", { number })}
                      disabled={disabled || index === figures.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ChevronDown className="size-5" />
                    </IconButton>
                    <IconButton
                      label={t("edit.remove", { number })}
                      disabled={disabled || figures.length === 1}
                      onClick={() => remove(index)}
                    >
                      <Trash2 className="size-5" />
                    </IconButton>
                  </div>
                ) : null
              }
            >
              {canEdit ? (
                <>
                  <TextField
                    label={t("edit.figure")}
                    mono
                    {...input(card.figure, SUMMARY_LIMITS.figure, (figure) =>
                      setFigure(card.id, { figure }),
                    )}
                  />
                  <TextField
                    label={t("edit.title")}
                    {...input(card.title, SUMMARY_LIMITS.title, (title) =>
                      setFigure(card.id, { title }),
                    )}
                  />
                  {area(t("edit.text"), card.text, SUMMARY_LIMITS.text, 4, (text) =>
                    setFigure(card.id, { text }),
                  )}
                  {area(t("edit.box"), card.box, SUMMARY_LIMITS.box, 3, (box) =>
                    setFigure(card.id, { box }),
                  )}
                </>
              ) : null}
            </CardPanel>
          );
        })}
        <CardPanel
          heading={t("edit.closing")}
          picture={picture(count - 1, last, t("pictures.closing", { title: stored.closing.title }))}
        >
          {canEdit ? (
            <>
              <TextField
                label={t("edit.title")}
                {...input(closing.title, SUMMARY_LIMITS.title, (title) =>
                  setCards((cards) => ({ ...cards, closing: { ...cards.closing, title } })),
                )}
              />
              {area(t("edit.text"), closing.text, SUMMARY_LIMITS.text, 4, (text) =>
                setCards((cards) => ({ ...cards, closing: { ...cards.closing, text } })),
              )}
            </>
          ) : null}
        </CardPanel>
      </ol>

      <Panel className="flex flex-col gap-3">
        {canEdit ? (
          area(t("edit.post"), draft.post, SUMMARY_LIMITS.post, 8, (post) =>
            setDraft((before) => ({ ...before, post })),
          )
        ) : (
          <>
            <h3 className="text-sm font-semibold text-fg">{t("edit.post")}</h3>
            <p className="break-words whitespace-pre-line text-fg">{draft.post}</p>
          </>
        )}
        <CopyButton text={draft.post} />
      </Panel>

      {canEdit && (dirty || saving) ? (
        <div className="sticky bottom-20 z-10 flex items-center justify-between gap-3 rounded-2xl border border-line-strong bg-raised p-3 lg:bottom-4">
          <p role="status" className="text-sm font-semibold text-fg">
            {t("edit.unsaved")}
          </p>
          <Button
            icon={<Save className="size-4" />}
            disabled={disabled}
            onClick={() => void saveDraft()}
          >
            {t(saving ? "edit.saving" : "edit.save")}
          </Button>
        </div>
      ) : null}
    </>
  );
}

function CardPanel({
  id,
  heading,
  picture,
  actions,
  children,
}: {
  id?: string;
  heading: string;
  picture: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <li data-card={id} className="min-w-0">
      <Panel className="flex h-full flex-col gap-3">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h3
            tabIndex={-1}
            className="rounded-md font-semibold text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {heading}
          </h3>
          {actions}
        </div>
        <div
          className={cx("grid gap-4", Boolean(children) && "md:grid-cols-[minmax(0,20rem)_1fr]")}
        >
          {picture}
          {children ? <div className="flex min-w-0 flex-col gap-3">{children}</div> : null}
        </div>
      </Panel>
    </li>
  );
}

function CardImage({
  picture,
  name,
  onRetry,
}: {
  picture: Picture;
  name: string;
  onRetry: () => void;
}) {
  const t = useTranslations("summary");
  if (typeof picture === "object") {
    return (
      // biome-ignore lint/performance/noImgElement: a picture already loaded in memory
      <img
        src={picture.url}
        alt={name}
        width={1080}
        height={1350}
        className="h-auto w-full rounded-xl border border-line"
      />
    );
  }
  return (
    <div className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-3 rounded-xl border border-line bg-inset p-4 text-center text-sm text-fg-dim">
      {picture === "loading" ? (
        <p>{t("pictures.loading")}</p>
      ) : (
        <>
          <p role="alert">{t("errors.picture")}</p>
          <Button variant="secondary" onClick={onRetry}>
            {t("pictures.retry")}
          </Button>
        </>
      )}
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const t = useTranslations("summary.pictures");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <Button
      variant="secondary"
      className="self-start"
      icon={copied ? <Check className="size-4 text-teal-ink" /> : <Copy className="size-4" />}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }}
    >
      {t(copied ? "copied" : "copy")}
    </Button>
  );
}

/** Whether this device's share sheet takes pictures; known once the page runs. */
function useCanShareFiles(): boolean {
  const [can, setCan] = useState(false);
  useEffect(() => {
    const sample = new File([""], "card.png", { type: PNG });
    setCan(Boolean(navigator.canShare?.({ files: [sample] })));
  }, []);
  return can;
}
