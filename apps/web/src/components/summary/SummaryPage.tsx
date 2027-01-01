"use client";

import { Button, Panel, SegmentedControl } from "@gb/ui";
import { ArrowLeft, CircleAlert, Sparkles } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { useBuild } from "@/components/builds/BuildProvider";
import { useConfirm } from "@/components/DialogProvider";
import { GuardedLink } from "@/components/shell/NavigationGuard";
import type { AppLocale } from "@/i18n/config";
import type { MissingData } from "@/lib/summary/figures";
import type { StoredSummary, WriteAnswer, WriteError } from "@/lib/summary/types";
import { SummaryEditor } from "./SummaryEditor";

/** Asks the server to write the summary; any failure without a reason is "failed". */
async function requestSummary(buildId: string, locale: AppLocale): Promise<WriteAnswer> {
  try {
    const response = await fetch(`/builds/${buildId}/summary/write`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale }),
    });
    const answer = (await response.json()) as Partial<{
      summary: StoredSummary;
      error: WriteError;
    }>;
    if (answer.summary) return { summary: answer.summary };
    return { error: answer.error ?? "failed" };
  } catch {
    return { error: "failed" };
  }
}

/** build-summary-cards: the page that writes, edits and saves a build's picture cards. */
export function SummaryPage({
  summary: initial,
  missing,
  defaultLocale,
}: {
  summary: StoredSummary | null | "failed";
  /** What the build lacks, when it holds too little to write a summary. */
  missing: MissingData[] | null;
  defaultLocale: AppLocale;
}) {
  const t = useTranslations("summary");
  const tLanguage = useTranslations("language");
  const router = useRouter();
  const confirm = useConfirm();
  const { build, canEdit } = useBuild();
  const [summary, setSummary] = useState(initial);
  const [locale, setLocale] = useState(defaultLocale);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<WriteError | null>(null);
  const titleId = useId();
  const stored = summary === "failed" ? null : summary;

  async function write() {
    if (
      summary &&
      !(await confirm({
        title: t("page.replaceTitle"),
        message: t("page.replaceMessage"),
        confirmLabel: t("page.replaceConfirm"),
      }))
    ) {
      return;
    }
    setError(null);
    setWriting(true);
    const answer = await requestSummary(build.id, locale);
    setWriting(false);
    if ("error" in answer) return setError(answer.error);
    setSummary(answer.summary);
    // The Overview, kept by the router, shows the new summary too.
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <Panel as="section" aria-labelledby={titleId} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <GuardedLink
            href={`/builds/${build.id}/overview` as Route}
            className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-fg-dim hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t("page.back")}
          </GuardedLink>
          <h2 id={titleId} className="text-xl font-semibold text-fg">
            {t("section.title")}
          </h2>
          <p className="text-fg-dim">{t("page.intro")}</p>
        </div>
        {summary === "failed" ? <Problem>{t("errors.load")}</Problem> : null}
        {summary === null ? <p className="font-semibold text-fg">{t("page.none")}</p> : null}
        {canEdit && missing ? (
          <div className="flex flex-col gap-1 rounded-xl border border-line bg-inset p-3.5">
            <p className="font-semibold text-fg">{t("missing.title")}</p>
            <p className="text-sm text-fg-dim">{t("missing.intro")}</p>
            <ul className="list-disc pl-5 text-sm text-fg">
              {missing.map((kind) => (
                <li key={kind}>{t(`missing.${kind}`)}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {canEdit ? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <SegmentedControl
                label={t("page.language")}
                value={locale}
                onChange={setLocale}
                disabled={writing}
                options={[
                  { value: "en", label: tLanguage("enName") },
                  { value: "fr", label: tLanguage("frName") },
                ]}
              />
              <Button
                icon={<Sparkles className="size-4" />}
                disabled={writing || missing !== null}
                onClick={() => void write()}
              >
                {t(writing ? "page.writing" : summary ? "page.writeAgain" : "page.write")}
              </Button>
            </div>
            <p className="text-sm text-fg-dim">{t("page.notice")}</p>
            {error ? <Problem>{t(`errors.${error}`)}</Problem> : null}
          </>
        ) : null}
      </Panel>
      {stored ? (
        <SummaryEditor
          // A newly written summary starts a new draft; a saved one keeps its page.
          key={stored.writtenAt}
          summary={stored}
          busy={writing}
          onSaved={(saved) => {
            setSummary(saved);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

export function Problem({ children }: { children: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 text-danger-ink">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      {children}
    </p>
  );
}
