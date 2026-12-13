"use client";

import {
  Button,
  buttonClasses,
  DialogFrame,
  SegmentedControl,
  Switch,
  TextField,
  useToast,
} from "@gb/ui";
import { Check, Copy, ExternalLink, Link2Off } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { AppLocale } from "@/i18n/config";
import {
  readShareSettings,
  readShareToken,
  setShareDesign,
  setShareLocale,
  setSharing,
} from "@/lib/builds/sharing";

const COPIED_MS = 2000;

export interface ShareDialogProps {
  buildId: string;
  buildName: string;
  /** Whether the build has a linked design, which the story can show. */
  hasDesign: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type ShareState =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ready"; token: string | null; showGuitar: boolean; locale: AppLocale };

/**
 * build-story-sharing: Share Dialog, Enable Sharing, Share Link Actions, Disable Sharing.
 * Each opening reads the stored state again (Share State Consistency), and opening never
 * shares the build by itself.
 */
export function ShareDialog(props: ShareDialogProps) {
  return props.open ? <OpenShareDialog {...props} /> : null;
}

function OpenShareDialog({ buildId, buildName, hasDesign, onOpenChange }: ShareDialogProps) {
  const t = useTranslations("builds.share");
  const tDialog = useTranslations("dialog");
  const toast = useToast();
  const [state, setState] = useState<ShareState>({ status: "loading" });
  const [pending, setPending] = useState(false);

  useEffect(() => {
    Promise.all([readShareToken(buildId), readShareSettings(buildId)]).then(([result, settings]) =>
      setState(
        result.ok && settings !== null
          ? { status: "ready", token: result.token, ...settings }
          : { status: "failed" },
      ),
    );
  }, [buildId]);

  async function changeSharing(enabled: boolean) {
    setPending(true);
    const result = await setSharing(buildId, enabled);
    setPending(false);
    if (!result.ok) {
      toast.show({ type: "error", message: t(enabled ? "enableFailed" : "disableFailed") });
      return;
    }
    setState((current) =>
      current.status === "ready" ? { ...current, token: result.token } : current,
    );
  }

  // build-story-sharing: Show the Guitar Switch.
  async function changeShowGuitar(on: boolean) {
    setPending(true);
    const saved = await setShareDesign(buildId, on);
    setPending(false);
    if (!saved) {
      toast.show({ type: "error", message: t("guitarFailed") });
      return;
    }
    setState((current) => (current.status === "ready" ? { ...current, showGuitar: on } : current));
  }

  // build-story-sharing: Story Language.
  async function changeLocale(locale: AppLocale) {
    setPending(true);
    const saved = await setShareLocale(buildId, locale);
    setPending(false);
    if (!saved) {
      toast.show({ type: "error", message: t("languageFailed") });
      return;
    }
    setState((current) => (current.status === "ready" ? { ...current, locale } : current));
  }

  const link =
    state.status === "ready" && state.token !== null
      ? `${window.location.origin}/story/${state.token}`
      : null;

  return (
    <DialogFrame
      open
      onOpenChange={onOpenChange}
      title={t("title")}
      description={buildName}
      closeLabel={tDialog("close")}
      footer={<Button onClick={() => onOpenChange(false)}>{t("done")}</Button>}
    >
      <div className="flex flex-col gap-5">
        <Switch
          label={t("publicAccess")}
          description={t(link ? "statusOn" : "statusOff")}
          checked={link !== null}
          disabled={state.status !== "ready" || pending}
          onCheckedChange={changeSharing}
        />
        {state.status === "failed" ? (
          <p className="text-sm text-danger-ink">{t("loadFailed")}</p>
        ) : null}
        {state.status === "ready" && link === null ? (
          <div className="flex items-start gap-3 rounded-xl border border-line bg-inset p-4">
            <Link2Off aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-fg-dim" />
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-fg">{t("disabledTitle")}</p>
              <p className="text-sm text-fg-dim">{t("disabledHint")}</p>
            </div>
          </div>
        ) : null}
        {state.status === "ready" ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="text-sm font-semibold text-fg">{t("language")}</p>
              <p className="text-sm text-fg-dim">{t("languageHint")}</p>
            </div>
            <SegmentedControl
              label={t("language")}
              value={state.locale}
              onChange={changeLocale}
              disabled={pending}
              options={[
                { value: "en", label: t("languageEn") },
                { value: "fr", label: t("languageFr") },
              ]}
            />
          </div>
        ) : null}
        {link && state.status === "ready" ? (
          <Switch
            label={t("showGuitar")}
            description={t(hasDesign ? "showGuitarOn" : "showGuitarNoDesign")}
            checked={hasDesign && state.showGuitar}
            disabled={!hasDesign || pending}
            onCheckedChange={changeShowGuitar}
          />
        ) : null}
        {link ? <ShareLink link={link} /> : null}
      </div>
    </DialogFrame>
  );
}

function ShareLink({ link }: { link: string }) {
  const t = useTranslations("builds.share");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end gap-2">
        <TextField
          label={t("link")}
          value={link}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
          fieldClassName="min-w-0 flex-1"
          className="font-mono"
        />
        <CopyButton text={link} />
      </div>
      <a
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClasses({ variant: "secondary", fullWidth: true })}
      >
        <ExternalLink aria-hidden="true" className="size-4" />
        {t("preview")}
      </a>
      <p className="text-sm text-fg-dim">{t("tip")}</p>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const t = useTranslations("builds.share");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
  }

  return (
    <Button variant="secondary" onClick={copy}>
      {copied ? (
        <Check aria-hidden="true" className="size-4 text-teal-ink" />
      ) : (
        <Copy aria-hidden="true" className="size-4" />
      )}
      {t(copied ? "copied" : "copy")}
    </Button>
  );
}
