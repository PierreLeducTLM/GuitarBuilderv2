import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";

type Messages = typeof import("../messages/en.json");

function catalog(locale: "en" | "fr"): Messages {
  return JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8"));
}

export const en = catalog("en");
export const fr = catalog("fr");

const FAKE_SUPABASE = "http://127.0.0.1:54339";

/** Controls the fake Supabase server (e2e/fake-supabase.ts). */
export const fakeSupabase = {
  url: FAKE_SUPABASE,
  async reset() {
    await fetch(`${FAKE_SUPABASE}/__test/reset`, { method: "POST" });
  },
  /** Sends a REST request as `account`, bypassing the app (as a hand-made client would). */
  async rest(
    account: { email: string; password: string },
    method: "GET" | "PATCH" | "DELETE",
    path: string,
    payload?: Record<string, unknown>,
  ): Promise<{ status: number; body: unknown }> {
    const token = await fetch(`${FAKE_SUPABASE}/auth/v1/token?grant_type=password`, {
      method: "POST",
      body: JSON.stringify(account),
    });
    const { access_token } = (await token.json()) as { access_token: string };
    const response = await fetch(`${FAKE_SUPABASE}/rest/v1/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${access_token}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  },
  async addUser(email: string, password: string) {
    const response = await fetch(`${FAKE_SUPABASE}/__test/users`, {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    return (await response.json()) as { id: string; role: "user" | "admin" };
  },
  async configure(config: {
    failLogout?: boolean;
    failSignIn?: boolean;
    requireConfirmation?: boolean;
    signInDelayMs?: number;
    failBuildList?: boolean;
    failBuildInsert?: boolean;
    buildInsertDelayMs?: number;
    failBuildDelete?: boolean;
    failStepChanges?: boolean;
    failUploadsMatching?: string | null;
    uploadDelayMs?: number;
    failStorageRemove?: boolean;
    failWoodList?: boolean;
    failWoodLoad?: boolean;
    failWoodSave?: boolean;
    woodSaveDelayMs?: number;
    failWoodDelete?: boolean;
    failLoadDefaults?: boolean;
    loadDefaultsDelayMs?: number;
    failDesignList?: boolean;
    failDesignInsert?: boolean;
    designInsertDelayMs?: number;
    failDesignUpdate?: boolean;
    designUpdateDelayMs?: number;
    failDesignDelete?: boolean;
    failPartList?: boolean;
    failPartInsert?: boolean;
    partInsertDelayMs?: number;
    failPartUpdate?: boolean;
    partUpdateDelayMs?: number;
    failPartDelete?: boolean;
    failShareDesign?: boolean;
    failSummaryUpdate?: boolean;
    ai?: "good" | "number" | "busyOnce" | "error";
    aiDelayMs?: number;
  }) {
    await fetch(`${FAKE_SUPABASE}/__test/config`, { method: "POST", body: JSON.stringify(config) });
  },
  /** Creates a build directly, as if it had been made earlier. */
  async seedBuild(build: SeedBuild): Promise<StoredBuild> {
    const response = await fetch(`${FAKE_SUPABASE}/__test/builds`, {
      method: "POST",
      body: JSON.stringify(build),
    });
    return (await response.json()) as StoredBuild;
  },
  /** Every stored build, of every user. */
  async builds(): Promise<StoredBuild[]> {
    return (await (await fetch(`${FAKE_SUPABASE}/__test/builds`)).json()) as StoredBuild[];
  },
  /** Creates a wood panel directly, as if it had been saved earlier. */
  async seedWoodPanel(panel: SeedWoodPanel): Promise<StoredWoodPanel> {
    const response = await fetch(`${FAKE_SUPABASE}/__test/wood_panels`, {
      method: "POST",
      body: JSON.stringify({ ...SPRUCE, ...panel }),
    });
    return (await response.json()) as StoredWoodPanel;
  },
  /** Every stored wood panel, of every user. */
  async woodPanels(): Promise<StoredWoodPanel[]> {
    return (await (await fetch(`${FAKE_SUPABASE}/__test/wood_panels`)).json()) as StoredWoodPanel[];
  },
  /** Deletes a wood panel behind the app's back, as another tab would. */
  async removeWoodPanel(id: string) {
    await fetch(`${FAKE_SUPABASE}/__test/wood_panels/remove`, {
      method: "POST",
      body: JSON.stringify({ id }),
    });
  },
  /** Fills the reference panel set. */
  async seedDefaultWoodPanels(panels: Omit<SeedWoodPanel, "ownerEmail">[]) {
    await fetch(`${FAKE_SUPABASE}/__test/default_wood_panels`, {
      method: "POST",
      body: JSON.stringify({ panels: panels.map((panel) => ({ ...SPRUCE, ...panel })) }),
    });
  },
  /** Creates a design directly, at its type's and shape's defaults unless overridden. */
  async seedDesign(design: SeedDesign): Promise<StoredDesign> {
    const response = await fetch(`${FAKE_SUPABASE}/__test/guitar_designs`, {
      method: "POST",
      body: JSON.stringify(design),
    });
    return (await response.json()) as StoredDesign;
  },
  /** Every stored design, of every user. */
  async designs(): Promise<StoredDesign[]> {
    return (await (await fetch(`${FAKE_SUPABASE}/__test/guitar_designs`)).json()) as StoredDesign[];
  },
  /** Deletes a design behind the app's back, as another tab would. */
  async removeDesign(id: string) {
    await fetch(`${FAKE_SUPABASE}/__test/guitar_designs/remove`, {
      method: "POST",
      body: JSON.stringify({ id }),
    });
  },
  /** Creates a part directly, as if it had been made earlier. */
  async seedPart(part: SeedPart): Promise<StoredPart> {
    const response = await fetch(`${FAKE_SUPABASE}/__test/parts`, {
      method: "POST",
      body: JSON.stringify(part),
    });
    return (await response.json()) as StoredPart;
  },
  /** Every stored part, of every user. */
  async parts(): Promise<StoredPart[]> {
    return (await (await fetch(`${FAKE_SUPABASE}/__test/parts`)).json()) as StoredPart[];
  },
  /** Stores a part photo file (a 1x1 PNG unless given) at <part id>/<name>. */
  async seedPartObject(path: string, png?: Buffer) {
    await fetch(`${FAKE_SUPABASE}/__test/part_objects`, {
      method: "POST",
      body: JSON.stringify({ path, ...(png ? { base64: png.toString("base64") } : {}) }),
    });
  },
  /** Every stored part photo file path. */
  async partObjects(): Promise<string[]> {
    return (await (await fetch(`${FAKE_SUPABASE}/__test/part_objects`)).json()) as string[];
  },
  /** "<METHOD> <table>" of every REST request since the last reset, the server's included. */
  async restLog(): Promise<string[]> {
    return (await (await fetch(`${FAKE_SUPABASE}/__test/rest_log`)).json()) as string[];
  },
  /** What the AI service received since the last reset. */
  async aiRequests(): Promise<Record<string, unknown>[]> {
    const response = await fetch(`${FAKE_SUPABASE}/__test/ai_requests`);
    return (await response.json()) as Record<string, unknown>[];
  },
  /** Every stored photo file path. */
  async objects(): Promise<string[]> {
    return (await (await fetch(`${FAKE_SUPABASE}/__test/objects`)).json()) as string[];
  },
};

export interface SeedBuild {
  ownerEmail: string;
  name: string;
  guitar_type?: "classical" | "steel_string" | null;
  bobo_neck?: boolean;
  created_at?: string;
  updated_at?: string;
  sequence_state?: Record<string, unknown>[];
  design_id?: string | null;
  id?: string;
  /** Shares the build with this token (build-story-sharing). */
  share_token?: string;
  /** "Show the guitar" on its story (story-guitar). */
  share_design?: boolean;
  /** The story's language, French unless given (story-language). */
  share_locale?: "en" | "fr";
}

export interface StoredBuild {
  id: string;
  owner_id: string;
  name: string;
  guitar_type: "classical" | "steel_string" | null;
  bobo_neck: boolean;
  sequence_state: {
    key: string;
    completed?: boolean;
    notes?: string;
    photos?: { url: string; name: string }[];
    measurements?: {
      id: string;
      description: string;
      frequency: number;
      roles?: Record<string, { frequency: number; origin: string }>;
    }[];
  }[];
  design_id: string | null;
  created_at: string;
  updated_at: string;
}

/** The reference spruce panel of the spec: 395.9 kg/m³, 2.77 mm and 157.5 g. */
export const SPRUCE = {
  sample_length_mm: 605,
  sample_width_mm: 238,
  sample_thickness_mm: 4,
  sample_mass_g: 228,
  freq_longitudinal_hz: 61.6,
  freq_cross_grain_hz: 105,
  freq_diagonal_hz: 38.2,
  plate_length_mm: 500,
  plate_width_mm: 380,
  stiffness_parameter: 75,
};

export type WoodInputColumns = typeof SPRUCE;

export interface SeedWoodPanel extends Partial<WoodInputColumns> {
  ownerEmail: string;
  name: string;
  created_at?: string;
  spectra?: Record<string, unknown>;
  id?: string;
}

export interface StoredWoodPanel extends WoodInputColumns {
  id: string;
  owner_id: string | null;
  name: string;
  spectra: Record<string, unknown>;
  target_thickness_mm: number;
  estimated_mass_g: number;
  created_at: string;
  updated_at: string;
}

export interface SeedDesign extends Record<string, unknown> {
  ownerEmail: string;
  name: string;
  guitar_type?: "classical" | "steel_string";
  body_shape?: "classical" | "orchestra" | "dreadnought" | "traced";
  created_at?: string;
  updated_at?: string;
  id?: string;
}

export interface StoredDesign extends Record<string, unknown> {
  id: string;
  owner_id: string;
  name: string;
  guitar_type: "classical" | "steel_string";
  body_shape: "classical" | "orchestra" | "dreadnought" | "traced";
  created_at: string;
  updated_at: string;
}

export interface SeedPart extends Record<string, unknown> {
  ownerEmail: string;
  name: string;
  category: string;
  photos?: string[];
  created_at?: string;
  updated_at?: string;
  id?: string;
}

export interface StoredPart {
  id: string;
  owner_id: string;
  name: string;
  category: string;
  species: string | null;
  length_mm: number | null;
  width_mm: number | null;
  thickness_mm: number | null;
  pieces: number;
  wood_panel_id: string | null;
  notes: string | null;
  photos: string[];
  created_at: string;
  updated_at: string;
}

export const ADMIN = { email: "admin@example.com", password: "spruce123" };
export const LUTHIER = { email: "luthier@example.com", password: "spruce123" };

/** A fresh installation with an administrator (first account) and a regular user. */
export async function seedAccounts() {
  await fakeSupabase.reset();
  await fakeSupabase.addUser(ADMIN.email, ADMIN.password);
  await fakeSupabase.addUser(LUTHIER.email, LUTHIER.password);
}

export async function fillCredentials(page: Page, email: string, password: string) {
  await page.getByLabel(en.auth.email, { exact: true }).fill(email);
  await page.getByLabel(en.auth.password, { exact: true }).fill(password);
}

/** Opens `path`, signs in on the sign-in screen it redirects to, and waits for `path`. */
export async function signIn(
  page: Page,
  account: { email: string; password: string },
  path = "/builds",
) {
  await page.goto(path);
  await expect(page).toHaveURL(/\/sign-in/);
  await fillCredentials(page, account.email, account.password);
  await page.getByRole("button", { name: en.auth.signIn, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${path.replace(/[?]/g, "\\?")}$`));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

/** The sign-in form's message area (Next.js also renders a route announcer with role=alert). */
export const formAlert = (page: Page) => page.locator("form").getByRole("alert");

/** Toasts raised with type error. */
export const errorToast = (page: Page) =>
  page.getByRole("region", { name: en.toast.region }).getByRole("alert");

/** Records requests to the authentication service, to prove validation sent none. */
export function watchAuthRequests(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith(`${FAKE_SUPABASE}/auth/`)) seen.push(request.url());
  });
  return seen;
}
