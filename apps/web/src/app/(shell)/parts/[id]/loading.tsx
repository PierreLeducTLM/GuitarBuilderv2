import { useTranslations } from "next-intl";

export default function PartLoading() {
  const t = useTranslations("parts");
  return (
    <p role="status" className="py-12 text-center text-fg-dim">
      {t("loadingPart")}
    </p>
  );
}
