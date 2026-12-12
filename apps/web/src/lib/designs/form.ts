import {
  DESIGN_FIELDS,
  type DesignError,
  type DesignField,
  type DesignInput,
  type DesignValues,
  RULE_FIELDS,
} from "@gb/geometry";

/** The designer's inputs as typed: one string per field. */
export type DesignInputs = Record<DesignField, string>;

/** The inputs showing stored values. */
export function inputsFromValues(values: DesignValues): DesignInputs {
  return Object.fromEntries(DESIGN_FIELDS.map((f) => [f, String(values[f])])) as DesignInputs;
}

/** An entry as a number; empty or non-numeric entries are missing (guitar-design: Numeric Entry). */
export function parseEntry(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export function parseInputs(inputs: DesignInputs): DesignInput {
  return Object.fromEntries(DESIGN_FIELDS.map((f) => [f, parseEntry(inputs[f])])) as Record<
    DesignField,
    number | null
  >;
}

/** True when the inputs hold exactly the stored values. */
export function sameValues(inputs: DesignInputs, values: DesignValues): boolean {
  return DESIGN_FIELDS.every((f) => parseEntry(inputs[f]) === values[f]);
}

export interface FieldErrors {
  /** The message shown under each field, in validation order. */
  messages: Partial<Record<DesignField, DesignError[]>>;
  /** Fields marked invalid, including every field a broken rule reads. */
  invalid: ReadonlySet<DesignField>;
}

/** Places each error under its field and marks the fields it concerns. */
export function fieldErrors(errors: readonly DesignError[]): FieldErrors {
  const messages: Partial<Record<DesignField, DesignError[]>> = {};
  const invalid = new Set<DesignField>();
  for (const error of errors) {
    const list = messages[error.field] ?? [];
    list.push(error);
    messages[error.field] = list;
    if (error.code === "range" || error.code === "wholeNumber") invalid.add(error.field);
    else for (const field of RULE_FIELDS[error.code]) invalid.add(field);
  }
  return { messages, invalid };
}
