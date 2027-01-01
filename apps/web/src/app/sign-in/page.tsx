import { getTranslations } from "next-intl/server";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { PinScreen } from "@/components/auth/PinScreen";
import { safeNextPath } from "@/lib/routes";
import { sharedPin } from "@/lib/sharedPin";

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const [params, t] = await Promise.all([searchParams, getTranslations("auth.errors")]);
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  // The browser learns that a PIN is asked for, never which one.
  if (sharedPin()) return <PinScreen next={next} />;
  const initialError = params.error === "confirmation" ? t("confirmationFailed") : null;
  return <AuthScreen next={next} initialError={initialError} />;
}
