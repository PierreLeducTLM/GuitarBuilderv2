import { PAPERS, type Paper } from "@gb/geometry";

/** Regions that use Letter paper (design-outputs: Print Options); A4 elsewhere. */
const LETTER_REGIONS = new Set(["US", "CA", "MX", "CL", "CO", "PH", "VE", "PR"]);

/** Where the chosen paper is remembered on the device. */
export const PAPER_KEY = "gb.print.paper";

/** The default paper for a browser language such as "fr-CA"; a bare "en" means en-US. */
export function defaultPaper(language: string): Paper {
  try {
    const region = new Intl.Locale(language).maximize().region;
    return region && LETTER_REGIONS.has(region) ? "letter" : "a4";
  } catch {
    return "a4";
  }
}

/** The remembered paper, else the language's default. */
export function initialPaper(): Paper {
  try {
    const stored = window.localStorage.getItem(PAPER_KEY);
    if (stored && (PAPERS as readonly string[]).includes(stored)) return stored as Paper;
  } catch {
    // Storage can be unavailable (private mode): fall back to the language.
  }
  return defaultPaper(window.navigator.language);
}

export function rememberPaper(paper: Paper): void {
  try {
    window.localStorage.setItem(PAPER_KEY, paper);
  } catch {
    // Not remembered; the choice still applies to this page.
  }
}
