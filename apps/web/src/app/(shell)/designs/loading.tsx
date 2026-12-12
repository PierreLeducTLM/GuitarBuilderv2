import { useTranslations } from "next-intl";

export default function DesignsLoading() {
  const t = useTranslations("designs");
  return (
    <p role="status" className="py-12 text-center text-fg-dim">
      {t("loading")}
    </p>
  );
}
