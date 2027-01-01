"use client";

import { Button, TextField } from "@gb/ui";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { signInWithPin } from "@/app/sign-in/actions";
import { AuthFrame } from "./AuthScreen";

/** user-auth: PIN Sign-In, shown instead of the email form while a PIN is set. */
export function PinScreen({ next }: { next: string }) {
  const t = useTranslations("auth");
  const [error, action, pending] = useActionState(signInWithPin, null);
  const message =
    error === null || pending
      ? undefined
      : error === "unexpected"
        ? t("errors.unexpected")
        : t(`pin.${error}`);
  return (
    <AuthFrame subtitle={t("pin.subtitle")}>
      <form action={action} aria-busy={pending} className="flex flex-col gap-5">
        <input type="hidden" name="next" value={next} />
        <div aria-live="polite">
          <TextField
            label={t("pin.label")}
            name="pin"
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            autoFocus
            required
            mono
            error={message}
            disabled={pending}
          />
        </div>
        <Button type="submit" size="lg" fullWidth disabled={pending}>
          {pending ? t("pleaseWait") : t("signIn")}
        </Button>
      </form>
    </AuthFrame>
  );
}
