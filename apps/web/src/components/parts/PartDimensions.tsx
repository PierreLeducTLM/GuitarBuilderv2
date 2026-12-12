"use client";

import { useFormatter, useTranslations } from "next-intl";
import { DIMENSIONS } from "@/lib/parts/catalog";
import type { PartValues } from "@/lib/parts/form";

/**
 * parts-inventory: Parts List. "560 × 215 × 3.5 mm" when the three dimensions are set,
 * otherwise the set ones with their initial ("L 650 mm"), or nothing.
 */
export function useDimensionText(): (
  part: Pick<PartValues, "length" | "width" | "thickness">,
) => string | null {
  const t = useTranslations("parts.dims");
  const format = useFormatter();
  return (part) => {
    const number = (value: number) => format.number(value, { maximumFractionDigits: 2 });
    const { length, width, thickness } = part;
    if (length !== null && width !== null && thickness !== null) {
      return t("all", {
        length: number(length),
        width: number(width),
        thickness: number(thickness),
      });
    }
    const set = DIMENSIONS.flatMap((field) => {
      const value = part[field];
      return value === null ? [] : [t(field, { value: number(value) })];
    });
    return set.length === 0 ? null : t("partial", { dims: set.join(" × ") });
  };
}
