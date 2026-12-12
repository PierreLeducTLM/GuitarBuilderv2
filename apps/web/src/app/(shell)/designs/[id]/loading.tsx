import { useTranslations } from "next-intl";

export default function DesignLoading() {
  const t = useTranslations("designs.detail");
  return (
    <p role="status" className="py-12 text-center text-fg-dim">
      {t("loading")}
    </p>
  );
}
