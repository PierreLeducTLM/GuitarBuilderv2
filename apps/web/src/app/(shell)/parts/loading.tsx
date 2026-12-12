import { useTranslations } from "next-intl";

export default function PartsLoading() {
  const t = useTranslations("parts");
  return (
    <p role="status" className="py-12 text-center text-fg-dim">
      {t("loading")}
    </p>
  );
}
