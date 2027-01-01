/**
 * Test double for the few Supabase endpoints the app calls, so the end-to-end tests
 * can sign in and exercise the shell without Docker. It is NOT a model of the
 * database rules: those are covered by the pgTAP suite (supabase/tests/database).
 *
 * Auth:    POST /auth/v1/token?grant_type=password|refresh_token, POST /auth/v1/signup,
 *          GET /auth/v1/user, POST /auth/v1/logout
 * REST:    GET /rest/v1/profiles?id=eq.<uuid>
 *          GET|POST|PATCH|DELETE /rest/v1/builds (the select, eq, order, limit and
 *          object-response forms the app sends)
 *          POST /rest/v1/rpc/update_build_step, POST /rest/v1/rpc/build_photo_paths
 *          POST /rest/v1/rpc/set_build_sharing, POST /rest/v1/rpc/build_share_token,
 *          POST /rest/v1/rpc/get_build_story (without the variant filter, which the
 *          story page applies too), POST /rest/v1/rpc/get_story_locale,
 *          POST /rest/v1/rpc/get_story_guitar, POST /rest/v1/rpc/subscribe_to_story (always
 *          refused: push services cannot be reached), POST /rest/v1/rpc/unsubscribe_from_story
 *          GET|POST|PATCH|DELETE /rest/v1/wood_panels, GET /rest/v1/default_wood_panels,
 *          POST /rest/v1/rpc/load_default_wood_panels
 *          GET|POST|PATCH /rest/v1/build_summaries, POST /rest/v1/rpc/claim_ai_request,
 *          POST /rest/v1/rpc/claim_pin_attempt,
 *          POST /gemini/v1/interactions (the AI service, GOOGLE_GEMINI_BASE_URL)
 *          GET|POST|PATCH|DELETE /rest/v1/guitar_designs, GET|POST|PATCH|DELETE /rest/v1/parts
 * Storage: POST /storage/v1/object/step-photos/<path> (upload),
 *          DELETE /storage/v1/object/step-photos (remove),
 *          GET|HEAD /storage/v1/object/public/step-photos/<path> (public read)
 *          POST /storage/v1/object/part-photos/<path> (upload), DELETE /storage/v1/object/part-photos
 *          (remove), POST /storage/v1/object/sign/part-photos[/<path>] (signed links) and
 *          GET /storage/v1/object/sign/part-photos/<path>?token=... (signed read); the bucket is private,
 *          and the server-only key SERVICE_KEY ("e2e-secret-key") signs any part photo
 * Test control: POST /__test/reset, POST /__test/users, POST /__test/config,
 *          POST /__test/builds, GET /__test/builds, GET /__test/objects,
 *          POST /__test/wood_panels, POST /__test/wood_panels/remove, GET /__test/wood_panels, POST /__test/default_wood_panels
 *          POST /__test/guitar_designs, POST /__test/guitar_designs/remove, GET /__test/guitar_designs
 *          POST /__test/parts, GET /__test/parts, POST /__test/part_objects, GET /__test/part_objects
 *          GET /__test/ai_requests (what the AI service received since the reset)
 *          GET /__test/rest_log (the method and path of every REST request since the reset)
 *
 * Builds, steps and photos follow the same rules as the database (owner writes,
 * administrators read, one step change at a time, owner-only photo files), and the
 * Storage answers observed on a real stack: a refused remove returns [], a missing
 * public object answers 400, and only images are accepted.
 *
 * Run: node e2e/fake-supabase.ts [port]   (Node >= 22.18 strips the types)
 */
import { randomBytes, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { StepRecord, StepRecordOther } from "@gb/db";
import { woodProperties } from "@gb/dsp";
import {
  type BodyShapeId,
  BRIDGE_DEFAULT,
  BRIDGE_SHAPES,
  bridgeOutlineIsValid,
  curveIsValid,
  DESIGN_FIELDS,
  type DesignField,
  type GuitarType,
  HEADSTOCK_SHAPES,
  HEEL_GAP,
  HEEL_LENGTH,
  HEEL_STYLES,
  headstockOutlineIsValid,
  newDesignValues,
  PICKGUARD_OFFSET,
  PICKGUARD_ROTATION,
  readMotif,
  TRIM_SLOTS,
  VENEER_SPECIES,
  VOLUTE_LENGTH,
  validateDesign,
  WOOD_SLOTS,
} from "@gb/geometry";
import {
  isPartCategory,
  isSpecies,
  isWoodCategory,
  PART_LIMITS,
  type PartCategory,
} from "../src/lib/parts/catalog.ts";
import { validatePart } from "../src/lib/parts/form.ts";
import { PHOTO_NAME } from "../src/lib/parts/photos.ts";

interface User {
  id: string;
  email: string;
  password: string;
  role: "user" | "admin";
  confirmed: boolean;
  createdAt: string;
}

interface Build {
  id: string;
  owner_id: string;
  name: string;
  guitar_type: "classical" | "steel_string" | null;
  bobo_neck: boolean;
  sequence_state: Record<string, unknown>[];
  share_enabled: boolean;
  share_token: string | null;
  share_design: boolean;
  share_locale: "en" | "fr";
  design_id: string | null;
  created_at: string;
  updated_at: string;
}

interface StoredObject {
  ownerId: string;
  contentType: string;
  data: Buffer;
}

interface Config {
  /** Answer sign-out with a server error (app-shell: sign-out failure). */
  failLogout: boolean;
  /** Answer the builds list with a server error (guitar-builds: list fails to load). */
  failBuildList: boolean;
  /** Refuse new builds (guitar-builds: creation fails). */
  failBuildInsert: boolean;
  /** Delay before answering a new build, to observe "Adding...". */
  buildInsertDelayMs: number;
  /** Refuse build deletion (guitar-builds: deletion fails). */
  failBuildDelete: boolean;
  /** Refuse every step change (build-sequence: Step Save Failures). */
  failStepChanges: boolean;
  /** Refuse uploads whose original file name matches this pattern. */
  failUploadsMatching: string | null;
  /** Delay before answering an upload, to observe "Uploading...". */
  uploadDelayMs: number;
  /** Answer photo removals as a refusal (an empty list). */
  failStorageRemove: boolean;
  /** Answer sign-in with 503, which supabase-js treats as a network failure. */
  failSignIn: boolean;
  /** Sign-ups need email verification (no session until confirmed). */
  requireConfirmation: boolean;
  /** Delay before answering sign-in, to observe the pending state. */
  signInDelayMs: number;
  /** Answer the wood panel library with a server error (Library Load Failures). */
  failWoodList: boolean;
  /** Answer loading one wood panel with a server error. */
  failWoodLoad: boolean;
  /** Refuse wood panel saves and updates (Save Outcome). */
  failWoodSave: boolean;
  /** Delay before answering a wood panel save, to observe "Saving...". */
  woodSaveDelayMs: number;
  /** Refuse wood panel deletion (Delete Outcome). */
  failWoodDelete: boolean;
  /** Answer "Load Default Panels" with a server error. */
  failLoadDefaults: boolean;
  /** Delay before answering "Load Default Panels", to observe "Loading...". */
  loadDefaultsDelayMs: number;
  /** Answer the designs library with a server error (Designs List Loading, Errors). */
  failDesignList: boolean;
  /** Refuse new designs and copies (New Design Submission, Rename and Duplicate). */
  failDesignInsert: boolean;
  /** Delay before answering a new design, to observe "Creating...". */
  designInsertDelayMs: number;
  /** Refuse design saves and renames (Saving a Design, Rename and Duplicate). */
  failDesignUpdate: boolean;
  /** Delay before answering a save, to observe "Saving...". */
  designUpdateDelayMs: number;
  /** Refuse design deletion (Delete Design). */
  failDesignDelete: boolean;
  /** Answer the parts library with a server error (Parts List Loading, Errors). */
  failPartList: boolean;
  /** Refuse new parts (New Part Submission). */
  failPartInsert: boolean;
  /** Delay before answering a new part, to observe "Creating...". */
  partInsertDelayMs: number;
  /** Refuse part saves (Saving a Part). */
  failPartUpdate: boolean;
  /** Delay before answering a part save, to observe "Saving...". */
  partUpdateDelayMs: number;
  /** Refuse part deletion (Delete Part). */
  failPartDelete: boolean;
  /** Refuse "Show the guitar" changes (story-guitar: Show the Guitar Switch). */
  failShareDesign: boolean;
  /** Refuse summary saves (build-summary-cards: Editing a Summary). */
  failSummaryUpdate: boolean;
  /** How the AI service answers: well, with a number of its own, or with an error. */
  ai: "good" | "number" | "busyOnce" | "error";
  /** Delay before the AI service answers, to observe "Writing…". */
  aiDelayMs: number;
}

const users = new Map<string, User>();
const accessTokens = new Map<string, string>();
const refreshTokens = new Map<string, string>();
const builds = new Map<string, Build>();
const objects = new Map<string, StoredObject>();
const woodPanels = new Map<string, WoodPanel>();
const referencePanels = new Map<string, WoodPanel>();
const designs = new Map<string, Design>();
const parts = new Map<string, Part>();
const partObjects = new Map<string, StoredObject>();
/** Signed-link tokens of part photos: token -> path. */
const signedTokens = new Map<string, string>();
const summaries = new Map<string, Summary>();
/** AI requests counted per account, as claim_ai_request does for one day. */
const aiClaims = new Map<string, number>();
/** The body of every request the AI service received since the last reset. */
const aiRequests: unknown[] = [];
/** PINs tried, as claim_pin_attempt counts them for one hour. */
let pinAttempts = 0;
const defaults: Config = {
  failLogout: false,
  failBuildList: false,
  failBuildInsert: false,
  buildInsertDelayMs: 0,
  failBuildDelete: false,
  failStepChanges: false,
  failUploadsMatching: null,
  uploadDelayMs: 0,
  failStorageRemove: false,
  failSignIn: false,
  requireConfirmation: false,
  signInDelayMs: 0,
  failWoodList: false,
  failWoodLoad: false,
  failWoodSave: false,
  woodSaveDelayMs: 0,
  failWoodDelete: false,
  failLoadDefaults: false,
  loadDefaultsDelayMs: 0,
  failDesignList: false,
  failDesignInsert: false,
  designInsertDelayMs: 0,
  failDesignUpdate: false,
  designUpdateDelayMs: 0,
  failDesignDelete: false,
  failPartList: false,
  failPartInsert: false,
  partInsertDelayMs: 0,
  failPartUpdate: false,
  partUpdateDelayMs: 0,
  failPartDelete: false,
  failShareDesign: false,
  failSummaryUpdate: false,
  ai: "good",
  aiDelayMs: 0,
};
let config: Config = { ...defaults };
/** "<METHOD> <table>" of every REST request since the last reset. */
const restLog: string[] = [];

function reset() {
  restLog.length = 0;
  summaries.clear();
  aiClaims.clear();
  aiRequests.length = 0;
  pinAttempts = 0;
  users.clear();
  builds.clear();
  objects.clear();
  woodPanels.clear();
  referencePanels.clear();
  designs.clear();
  parts.clear();
  partObjects.clear();
  signedTokens.clear();
  accessTokens.clear();
  refreshTokens.clear();
  config = { ...defaults };
}

function addUser(email: string, password: string, role?: "user" | "admin", confirmed = true): User {
  const user: User = {
    id: randomUUID(),
    email: email.toLowerCase(),
    password,
    // Same rule as the database trigger: the first account is the administrator.
    role: role ?? (users.size === 0 ? "admin" : "user"),
    confirmed,
    createdAt: new Date().toISOString(),
  };
  users.set(user.email, user);
  return user;
}

const base64url = (value: string | Buffer) => Buffer.from(value).toString("base64url");

function userJson(user: User) {
  return {
    id: user.id,
    aud: "authenticated",
    role: "authenticated",
    email: user.email,
    email_confirmed_at: user.confirmed ? user.createdAt : null,
    confirmed_at: user.confirmed ? user.createdAt : null,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    identities: [],
    created_at: user.createdAt,
    updated_at: user.createdAt,
  };
}

function session(user: User) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64url(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      role: "authenticated",
      aud: "authenticated",
      iat: now,
      exp: now + 3600,
      session_id: randomUUID(),
    }),
  );
  const accessToken = `${header}.${payload}.${base64url(randomBytes(32))}`;
  const refreshToken = base64url(randomBytes(24));
  accessTokens.set(accessToken, user.id);
  refreshTokens.set(refreshToken, user.id);
  return {
    access_token: accessToken,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: now + 3600,
    refresh_token: refreshToken,
    user: userJson(user),
  };
}

function userById(id: string | undefined): User | undefined {
  if (!id) return undefined;
  for (const user of users.values()) if (user.id === id) return user;
  return undefined;
}

function bearerUser(request: IncomingMessage): User | undefined {
  const token = request.headers.authorization?.replace(/^Bearer\s+/i, "");
  return token ? userById(accessTokens.get(token)) : undefined;
}

async function rawBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

async function body(request: IncomingMessage): Promise<Record<string, unknown>> {
  const text = (await rawBody(request)).toString("utf8");
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function send(response: ServerResponse, status: number, data?: unknown) {
  response.statusCode = status;
  if (data === undefined) return response.end();
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify(data));
}

function authError(response: ServerResponse, status: number, code: string, message: string) {
  send(response, status, { code: status, error_code: code, msg: message });
}

/** A PostgREST error body. */
function restError(response: ServerResponse, status: number, code: string, message: string) {
  send(response, status, { code, message, details: null, hint: null });
}

// ---------------------------------------------------------------------------
// Builds (mirrors supabase/migrations/20261102120000_builds_and_steps.sql)
// ---------------------------------------------------------------------------

const BUILD_COLUMNS = [
  "id",
  "owner_id",
  "name",
  "guitar_type",
  "bobo_neck",
  "sequence_state",
  "share_enabled",
  "share_design",
  "share_locale",
  "design_id",
  "created_at",
  "updated_at",
] as const;

/** Builds the viewer may read: their own, or every build for an administrator. */
function readableBuilds(viewer: User | undefined): Build[] {
  if (!viewer) return [];
  return [...builds.values()].filter((b) => b.owner_id === viewer.id || viewer.role === "admin");
}

/** Applies the `column=eq.value` filters of a PostgREST query. */
function filterRows(rows: Build[], params: URLSearchParams): Build[] {
  let result = rows;
  for (const [column, value] of params) {
    if (!value.startsWith("eq.")) continue;
    const wanted = value.slice(3);
    result = result.filter((row) => String(row[column as keyof Build]) === wanted);
  }
  return result;
}

function project(row: Build, params: URLSearchParams): Record<string, unknown> {
  const columns = (params.get("select") ?? "*").split(",").map((c) => c.trim());
  if (columns.includes("*")) return { ...row };
  const projected: Record<string, unknown> = {};
  for (const column of columns) {
    if (!(BUILD_COLUMNS as readonly string[]).includes(column)) {
      throw Object.assign(new Error(`permission denied for column ${column}`), { status: 401 });
    }
    projected[column] = row[column as keyof Build];
  }
  return projected;
}

function sendRows(
  request: IncomingMessage,
  response: ServerResponse,
  rows: Record<string, unknown>[],
  status = 200,
) {
  if (request.headers.accept?.includes("application/vnd.pgrst.object+json")) {
    if (rows.length !== 1) {
      return restError(
        response,
        406,
        "PGRST116",
        "JSON object requested, multiple (or no) rows returned",
      );
    }
    return send(response, status, rows[0]);
  }
  return send(response, status, rows);
}

function sortRows(rows: Build[], params: URLSearchParams): Build[] {
  const order = params.get("order");
  if (!order) return rows;
  const [column, direction] = order.split(".");
  const sign = direction === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const left = String(a[column as keyof Build]);
    const right = String(b[column as keyof Build]);
    return left < right ? -sign : left > right ? sign : 0;
  });
}

/** Deletes a design; builds.design_id references it `on delete set null`. */
function removeDesign(id: string) {
  designs.delete(id);
  for (const build of builds.values()) if (build.design_id === id) build.design_id = null;
}

function isGuitarType(value: unknown): value is Build["guitar_type"] {
  return value === "classical" || value === "steel_string";
}

/** One step change, as update_build_step applies it. Throws a message on bad input. */
function applyStepChange(build: Build, key: string, change: Record<string, unknown>) {
  if (!/^[A-Za-z0-9]{1,64}$/.test(key)) throw new Error("Invalid step key");
  const index = build.sequence_state.findIndex((entry) => entry.key === key);
  const stored = index >= 0 ? (build.sequence_state[index] as Record<string, unknown>) : {};
  const entry = {
    key,
    completed: stored.completed === true,
    notes: typeof stored.notes === "string" ? stored.notes : "",
    photos: Array.isArray(stored.photos) ? [...stored.photos] : [],
    measurements: Array.isArray(stored.measurements) ? [...stored.measurements] : [],
    ...(stored.record ? { record: structuredClone(stored.record) } : {}),
  } as {
    key: string;
    completed: boolean;
    notes: string;
    photos: unknown[];
    measurements: Record<string, unknown>[];
    record?: StepRecord;
  };
  // The limits of a technical record are left to the database's own tests.
  const record = () => {
    entry.record ??= { values: {}, others: [], remarks: "" };
    return entry.record;
  };

  switch (change.op) {
    case "set_record_value":
      if (change.value === null) delete record().values[String(change.field)];
      else record().values[String(change.field)] = change.value as number | string;
      break;
    case "put_record_other": {
      const other = change.other as StepRecordOther;
      const at = record().others.findIndex((o) => o.id === other.id);
      if (at >= 0) record().others[at] = other;
      else record().others.push(other);
      break;
    }
    case "remove_record_other":
      record().others = record().others.filter((o) => o.id !== change.id);
      break;
    case "set_record_remarks":
      record().remarks = String(change.remarks);
      break;
    case "set_completed":
      if (typeof change.completed !== "boolean") throw new Error("completed must be a boolean");
      entry.completed = change.completed;
      break;
    case "set_notes":
      if (typeof change.notes !== "string") throw new Error("notes must be text");
      entry.notes = change.notes;
      break;
    case "add_photos": {
      const photos = change.photos;
      if (!Array.isArray(photos) || photos.length === 0)
        throw new Error("photos must be a non-empty list");
      for (const photo of photos as Record<string, unknown>[]) {
        const name = String(photo.name);
        if (
          !/^[0-9]{1,16}_[A-Za-z0-9]{1,32}\.[A-Za-z0-9]{1,16}$/.test(name) ||
          !String(photo.url).endsWith(`/${build.id}/${key}/${name}`)
        ) {
          throw new Error("Invalid photo");
        }
        entry.photos.push({ url: photo.url, name: photo.name });
      }
      break;
    }
    case "remove_photo":
      entry.photos = entry.photos.filter((p) => (p as { name?: unknown }).name !== change.name);
      break;
    case "add_measurement": {
      const m = change.measurement as Record<string, unknown> | undefined;
      const description = typeof m?.description === "string" ? m.description.trim() : "";
      if (
        !m ||
        typeof m.id !== "string" ||
        !description ||
        typeof m.frequency !== "number" ||
        !isObject(m.spectrum) ||
        !rolesAreValid(m.roles)
      ) {
        throw new Error("Invalid measurement");
      }
      if (!spectrumRecordIsValid(m.spectrum)) throw new Error("Invalid spectrum");
      if (entry.measurements.some((other) => other.id === m.id))
        throw new Error("Duplicate measurement");
      entry.measurements.push({ ...m, description });
      break;
    }
    case "set_measurement_description": {
      const description = typeof change.description === "string" ? change.description.trim() : "";
      if (!description) throw new Error("Invalid description");
      const target = entry.measurements.find((m) => m.id === change.id);
      if (!target) throw new Error("Measurement not found");
      entry.measurements = entry.measurements.map((m) =>
        m === target ? { ...m, description } : m,
      );
      break;
    }
    case "remove_measurement":
      entry.measurements = entry.measurements.filter((m) => m.id !== change.id);
      break;
    default:
      throw new Error("Unknown operation");
  }
  if (index >= 0) build.sequence_state[index] = entry;
  else build.sequence_state.push(entry);
  build.updated_at = new Date().toISOString();
  return entry;
}

// Mirrors public.spectrum_record_is_valid and public.measurement_roles_are_valid
// (supabase/migrations/20261104120000_spectrum_record_checks.sql).
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function numbers(value: unknown): number[] | null {
  return Array.isArray(value) && value.every((x) => typeof x === "number") ? value : null;
}

function spectrumRecordIsValid(record: Record<string, unknown>): boolean {
  const frequencies = numbers(record.frequencies);
  const magnitudes = numbers(record.magnitudes);
  const magnitudesDb = numbers(record.magnitudesDb);
  const { sampleRate, fftSize, binWidth } = record;
  if (!frequencies || !magnitudes || !magnitudesDb) return false;
  if (
    typeof sampleRate !== "number" ||
    typeof fftSize !== "number" ||
    typeof binWidth !== "number"
  ) {
    return false;
  }
  const n = frequencies.length;
  return (
    n >= 1 &&
    n <= 1024 &&
    magnitudes.length === n &&
    magnitudesDb.length === n &&
    frequencies.every((f, i) => f > 0 && f <= 2000 && (i === 0 || f > (frequencies[i - 1] ?? 0))) &&
    magnitudes.every((m) => m >= 0) &&
    sampleRate > 0 &&
    Number.isInteger(Math.log2(fftSize)) &&
    fftSize <= 32768 &&
    Math.abs(binWidth - sampleRate / fftSize) <= 1e-9 * binWidth
  );
}

function rolesAreValid(roles: unknown): boolean {
  if (roles === undefined || roles === null) return true;
  if (!isObject(roles)) return false;
  const optionalQ = (q: unknown) => q === null || (typeof q === "number" && q > 0);
  return Object.entries(roles).every(
    ([name, role]) =>
      ["air", "top", "back"].includes(name) &&
      isObject(role) &&
      Object.keys(role).sort().join(",") === "decayQ,frequency,level,origin,spectralQ" &&
      typeof role.frequency === "number" &&
      role.frequency >= 30 &&
      role.frequency <= 1000 &&
      typeof role.level === "number" &&
      optionalQ(role.spectralQ) &&
      optionalQ(role.decayQ) &&
      (role.origin === "auto" || role.origin === "user"),
  );
}

// ---------------------------------------------------------------------------
// Wood panels (mirrors supabase/migrations/20261104130000_wood_panels.sql)
// ---------------------------------------------------------------------------

const WOOD_INPUTS = [
  "sample_length_mm",
  "sample_width_mm",
  "sample_thickness_mm",
  "sample_mass_g",
  "freq_longitudinal_hz",
  "freq_cross_grain_hz",
  "freq_diagonal_hz",
  "plate_length_mm",
  "plate_width_mm",
  "stiffness_parameter",
] as const;
type WoodInput = (typeof WOOD_INPUTS)[number];
const WOOD_WRITABLE: readonly string[] = ["name", ...WOOD_INPUTS, "spectra"];
const WOOD_SPECTRUM_KEYS = ["longitudinal", "crossGrain", "diagonal"];

interface WoodPanel extends Record<WoodInput, number> {
  id: string;
  owner_id: string | null;
  name: string;
  spectra: Record<string, unknown>;
  e_long_gpa: number;
  e_cross_gpa: number;
  g_lc_gpa: number;
  target_thickness_mm: number;
  estimated_mass_g: number;
  created_at: string;
  updated_at: string;
}

/** The generated results snapshot, computed with the same formulas as the database. */
function withSnapshot(
  panel: Omit<
    WoodPanel,
    "e_long_gpa" | "e_cross_gpa" | "g_lc_gpa" | "target_thickness_mm" | "estimated_mass_g"
  >,
): WoodPanel {
  const result = woodProperties({
    lengthMm: panel.sample_length_mm,
    widthMm: panel.sample_width_mm,
    thicknessMm: panel.sample_thickness_mm,
    massG: panel.sample_mass_g,
    fLongHz: panel.freq_longitudinal_hz,
    fCrossHz: panel.freq_cross_grain_hz,
    fDiagHz: panel.freq_diagonal_hz,
    plateLengthMm: panel.plate_length_mm,
    plateWidthMm: panel.plate_width_mm,
    stiffness: panel.stiffness_parameter,
  });
  return {
    ...panel,
    e_long_gpa: result.eLong,
    e_cross_gpa: result.eCross,
    g_lc_gpa: result.gLc,
    target_thickness_mm: result.targetThickness,
    estimated_mass_g: result.estimatedMass,
  };
}

/** The wood checks of the migration: a non-blank name, finite positive inputs, valid spectra. */
function woodRefusal(panel: Record<string, unknown>): string | null {
  if (typeof panel.name !== "string" || !/\S/.test(panel.name)) return "name";
  for (const column of WOOD_INPUTS) {
    const value = panel[column];
    if (typeof value !== "number" || !(value > 0) || !Number.isFinite(value)) return column;
  }
  const spectra = panel.spectra;
  if (!isObject(spectra)) return "spectra";
  for (const [key, record] of Object.entries(spectra)) {
    if (!WOOD_SPECTRUM_KEYS.includes(key) || !isObject(record) || !spectrumRecordIsValid(record)) {
      return "spectra";
    }
  }
  return null;
}

function eqFilter<T extends object>(rows: T[], params: URLSearchParams): T[] {
  return [...params].reduce((result, [column, value]) => {
    const cell = (row: T) => String((row as Record<string, unknown>)[column]);
    if (value.startsWith("eq.")) return result.filter((row) => cell(row) === value.slice(3));
    // in.(a,b,"c d"): one of the listed values.
    if (value.startsWith("in.(") && value.endsWith(")")) {
      const list = value
        .slice(4, -1)
        .split(",")
        .map((item) => item.replace(/^"(.*)"$/, "$1"));
      return result.filter((row) => list.includes(cell(row)));
    }
    return result;
  }, rows);
}

function orderRows<T extends object>(rows: T[], params: URLSearchParams): T[] {
  const order = params.get("order");
  if (!order) return rows;
  const [column = "", direction] = order.split(".");
  const sign = direction === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const left = String((a as Record<string, unknown>)[column]);
    const right = String((b as Record<string, unknown>)[column]);
    return left < right ? -sign : left > right ? sign : 0;
  });
}

function projectColumns(row: object, params: URLSearchParams): Record<string, unknown> {
  const columns = (params.get("select") ?? "*").split(",").map((c) => c.trim());
  const record = row as Record<string, unknown>;
  if (columns.includes("*")) return { ...record };
  return Object.fromEntries(columns.map((column) => [column, record[column]]));
}

async function handleWoodPanels(request: IncomingMessage, response: ServerResponse, url: URL) {
  const viewer = bearerUser(request);
  const params = url.searchParams;
  if (!viewer) return restError(response, 401, "42501", "permission denied for table wood_panels");
  const readable = [...woodPanels.values()].filter(
    (panel) => panel.owner_id === viewer.id || viewer.role === "admin",
  );
  const owned = (rows: WoodPanel[]) => rows.filter((panel) => panel.owner_id === viewer.id);
  switch (request.method) {
    case "GET": {
      if (config.failWoodList && params.has("order")) {
        return restError(response, 500, "XX000", "fake-supabase: wood list failure");
      }
      if (config.failWoodLoad && params.has("id")) {
        return restError(response, 500, "XX000", "fake-supabase: wood load failure");
      }
      const rows = orderRows(eqFilter(readable, params), params);
      return sendRows(
        request,
        response,
        rows.map((row) => projectColumns(row, params)),
      );
    }
    case "POST": {
      if (config.woodSaveDelayMs > 0) await delay(config.woodSaveDelayMs);
      const input = await body(request);
      if (Object.keys(input).some((column) => !WOOD_WRITABLE.includes(column))) {
        return restError(response, 401, "42501", "permission denied for table wood_panels");
      }
      if (config.failWoodSave)
        return restError(response, 500, "XX000", "fake-supabase: wood save failure");
      const candidate = { stiffness_parameter: 75, spectra: {}, ...input };
      const refusal = woodRefusal(candidate);
      if (refusal)
        return restError(response, 400, "23514", `violates check constraint on ${refusal}`);
      const now = new Date().toISOString();
      const panel = withSnapshot({
        ...(candidate as Record<WoodInput, number> & {
          name: string;
          spectra: Record<string, unknown>;
        }),
        id: randomUUID(),
        owner_id: viewer.id,
        created_at: now,
        updated_at: now,
      });
      woodPanels.set(panel.id, panel);
      return sendRows(request, response, [projectColumns(panel, params)], 201);
    }
    case "PATCH": {
      if (config.woodSaveDelayMs > 0) await delay(config.woodSaveDelayMs);
      const input = await body(request);
      if (Object.keys(input).some((column) => !WOOD_WRITABLE.includes(column))) {
        return restError(response, 401, "42501", "permission denied for table wood_panels");
      }
      if (config.failWoodSave)
        return restError(response, 500, "XX000", "fake-supabase: wood save failure");
      const rows = owned(eqFilter(readable, params));
      for (const row of rows) {
        const refusal = woodRefusal({ ...row, ...input });
        if (refusal)
          return restError(response, 400, "23514", `violates check constraint on ${refusal}`);
      }
      const updated = rows.map((row) => {
        const {
          e_long_gpa,
          e_cross_gpa,
          g_lc_gpa,
          target_thickness_mm,
          estimated_mass_g,
          ...stored
        } = row;
        const next = withSnapshot({ ...stored, ...input, updated_at: new Date().toISOString() });
        woodPanels.set(next.id, next);
        return next;
      });
      return sendRows(
        request,
        response,
        updated.map((row) => projectColumns(row, params)),
      );
    }
    case "DELETE": {
      if (config.failWoodDelete)
        return restError(response, 500, "XX000", "fake-supabase: wood delete failure");
      const rows = owned(eqFilter(readable, params));
      for (const row of rows) {
        woodPanels.delete(row.id);
        unlinkPanel(row.id);
      }
      return sendRows(
        request,
        response,
        rows.map((row) => projectColumns(row, params)),
      );
    }
    default:
      return restError(response, 405, "PGRST000", "method not allowed");
  }
}

/** Seeds a panel from a test request: the owner's email, a name and the ten inputs. */
function seededPanel(input: Record<string, unknown>, ownerId: string | null): WoodPanel {
  const created = String(input.created_at ?? new Date().toISOString());
  const values = Object.fromEntries(
    WOOD_INPUTS.map((column) => [
      column,
      Number(input[column] ?? (column === "stiffness_parameter" ? 75 : 1)),
    ]),
  ) as Record<WoodInput, number>;
  return withSnapshot({
    ...values,
    id: String(input.id ?? randomUUID()),
    owner_id: ownerId,
    name: String(input.name),
    spectra: isObject(input.spectra) ? input.spectra : {},
    created_at: created,
    updated_at: created,
  });
}

// ---------------------------------------------------------------------------
// Guitar designs (mirrors supabase/migrations/20261212120000_guitar_designs.sql and
// 20261213120000_guitar_design_depths.sql)
// ---------------------------------------------------------------------------

const DESIGN_VALUE_COLUMNS: Record<DesignField, string> = {
  bodyLength: "body_length_mm",
  upperBoutWidth: "upper_bout_width_mm",
  waistWidth: "waist_width_mm",
  lowerBoutWidth: "lower_bout_width_mm",
  upperBoutPosition: "upper_bout_position_mm",
  waistPosition: "waist_position_mm",
  lowerBoutPosition: "lower_bout_position_mm",
  depthNeck: "depth_neck_mm",
  depthTail: "depth_tail_mm",
  soundholeDiameter: "soundhole_diameter_mm",
  soundholePosition: "soundhole_position_mm",
  scaleLength: "scale_length_mm",
  bodyJoinFret: "body_join_fret",
  fretCount: "fret_count",
  nutWidth: "nut_width_mm",
  fretboardWidth12: "fretboard_width_12_mm",
  compTreble: "comp_treble_mm",
  compBass: "comp_bass_mm",
  saddleSpacing: "saddle_spacing_mm",
  headstockLength: "headstock_length_mm",
  headstockWidth: "headstock_width_mm",
};
/**
 * The wood slots (supabase/migrations/20261215120000_design_woods.sql) and the trim slots
 * (20261219120000_design_trim.sql); each slot's name is its parts category.
 */
const PART_SLOTS = [...WOOD_SLOTS, ...TRIM_SLOTS] as const;
const SLOT_COLUMNS = Object.fromEntries(
  PART_SLOTS.map((slot) => [slot, `${slot}_part_id`]),
) as Record<(typeof PART_SLOTS)[number], string>;
/** The pickguard's position and its ranges (design-trim). */
const POSITION_COLUMNS = {
  pickguard_offset_x_mm: PICKGUARD_OFFSET,
  pickguard_offset_y_mm: PICKGUARD_OFFSET,
  pickguard_rotation_deg: PICKGUARD_ROTATION,
} as const;
/** The neck details' columns and their defaults (20261221120000_neck_details.sql). */
const NECK_DEFAULT_COLUMNS = {
  heel_style: "rounded",
  heel_length_mm: 80,
  heel_gap_mm: 2,
  volute: false,
  volute_length_mm: 45,
  headstock_face_veneer: null,
  headstock_back_veneer: null,
  heel_cap: null,
} as const;
const NECK_RANGES = {
  heel_length_mm: HEEL_LENGTH,
  heel_gap_mm: HEEL_GAP,
  volute_length_mm: VOLUTE_LENGTH,
} as const;

/** The neck details' checks; a column left out of an insert takes its default. */
function neckRefusal(row: Record<string, unknown>): string | null {
  const value = (column: keyof typeof NECK_DEFAULT_COLUMNS) =>
    row[column] === undefined ? NECK_DEFAULT_COLUMNS[column] : row[column];
  if (!(HEEL_STYLES as readonly unknown[]).includes(value("heel_style"))) {
    return "guitar_designs_heel_style_valid";
  }
  for (const [column, limit] of Object.entries(NECK_RANGES)) {
    const v = value(column as keyof typeof NECK_RANGES);
    if (typeof v !== "number" || !(v >= limit.min && v <= limit.max)) return column;
  }
  if (typeof value("volute") !== "boolean") return "volute";
  for (const column of ["headstock_face_veneer", "headstock_back_veneer", "heel_cap"] as const) {
    const v = value(column);
    if (v !== null && !(VENEER_SPECIES as readonly unknown[]).includes(v)) return column;
  }
  return null;
}

const DESIGN_UPDATABLE: readonly string[] = [
  "name",
  "body_shape",
  "curve",
  "headstock_shape",
  "headstock_outline",
  "bridge_shape",
  "bridge_outline",
  ...Object.values(DESIGN_VALUE_COLUMNS),
  ...Object.values(SLOT_COLUMNS),
  ...Object.keys(POSITION_COLUMNS),
  "no_pickguard",
  "no_back_strip",
  ...Object.keys(NECK_DEFAULT_COLUMNS),
];
const DESIGN_INSERTABLE: readonly string[] = [...DESIGN_UPDATABLE, "guitar_type"];

interface Design extends Record<string, unknown> {
  id: string;
  owner_id: string;
  name: string;
  guitar_type: GuitarType;
  body_shape: BodyShapeId | "traced";
  curve: unknown;
  created_at: string;
  updated_at: string;
}

/** The migration's checks: the name, type, shape, curve, ranges and rules between fields. */
function designRefusal(row: Record<string, unknown>): string | null {
  if (typeof row.name !== "string" || !/\S/.test(row.name)) return "name";
  if (row.guitar_type !== "classical" && row.guitar_type !== "steel_string") return "guitar_type";
  if (!["classical", "orchestra", "dreadnought", "traced"].includes(String(row.body_shape))) {
    return "body_shape";
  }
  if (!curveIsValid(row.curve)) return "curve";
  // supabase/migrations/20261217120000_part_shapes.sql
  if (!(HEADSTOCK_SHAPES as readonly unknown[]).includes(row.headstock_shape)) {
    return "headstock_shape";
  }
  if (!(BRIDGE_SHAPES as readonly unknown[]).includes(row.bridge_shape)) return "bridge_shape";
  const outline = row.headstock_outline ?? null;
  if (outline !== null && !headstockOutlineIsValid(outline)) return "headstock_outline";
  if ((row.headstock_shape === "traced") !== (outline !== null)) return "headstock_outline";
  // supabase/migrations/20261222120000_traced_bridge.sql
  const bridge = row.bridge_outline ?? null;
  if (bridge !== null && !bridgeOutlineIsValid(bridge)) return "bridge_outline";
  if ((row.bridge_shape === "traced") !== (bridge !== null)) return "bridge_outline";
  const input = Object.fromEntries(
    DESIGN_FIELDS.map((field) => {
      const value = row[DESIGN_VALUE_COLUMNS[field]];
      return [field, typeof value === "number" ? value : null];
    }),
  ) as Record<DesignField, number | null>;
  const result = validateDesign(input);
  if (!result.valid) return result.errors[0]?.code ?? "value";
  for (const [column, limit] of Object.entries(POSITION_COLUMNS)) {
    // Absent on an insert that leaves the column at its default, 0.
    const value = row[column] === undefined ? 0 : row[column];
    if (typeof value !== "number" || !(value >= limit.min && value <= limit.max)) return column;
  }
  // 20261220120000_no_pickguard.sql: no pickguard, and never with a pickguard part.
  const none = row.no_pickguard === undefined ? false : row.no_pickguard;
  if (typeof none !== "boolean") return "no_pickguard";
  if (none && row.pickguard_part_id != null) return "guitar_designs_no_pickguard_alone";
  // 20261225120000_no_back_strip.sql.
  if (row.no_back_strip !== undefined && typeof row.no_back_strip !== "boolean") {
    return "no_back_strip";
  }
  return neckRefusal(row);
}

/** The check_design_woods trigger: each slot holds one of the owner's parts of its category. */
function slotRefusal(row: Record<string, unknown>, ownerId: string): string | null {
  for (const slot of PART_SLOTS) {
    const id = row[SLOT_COLUMNS[slot]];
    if (id === null || id === undefined) continue;
    const part = parts.get(String(id));
    if (!part || part.owner_id !== ownerId || part.category !== slot) return SLOT_COLUMNS[slot];
  }
  return null;
}

/** Empties the slots that hold a deleted part, or a part no longer in the slot's category. */
function clearSlots(partId: string, category: string | null) {
  for (const design of designs.values()) {
    for (const slot of PART_SLOTS) {
      if (design[SLOT_COLUMNS[slot]] === partId && category !== slot) {
        design[SLOT_COLUMNS[slot]] = null;
      }
    }
  }
}

/** A design row at the defaults of its type and shape, with `input` over it. */
function designRow(input: Record<string, unknown>, ownerId: string): Design {
  const guitarType = (input.guitar_type ?? "steel_string") as GuitarType;
  const shape = (input.body_shape ?? "orchestra") as BodyShapeId | "traced";
  // A traced design has no defaults of its own: the Orchestra's stand in, overridden by `input`.
  const defaults = newDesignValues(guitarType, shape === "traced" ? "orchestra" : shape);
  const created = String(input.created_at ?? new Date().toISOString());
  const values = Object.fromEntries(
    DESIGN_FIELDS.map((field) => [DESIGN_VALUE_COLUMNS[field], defaults[field]]),
  );
  const slots = Object.fromEntries(PART_SLOTS.map((slot) => [SLOT_COLUMNS[slot], null]));
  return {
    ...values,
    ...slots,
    pickguard_offset_x_mm: 0,
    pickguard_offset_y_mm: 0,
    pickguard_rotation_deg: 0,
    no_pickguard: false,
    no_back_strip: false,
    ...NECK_DEFAULT_COLUMNS,
    curve: defaults.curve,
    headstock_shape: "paddle",
    headstock_outline: null,
    bridge_shape: BRIDGE_DEFAULT[guitarType],
    bridge_outline: null,
    ...input,
    id: String(input.id ?? randomUUID()),
    owner_id: ownerId,
    name: String(input.name),
    guitar_type: guitarType,
    body_shape: shape,
    created_at: created,
    updated_at: String(input.updated_at ?? created),
  };
}

async function handleDesigns(request: IncomingMessage, response: ServerResponse, url: URL) {
  const viewer = bearerUser(request);
  const params = url.searchParams;
  const denied = () =>
    restError(response, 401, "42501", "permission denied for table guitar_designs");
  if (!viewer) return denied();
  const readable = [...designs.values()].filter(
    (design) => design.owner_id === viewer.id || viewer.role === "admin",
  );
  const owned = (rows: Design[]) => rows.filter((design) => design.owner_id === viewer.id);
  switch (request.method) {
    case "GET": {
      if (config.failDesignList && params.has("order")) {
        return restError(response, 500, "XX000", "fake-supabase: design list failure");
      }
      const rows = orderRows(eqFilter(readable, params), params);
      return sendRows(
        request,
        response,
        rows.map((row) => projectColumns(row, params)),
      );
    }
    case "POST": {
      if (config.designInsertDelayMs > 0) await delay(config.designInsertDelayMs);
      const input = await body(request);
      if (Object.keys(input).some((column) => !DESIGN_INSERTABLE.includes(column))) return denied();
      if (config.failDesignInsert) {
        return restError(response, 500, "XX000", "fake-supabase: design insert failure");
      }
      const refusal = designRefusal(input);
      if (refusal) {
        return restError(response, 400, "23514", `violates check constraint ${refusal}`);
      }
      const now = new Date().toISOString();
      const design = designRow({ ...input, created_at: now }, viewer.id);
      const wrongSlot = slotRefusal(design, viewer.id);
      if (wrongSlot) {
        return restError(response, 400, "23514", `${wrongSlot} must be one of the owner's parts`);
      }
      designs.set(design.id, design);
      return sendRows(request, response, [projectColumns(design, params)], 201);
    }
    case "PATCH": {
      if (config.designUpdateDelayMs > 0) await delay(config.designUpdateDelayMs);
      const input = await body(request);
      if (Object.keys(input).some((column) => !DESIGN_UPDATABLE.includes(column))) return denied();
      if (config.failDesignUpdate) {
        return restError(response, 500, "XX000", "fake-supabase: design update failure");
      }
      const rows = owned(eqFilter(readable, params));
      for (const row of rows) {
        const refusal = designRefusal({ ...row, ...input });
        if (refusal) {
          return restError(response, 400, "23514", `violates check constraint ${refusal}`);
        }
        const wrongSlot = slotRefusal({ ...row, ...input }, row.owner_id);
        if (wrongSlot) {
          return restError(response, 400, "23514", `${wrongSlot} must be one of the owner's parts`);
        }
      }
      const updated = rows.map((row) => {
        const next: Design = { ...row, ...input, updated_at: new Date().toISOString() };
        designs.set(next.id, next);
        return next;
      });
      return sendRows(
        request,
        response,
        updated.map((row) => projectColumns(row, params)),
      );
    }
    case "DELETE": {
      if (config.failDesignDelete) {
        return restError(response, 500, "XX000", "fake-supabase: design delete failure");
      }
      const rows = owned(eqFilter(readable, params));
      for (const row of rows) removeDesign(row.id);
      return sendRows(
        request,
        response,
        rows.map((row) => projectColumns(row, params)),
      );
    }
    default:
      return restError(response, 405, "PGRST000", "method not allowed");
  }
}

// ---------------------------------------------------------------------------
// Parts (mirrors supabase/migrations/20261214120000_parts.sql)
// ---------------------------------------------------------------------------

interface Part extends Record<string, unknown> {
  id: string;
  owner_id: string;
  name: string;
  category: PartCategory;
  species: string | null;
  length_mm: number | null;
  width_mm: number | null;
  thickness_mm: number | null;
  pieces: number;
  wood_panel_id: string | null;
  notes: string | null;
  photos: string[];
  motif: unknown;
  created_at: string;
  updated_at: string;
}

const PART_WRITABLE: readonly string[] = [
  "name",
  "category",
  "species",
  "length_mm",
  "width_mm",
  "thickness_mm",
  "pieces",
  "wood_panel_id",
  "notes",
  "photos",
  "motif",
];

/** The migration's checks on a part row, by constraint, or null when it holds. */
function partRefusal(row: Record<string, unknown>): string | null {
  if (typeof row.name !== "string" || !/\S/.test(row.name)) return "parts_name_check";
  if (!isPartCategory(row.category)) return "parts_category_check";
  if (row.species != null && !isSpecies(row.species)) return "parts_species_check";
  if (row.pieces !== 1 && row.pieces !== 2) return "parts_pieces_check";
  const entry = (value: unknown) => (value == null ? "" : String(value));
  const result = validatePart({
    name: row.name,
    category: row.category,
    species: "",
    length: entry(row.length_mm),
    width: entry(row.width_mm),
    thickness: entry(row.thickness_mm),
    pieces: "1",
    woodPanelId: "",
    notes: "",
  });
  if (!result.valid) return `parts_${result.errors[0]?.field}_mm_check`;
  if (typeof row.notes === "string" && [...row.notes].length > PART_LIMITS.notes) {
    return "parts_notes_check";
  }
  if (!isWoodCategory(row.category) && (row.species != null || row.wood_panel_id != null)) {
    return "parts_wood_fields";
  }
  const photos = row.photos;
  if (
    !Array.isArray(photos) ||
    photos.length > PART_LIMITS.photos ||
    new Set(photos).size !== photos.length ||
    !photos.every((name) => typeof name === "string" && PHOTO_NAME.test(name))
  ) {
    return "parts_photos_valid";
  }
  // supabase/migrations/20261219120000_design_trim.sql: part_motif_is_valid.
  if (row.motif != null && !readMotif(String(row.category), photos as string[], row.motif)) {
    return "parts_motif_valid";
  }
  return null;
}

/** The clear_stale_motif trigger: a new category or a removed photo clears unchanged marks. */
function clearStaleMotif(before: Part, next: Record<string, unknown>): Record<string, unknown> {
  const motif = next.motif as { photo?: unknown } | null | undefined;
  if (motif == null || JSON.stringify(motif) !== JSON.stringify(before.motif)) return next;
  const photos = (next.photos ?? before.photos) as string[];
  if (next.category !== before.category || !photos.includes(String(motif.photo))) {
    return { ...next, motif: null };
  }
  return next;
}

/** The insert and update policies: a part links only to one of its owner's panels. */
function ownsPanelLink(row: Record<string, unknown>, viewer: User): boolean {
  return (
    row.wood_panel_id == null || woodPanels.get(String(row.wood_panel_id))?.owner_id === viewer.id
  );
}

function partRow(input: Record<string, unknown>, ownerId: string): Part {
  const created = String(input.created_at ?? new Date().toISOString());
  return {
    species: null,
    length_mm: null,
    width_mm: null,
    thickness_mm: null,
    pieces: 1,
    wood_panel_id: null,
    notes: null,
    photos: [],
    motif: null,
    ...input,
    id: String(input.id ?? randomUUID()),
    owner_id: ownerId,
    name: String(input.name),
    category: input.category as PartCategory,
    created_at: created,
    updated_at: String(input.updated_at ?? created),
  };
}

async function handleParts(request: IncomingMessage, response: ServerResponse, url: URL) {
  const viewer = bearerUser(request);
  const params = url.searchParams;
  const denied = () => restError(response, 401, "42501", "permission denied for table parts");
  const policy = () =>
    restError(
      response,
      403,
      "42501",
      'new row violates row-level security policy for table "parts"',
    );
  if (!viewer) return denied();
  // Owners only, administrators included (Part Ownership).
  const own = [...parts.values()].filter((part) => part.owner_id === viewer.id);
  const refuse = (refusal: string) =>
    restError(response, 400, "23514", `violates check constraint "${refusal}"`);
  switch (request.method) {
    case "GET": {
      if (config.failPartList && params.has("order")) {
        return restError(response, 500, "XX000", "fake-supabase: part list failure");
      }
      const rows = orderRows(eqFilter(own, params), params);
      return sendRows(
        request,
        response,
        rows.map((row) => projectColumns(row, params)),
      );
    }
    case "POST": {
      if (config.partInsertDelayMs > 0) await delay(config.partInsertDelayMs);
      const input = await body(request);
      if (
        Object.keys(input).some((column) => !PART_WRITABLE.includes(column) || column === "motif")
      ) {
        return denied();
      }
      if (config.failPartInsert) {
        return restError(response, 500, "XX000", "fake-supabase: part insert failure");
      }
      const part = partRow({ ...input, created_at: new Date().toISOString() }, viewer.id);
      const refusal = partRefusal(part);
      if (refusal) return refuse(refusal);
      if (!ownsPanelLink(part, viewer)) return policy();
      parts.set(part.id, part);
      return sendRows(request, response, [projectColumns(part, params)], 201);
    }
    case "PATCH": {
      if (config.partUpdateDelayMs > 0) await delay(config.partUpdateDelayMs);
      const input = await body(request);
      if (Object.keys(input).some((column) => !PART_WRITABLE.includes(column))) return denied();
      if (config.failPartUpdate) {
        return restError(response, 500, "XX000", "fake-supabase: part update failure");
      }
      const rows = eqFilter(own, params);
      for (const row of rows) {
        const refusal = partRefusal(clearStaleMotif(row, { ...row, ...input }));
        if (refusal) return refuse(refusal);
        if (!ownsPanelLink({ ...row, ...input }, viewer)) return policy();
      }
      const updated = rows.map((row) => {
        const next = {
          ...clearStaleMotif(row, { ...row, ...input }),
          updated_at: new Date().toISOString(),
        } as Part;
        parts.set(next.id, next);
        if (next.category !== row.category) clearSlots(next.id, next.category);
        return next;
      });
      return sendRows(
        request,
        response,
        updated.map((row) => projectColumns(row, params)),
      );
    }
    case "DELETE": {
      if (config.failPartDelete) {
        return restError(response, 500, "XX000", "fake-supabase: part delete failure");
      }
      const rows = eqFilter(own, params);
      for (const row of rows) {
        parts.delete(row.id);
        clearSlots(row.id, null);
      }
      return sendRows(
        request,
        response,
        rows.map((row) => projectColumns(row, params)),
      );
    }
    default:
      return restError(response, 405, "PGRST000", "method not allowed");
  }
}

/** Deleting a wood panel clears the parts linked to it (`on delete set null`). */
function unlinkPanel(panelId: string) {
  for (const part of parts.values()) {
    if (part.wood_panel_id === panelId) parts.set(part.id, { ...part, wood_panel_id: null });
  }
}

// ---------------------------------------------------------------------------
// Storage (step-photos bucket)
// ---------------------------------------------------------------------------

const BUCKET = "step-photos";

/** Whether `path` is <build id>/<step key>/<file> for a build the user owns. */
function ownsPhotoPath(user: User | undefined, path: string): boolean {
  const parts = path.split("/");
  if (!user || parts.length !== 3 || !/^[A-Za-z0-9]{1,64}$/.test(parts[1] ?? "")) return false;
  return builds.get(parts[0] ?? "")?.owner_id === user.id;
}

/** The file part of a multipart upload (storage-js sends Blobs as form data). */
function filePart(raw: Buffer, contentType: string) {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType);
  if (!boundary) return { fileName: "", contentType, data: raw };
  const text = raw.toString("latin1");
  const marker = `--${boundary[1] ?? boundary[2]}`;
  for (const part of text.split(marker)) {
    const headerEnd = part.indexOf("\r\n\r\n");
    if (headerEnd < 0) continue;
    const headers = part.slice(0, headerEnd);
    const fileName = /filename="([^"]*)"/.exec(headers)?.[1];
    if (fileName === undefined) continue;
    const type = /content-type:\s*([^\r\n]+)/i.exec(headers)?.[1] ?? "application/octet-stream";
    const content = part.slice(headerEnd + 4, part.length - 2);
    return { fileName, contentType: type.trim(), data: Buffer.from(content, "latin1") };
  }
  return { fileName: "", contentType: "application/octet-stream", data: Buffer.alloc(0) };
}

function storageError(response: ServerResponse, status: number, error: string, message: string) {
  send(response, status, { statusCode: String(status), error, message });
}

async function handleBuilds(request: IncomingMessage, response: ServerResponse, url: URL) {
  const viewer = bearerUser(request);
  const params = url.searchParams;
  switch (request.method) {
    case "GET": {
      if (config.failBuildList && params.has("order")) {
        return restError(response, 500, "XX000", "fake-supabase: list failure");
      }
      const sorted = sortRows(filterRows(readableBuilds(viewer), params), params);
      const limit = params.get("limit");
      const rows = limit === null ? sorted : sorted.slice(0, Number(limit));
      return sendRows(
        request,
        response,
        rows.map((row) => project(row, params)),
      );
    }
    case "POST": {
      if (config.buildInsertDelayMs > 0) await delay(config.buildInsertDelayMs);
      const input = await body(request);
      if (!viewer) return restError(response, 401, "42501", "permission denied for table builds");
      if (config.failBuildInsert)
        return restError(response, 500, "XX000", "fake-supabase: insert failure");
      const allowed = ["name", "guitar_type", "bobo_neck"];
      if (Object.keys(input).some((column) => !allowed.includes(column))) {
        return restError(response, 401, "42501", "permission denied for table builds");
      }
      if (!isGuitarType(input.guitar_type)) {
        return restError(response, 403, "42501", "new row violates row-level security policy");
      }
      if (typeof input.name !== "string" || !/\S/.test(input.name)) {
        return restError(response, 400, "23514", "violates check constraint builds_name_not_blank");
      }
      const now = new Date().toISOString();
      const build: Build = {
        id: randomUUID(),
        owner_id: viewer.id,
        name: input.name,
        guitar_type: input.guitar_type,
        bobo_neck: input.bobo_neck === true,
        sequence_state: [],
        share_enabled: false,
        share_token: null,
        share_design: false,
        share_locale: "fr",
        design_id: null,
        created_at: now,
        updated_at: now,
      };
      builds.set(build.id, build);
      return sendRows(request, response, [project(build, params)], 201);
    }
    case "PATCH": {
      const input = await body(request);
      const allowed = ["guitar_type", "bobo_neck", "design_id", "share_design", "share_locale"];
      if (!viewer || Object.keys(input).some((column) => !allowed.includes(column))) {
        return restError(response, 401, "42501", "permission denied for table builds");
      }
      const rows = filterRows(readableBuilds(viewer), params).filter(
        (b) => b.owner_id === viewer.id,
      );
      if ("share_design" in input && config.failShareDesign) {
        return restError(response, 500, "XX000", "fake-supabase: share design failure");
      }
      // builds_share_locale_check.
      if ("share_locale" in input && input.share_locale !== "en" && input.share_locale !== "fr") {
        return restError(response, 400, "23514", "builds_share_locale_check");
      }
      if ("guitar_type" in input && !isGuitarType(input.guitar_type)) {
        return restError(response, 403, "42501", "new row violates row-level security policy");
      }
      // builds_check_design: the design must exist and belong to the build's owner.
      if ("design_id" in input && input.design_id !== null) {
        const design = designs.get(String(input.design_id));
        if (rows.some((row) => design?.owner_id !== row.owner_id)) {
          return restError(response, 400, "23514", "design must be one of the owner's designs");
        }
      }
      for (const row of rows) {
        if ("design_id" in input) row.design_id = (input.design_id ?? null) as string | null;
        if ("guitar_type" in input) row.guitar_type = input.guitar_type as Build["guitar_type"];
        if ("bobo_neck" in input) row.bobo_neck = input.bobo_neck === true;
        if ("share_design" in input) row.share_design = input.share_design === true;
        if ("share_locale" in input) row.share_locale = input.share_locale as Build["share_locale"];
        row.updated_at = new Date().toISOString();
      }
      return sendRows(
        request,
        response,
        rows.map((row) => project(row, params)),
      );
    }
    case "DELETE": {
      if (config.failBuildDelete)
        return restError(response, 500, "XX000", "fake-supabase: delete failure");
      const rows = viewer
        ? filterRows(readableBuilds(viewer), params).filter((b) => b.owner_id === viewer.id)
        : [];
      for (const row of rows) {
        builds.delete(row.id);
        summaries.delete(row.id);
      }
      return sendRows(
        request,
        response,
        rows.map((row) => project(row, params)),
      );
    }
    default:
      return restError(response, 405, "PGRST000", "method not allowed");
  }
}

// ---------------------------------------------------------------------------
// Technical summaries (mirrors supabase/migrations/20270102120000_build_summaries.sql)
// and the AI service that writes them (the Gemini Interactions API).
// ---------------------------------------------------------------------------

interface Summary {
  build_id: string;
  owner_id: string;
  locale: string;
  workshop: string;
  post: string;
  cards: Record<string, unknown>;
  written_at: string;
  updated_at: string;
}
const SUMMARY_WRITABLE = ["build_id", "locale", "workshop", "post", "cards", "written_at"];
const AI_DAILY_LIMIT = 20;

async function handleSummaries(request: IncomingMessage, response: ServerResponse, url: URL) {
  const viewer = bearerUser(request);
  const params = url.searchParams;
  const denied = () =>
    restError(response, 401, "42501", "permission denied for table build_summaries");
  if (!viewer) return denied();
  const readable = [...summaries.values()].filter(
    (summary) => summary.owner_id === viewer.id || viewer.role === "admin",
  );
  const sendSummaries = (rows: Summary[], status = 200) =>
    sendRows(
      request,
      response,
      rows.map((row) => projectColumns(row, params)),
      status,
    );
  if (request.method === "GET") {
    const limit = Number(params.get("limit") ?? Number.POSITIVE_INFINITY);
    return sendSummaries(orderRows(eqFilter(readable, params), params).slice(0, limit));
  }
  const input = await body(request);
  if (Object.keys(input).some((column) => !SUMMARY_WRITABLE.includes(column))) return denied();
  const now = new Date().toISOString();
  if (request.method === "POST") {
    const build = builds.get(String(input.build_id));
    if (build?.owner_id !== viewer.id) return denied();
    const row: Summary = {
      workshop: "",
      written_at: now,
      ...summaries.get(build.id),
      ...(input as Pick<Summary, "locale" | "post" | "cards">),
      build_id: build.id,
      owner_id: viewer.id,
      updated_at: now,
    };
    summaries.set(build.id, row);
    return sendSummaries([row], 201);
  }
  if (request.method === "PATCH") {
    if (config.failSummaryUpdate) {
      return restError(response, 500, "XX000", "fake-supabase: summary update failure");
    }
    const rows = eqFilter(readable, params)
      .filter((row) => row.owner_id === viewer.id)
      .map((row) => ({ ...row, ...input, updated_at: now }));
    for (const row of rows) summaries.set(row.build_id, row);
    return sendSummaries(rows);
  }
  return restError(response, 405, "PGRST000", "method not allowed");
}

/** Writes about the first five possible cards, naming each card's first figure. */
async function handleAi(request: IncomingMessage, response: ServerResponse) {
  const question = await body(request);
  aiRequests.push(question);
  if (config.aiDelayMs > 0) await delay(config.aiDelayMs);
  if (config.ai === "error") {
    return send(response, 500, { error: { message: "fake-supabase: the AI failed" } });
  }
  if (config.ai === "busyOnce") {
    config.ai = "good";
    return send(response, 503, { error: { message: "fake-supabase: the AI is overloaded" } });
  }
  const { possibleCards } = JSON.parse(String(question.input)) as {
    possibleCards: { id: string; figures: Record<string, unknown> }[];
  };
  const named = (card: (typeof possibleCards)[number]) => `{${Object.keys(card.figures)[0]}}`;
  const answer = {
    cover: { title: "An OM, as measured", text: "What the wood told me while I built it." },
    cards: possibleCards.slice(0, 5).map((card, index) => ({
      id: card.id,
      title: `What this tells ${"you ".repeat(index + 1).trim()}`,
      text: `I measured ${named(card)} on this guitar. It says how the wood answers when you play.`,
      box: config.ai === "number" ? "Most guitars sit near 178 Hz." : `Here: ${named(card)}.`,
    })),
    closing: { title: "Ready to play", text: "Now it needs a player." },
    post: "My new guitar, as measured.",
  };
  return send(response, 200, {
    id: "interaction",
    status: "completed",
    model: question.model,
    steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(answer) }] }],
  });
}

const PART_BUCKET = "part-photos";
const ONE_PIXEL_PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const PART_PHOTO_PATH = /^[0-9a-f-]{36}\/[0-9]{1,16}_[a-z0-9]{8}\.(jpg|png|webp)$/;

/** Whether `path` is <part id>/<file> for a part the user owns (the Storage policies). */
/** The server-only key the app signs shared guitars' photos with (SUPABASE_SECRET_KEY). */
const SERVICE_KEY = "e2e-secret-key";

function ownsPartPhotoPath(user: User | undefined, path: string): boolean {
  if (!user || !PART_PHOTO_PATH.test(path)) return false;
  return parts.get(path.split("/")[0] ?? "")?.owner_id === user.id;
}

function signedLink(path: string): string {
  const token = randomBytes(12).toString("hex");
  signedTokens.set(token, path);
  return `/object/sign/${PART_BUCKET}/${path}?token=${token}`;
}

/** The private part-photos bucket: upload, remove, signed links and signed reads. */
async function handlePartStorage(
  request: IncomingMessage,
  response: ServerResponse,
  url: URL,
): Promise<boolean> {
  const viewer = bearerUser(request);
  const service = request.headers.authorization?.replace(/^Bearer\s+/i, "") === SERVICE_KEY;
  const objectPrefix = `/storage/v1/object/${PART_BUCKET}/`;
  const signPrefix = `/storage/v1/object/sign/${PART_BUCKET}`;

  if (request.method === "GET" && url.pathname.startsWith(`${signPrefix}/`)) {
    const path = decodeURIComponent(url.pathname.slice(signPrefix.length + 1));
    const stored = partObjects.get(path);
    if (!stored || signedTokens.get(url.searchParams.get("token") ?? "") !== path) {
      storageError(response, 400, "InvalidJWT", "invalid signature");
      return true;
    }
    response.statusCode = 200;
    response.setHeader("content-type", stored.contentType);
    response.end(stored.data);
    return true;
  }

  if (request.method === "POST" && url.pathname === signPrefix) {
    const { paths } = await body(request);
    const list = Array.isArray(paths) ? paths.map(String) : [];
    send(
      response,
      200,
      list.map((path) =>
        partObjects.has(path) && (service || ownsPartPhotoPath(viewer, path))
          ? { path, signedURL: signedLink(path), error: null }
          : {
              path,
              signedURL: null,
              error: "Either the object does not exist or you do not have access to it",
            },
      ),
    );
    return true;
  }

  if (request.method === "POST" && url.pathname.startsWith(`${signPrefix}/`)) {
    const path = decodeURIComponent(url.pathname.slice(signPrefix.length + 1));
    if (!partObjects.has(path) || !ownsPartPhotoPath(viewer, path)) {
      storageError(response, 400, "not_found", "Object not found");
    } else {
      send(response, 200, { signedURL: signedLink(path) });
    }
    return true;
  }

  if (request.method === "POST" && url.pathname.startsWith(objectPrefix)) {
    const path = decodeURIComponent(url.pathname.slice(objectPrefix.length));
    const part = filePart(await rawBody(request), request.headers["content-type"] ?? "");
    if (config.uploadDelayMs > 0) await delay(config.uploadDelayMs);
    if (config.failUploadsMatching && new RegExp(config.failUploadsMatching).test(part.fileName)) {
      storageError(response, 500, "internal", "fake-supabase: upload failure");
    } else if (!(PART_LIMITS.mediaTypes as readonly string[]).includes(part.contentType)) {
      storageError(
        response,
        415,
        "invalid_mime_type",
        `mime type ${part.contentType} is not supported`,
      );
    } else if (part.data.length > PART_LIMITS.fileSize) {
      storageError(
        response,
        413,
        "Payload too large",
        "The object exceeded the maximum allowed size",
      );
    } else if (!ownsPartPhotoPath(viewer, path)) {
      storageError(response, 403, "Unauthorized", "new row violates row-level security policy");
    } else if (partObjects.has(path)) {
      storageError(response, 409, "Duplicate", "The resource already exists");
    } else {
      partObjects.set(path, {
        ownerId: viewer?.id ?? "",
        contentType: part.contentType,
        data: part.data,
      });
      send(response, 200, { Key: `${PART_BUCKET}/${path}`, Id: randomUUID() });
    }
    return true;
  }

  if (request.method === "DELETE" && url.pathname === `/storage/v1/object/${PART_BUCKET}`) {
    const { prefixes } = await body(request);
    const removed: { name: string; bucket_id: string }[] = [];
    if (!config.failStorageRemove) {
      for (const path of Array.isArray(prefixes) ? (prefixes as string[]) : []) {
        if (partObjects.has(path) && ownsPartPhotoPath(viewer, path)) {
          partObjects.delete(path);
          removed.push({ name: path, bucket_id: PART_BUCKET });
        }
      }
    }
    send(response, 200, removed);
    return true;
  }
  return false;
}

async function handleStorage(request: IncomingMessage, response: ServerResponse, url: URL) {
  if (await handlePartStorage(request, response, url)) return;
  const viewer = bearerUser(request);
  const publicPrefix = `/storage/v1/object/public/${BUCKET}/`;
  const objectPrefix = `/storage/v1/object/${BUCKET}/`;

  if (
    (request.method === "GET" || request.method === "HEAD") &&
    url.pathname.startsWith(publicPrefix)
  ) {
    const stored = objects.get(decodeURIComponent(url.pathname.slice(publicPrefix.length)));
    if (!stored) return storageError(response, 400, "not_found", "Object not found");
    response.statusCode = 200;
    response.setHeader("content-type", stored.contentType);
    return response.end(request.method === "HEAD" ? undefined : stored.data);
  }

  if (request.method === "POST" && url.pathname.startsWith(objectPrefix)) {
    const path = decodeURIComponent(url.pathname.slice(objectPrefix.length));
    const part = filePart(await rawBody(request), request.headers["content-type"] ?? "");
    if (config.uploadDelayMs > 0) await delay(config.uploadDelayMs);
    if (config.failUploadsMatching && new RegExp(config.failUploadsMatching).test(part.fileName)) {
      return storageError(response, 500, "internal", "fake-supabase: upload failure");
    }
    if (!part.contentType.startsWith("image/")) {
      return storageError(
        response,
        415,
        "invalid_mime_type",
        `mime type ${part.contentType} is not supported`,
      );
    }
    if (!ownsPhotoPath(viewer, path)) {
      return storageError(
        response,
        403,
        "Unauthorized",
        "new row violates row-level security policy",
      );
    }
    if (objects.has(path))
      return storageError(response, 409, "Duplicate", "The resource already exists");
    objects.set(path, {
      ownerId: viewer?.id ?? "",
      contentType: part.contentType,
      data: part.data,
    });
    return send(response, 200, { Key: `${BUCKET}/${path}`, Id: randomUUID() });
  }

  if (request.method === "DELETE" && url.pathname === `/storage/v1/object/${BUCKET}`) {
    const { prefixes } = await body(request);
    const removed: { name: string; bucket_id: string }[] = [];
    if (!config.failStorageRemove) {
      for (const path of Array.isArray(prefixes) ? (prefixes as string[]) : []) {
        if (objects.has(path) && ownsPhotoPath(viewer, path)) {
          objects.delete(path);
          removed.push({ name: path, bucket_id: BUCKET });
        }
      }
    }
    return send(response, 200, removed);
  }

  return storageError(
    response,
    404,
    "not_found",
    `fake-supabase: no storage handler for ${url.pathname}`,
  );
}

const server = createServer(async (request, response) => {
  response.setHeader("access-control-allow-origin", request.headers.origin ?? "*");
  response.setHeader("access-control-allow-methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  response.setHeader(
    "access-control-allow-headers",
    request.headers["access-control-request-headers"] ?? "*",
  );
  response.setHeader("access-control-expose-headers", "x-supabase-api-version");
  if (request.method === "OPTIONS") return send(response, 204);

  const url = new URL(request.url ?? "/", "http://fake.supabase");
  const route = `${request.method} ${url.pathname}`;
  if (url.pathname.startsWith("/rest/v1/")) {
    restLog.push(`${request.method} ${url.pathname.slice("/rest/v1/".length)}`);
  }

  try {
    if (url.pathname === "/rest/v1/builds") return await handleBuilds(request, response, url);
    if (url.pathname === "/rest/v1/wood_panels")
      return await handleWoodPanels(request, response, url);
    if (url.pathname === "/rest/v1/guitar_designs")
      return await handleDesigns(request, response, url);
    if (url.pathname === "/rest/v1/build_summaries")
      return await handleSummaries(request, response, url);
    if (url.pathname === "/gemini/v1/interactions") return await handleAi(request, response);
    if (url.pathname === "/rest/v1/parts") return await handleParts(request, response, url);
    if (url.pathname.startsWith("/storage/v1/")) return await handleStorage(request, response, url);

    switch (route) {
      case "POST /__test/reset":
        reset();
        return send(response, 204);
      case "GET /__test/rest_log":
        return send(response, 200, restLog);
      case "POST /__test/users": {
        const { email, password, role } = await body(request);
        const user = addUser(String(email), String(password), role as User["role"] | undefined);
        return send(response, 201, { id: user.id, role: user.role });
      }
      case "POST /__test/config":
        config = { ...config, ...(await body(request)) };
        return send(response, 204);
      case "POST /__test/builds": {
        const input = await body(request);
        const owner = users.get(String(input.ownerEmail).toLowerCase());
        if (!owner) return send(response, 400, { message: "unknown owner" });
        const created = String(input.created_at ?? new Date().toISOString());
        const build: Build = {
          id: String(input.id ?? randomUUID()),
          owner_id: owner.id,
          name: String(input.name),
          guitar_type: (input.guitar_type ?? null) as Build["guitar_type"],
          bobo_neck: input.bobo_neck !== false,
          sequence_state: (input.sequence_state ?? []) as Build["sequence_state"],
          share_enabled: typeof input.share_token === "string",
          share_token: typeof input.share_token === "string" ? input.share_token : null,
          share_design: input.share_design === true,
          share_locale: input.share_locale === "en" ? "en" : "fr",
          design_id: (input.design_id ?? null) as string | null,
          created_at: created,
          updated_at: String(input.updated_at ?? created),
        };
        builds.set(build.id, build);
        return send(response, 201, build);
      }
      case "GET /__test/builds":
        return send(response, 200, [...builds.values()]);
      case "GET /__test/objects":
        return send(response, 200, [...objects.keys()]);
      case "POST /__test/wood_panels": {
        const input = await body(request);
        const owner = users.get(String(input.ownerEmail).toLowerCase());
        if (!owner) return send(response, 400, { message: "unknown owner" });
        const panel = seededPanel(input, owner.id);
        woodPanels.set(panel.id, panel);
        return send(response, 201, panel);
      }
      case "POST /__test/wood_panels/remove": {
        const input = await body(request);
        woodPanels.delete(String(input.id));
        unlinkPanel(String(input.id));
        return send(response, 204, null);
      }
      case "POST /__test/guitar_designs": {
        const input = await body(request);
        const owner = users.get(String(input.ownerEmail).toLowerCase());
        if (!owner) return send(response, 400, { message: "unknown owner" });
        const { ownerEmail: _, ...columns } = input;
        const design = designRow(columns, owner.id);
        designs.set(design.id, design);
        return send(response, 201, design);
      }
      case "POST /__test/guitar_designs/remove": {
        const input = await body(request);
        removeDesign(String(input.id));
        return send(response, 204, null);
      }
      case "POST /__test/parts": {
        const input = await body(request);
        const owner = users.get(String(input.ownerEmail).toLowerCase());
        if (!owner) return send(response, 400, { message: "unknown owner" });
        const { ownerEmail: _, ...columns } = input;
        const part = partRow(columns, owner.id);
        parts.set(part.id, part);
        return send(response, 201, part);
      }
      case "GET /__test/parts":
        return send(response, 200, [...parts.values()]);
      case "POST /__test/part_objects": {
        // A stored photo file: { path, contentType?, base64? } (a 1x1 PNG by default).
        const input = await body(request);
        const part = parts.get(String(input.path).split("/")[0] ?? "");
        partObjects.set(String(input.path), {
          ownerId: part?.owner_id ?? "",
          contentType: String(input.contentType ?? "image/png"),
          data: Buffer.from(String(input.base64 ?? ONE_PIXEL_PNG), "base64"),
        });
        return send(response, 204, null);
      }
      case "GET /__test/part_objects":
        return send(response, 200, [...partObjects.keys()]);
      case "GET /__test/guitar_designs":
        return send(response, 200, [...designs.values()]);
      case "GET /__test/wood_panels":
        return send(response, 200, [...woodPanels.values()]);
      case "POST /__test/default_wood_panels": {
        const input = await body(request);
        const list = Array.isArray(input.panels) ? input.panels : [];
        for (const item of list) {
          const panel = seededPanel(isObject(item) ? item : {}, null);
          referencePanels.set(panel.id, panel);
        }
        return send(response, 201, [...referencePanels.values()]);
      }

      case "GET /rest/v1/default_wood_panels": {
        const viewer = bearerUser(request);
        if (!viewer)
          return restError(
            response,
            401,
            "42501",
            "permission denied for table default_wood_panels",
          );
        const rows = orderRows(
          eqFilter([...referencePanels.values()], url.searchParams),
          url.searchParams,
        );
        return sendRows(
          request,
          response,
          rows.map((row) => projectColumns(row, url.searchParams)),
        );
      }
      case "POST /rest/v1/rpc/load_default_wood_panels": {
        const viewer = bearerUser(request);
        if (!viewer) return restError(response, 401, "42501", "Not signed in");
        if (config.loadDefaultsDelayMs > 0) await delay(config.loadDefaultsDelayMs);
        if (config.failLoadDefaults) {
          return restError(response, 500, "XX000", "fake-supabase: load defaults failure");
        }
        if ([...woodPanels.values()].some((panel) => panel.owner_id === viewer.id)) {
          return send(response, 200, null);
        }
        const references = orderRows(
          [...referencePanels.values()],
          new URLSearchParams("order=created_at.asc"),
        );
        for (const reference of references) {
          const now = new Date().toISOString();
          const copy = {
            ...reference,
            id: randomUUID(),
            owner_id: viewer.id,
            spectra: {},
            created_at: now,
            updated_at: now,
          };
          woodPanels.set(copy.id, copy);
        }
        return send(response, 200, references.length);
      }

      case "POST /rest/v1/rpc/update_build_step": {
        const viewer = bearerUser(request);
        const input = await body(request);
        const build = builds.get(String(input.p_build_id));
        if (!viewer || !build || build.owner_id !== viewer.id) {
          return restError(response, 404, "P0002", "Build not found");
        }
        if (config.failStepChanges)
          return restError(response, 500, "XX000", "fake-supabase: step failure");
        try {
          const entry = applyStepChange(
            build,
            String(input.p_step_key),
            (input.p_change ?? {}) as Record<string, unknown>,
          );
          return send(response, 200, entry);
        } catch (error) {
          return restError(response, 400, "22023", (error as Error).message);
        }
      }

      case "POST /rest/v1/rpc/set_build_sharing": {
        const viewer = bearerUser(request);
        const input = await body(request);
        const build = builds.get(String(input.p_build_id));
        if (!viewer || !build || build.owner_id !== viewer.id) {
          return restError(response, 403, "42501", "Not allowed");
        }
        const keep = input.p_enabled === true && build.share_enabled && build.share_token;
        build.share_token =
          input.p_enabled === true ? (keep ? build.share_token : randomUUID()) : null;
        build.share_enabled = build.share_token !== null;
        build.updated_at = new Date().toISOString();
        return send(response, 200, build.share_token);
      }

      case "POST /rest/v1/rpc/claim_ai_request": {
        const viewer = bearerUser(request);
        const build = builds.get(String((await body(request)).p_build_id));
        if (!viewer || build?.owner_id !== viewer.id) {
          return restError(response, 403, "42501", "Not allowed");
        }
        const claimed = aiClaims.get(viewer.id) ?? 0;
        if (claimed < AI_DAILY_LIMIT) aiClaims.set(viewer.id, claimed + 1);
        return send(response, 200, claimed < AI_DAILY_LIMIT);
      }

      case "POST /rest/v1/rpc/claim_pin_attempt":
        pinAttempts += 1;
        return send(response, 200, pinAttempts <= 10);

      case "GET /__test/ai_requests":
        return send(response, 200, aiRequests);

      case "POST /rest/v1/rpc/build_share_token": {
        const viewer = bearerUser(request);
        const input = await body(request);
        const build = builds.get(String(input.p_build_id));
        if (!viewer || !build || build.owner_id !== viewer.id) {
          return restError(response, 403, "42501", "Not allowed");
        }
        return send(response, 200, build.share_enabled ? build.share_token : null);
      }

      case "POST /rest/v1/rpc/get_build_story": {
        const input = await body(request);
        const build = [...builds.values()].find(
          (candidate) => candidate.share_enabled && candidate.share_token === input.p_token,
        );
        if (!build) return send(response, 200, null);
        return send(response, 200, {
          name: build.name,
          guitarType: build.guitar_type,
          boboNeck: build.bobo_neck,
          createdAt: build.created_at,
          steps: build.sequence_state.map((entry) =>
            entry.completed === true
              ? { ...entry, record: undefined }
              : { key: entry.key, completed: false },
          ),
        });
      }

      case "POST /rest/v1/rpc/get_story_locale": {
        const input = await body(request);
        const build = [...builds.values()].find(
          (candidate) => candidate.share_enabled && candidate.share_token === input.p_token,
        );
        return send(response, 200, build ? build.share_locale : null);
      }

      case "POST /rest/v1/rpc/subscribe_to_story":
        return send(response, 200, false);

      case "POST /rest/v1/rpc/unsubscribe_from_story":
        return send(response, 200, null);

      case "POST /rest/v1/rpc/get_story_guitar": {
        const input = await body(request);
        const build = [...builds.values()].find(
          (candidate) =>
            candidate.share_enabled &&
            candidate.share_token === input.p_token &&
            candidate.share_design,
        );
        const design = build?.design_id ? designs.get(build.design_id) : undefined;
        if (!build || !design || design.owner_id !== build.owner_id)
          return send(response, 200, null);
        if (design.guitar_type !== "steel_string") return send(response, 200, null);
        const slots = [
          ...["top", "back", "sides", "neck", "fretboard", "bridge", "binding"].map((slot) => ({
            slot,
            trim: false,
          })),
          { slot: "rosette", trim: true },
          { slot: "pickguard", trim: true },
        ];
        const shown = slots.flatMap(({ slot, trim }) => {
          const part = parts.get(String(design[`${slot}_part_id`] ?? ""));
          if (!part || part.owner_id !== design.owner_id || part.category !== slot) return [];
          const motif = (part.motif ?? null) as Record<string, unknown> | null;
          if (trim && !motif) return [];
          return [
            {
              slot,
              partId: part.id,
              species: trim ? null : part.species,
              pieces: part.pieces,
              photo: trim
                ? String(motif?.photo)
                : ["top", "back", "sides"].includes(slot)
                  ? (part.photos[0] ?? null)
                  : null,
              motif: trim ? motif : null,
            },
          ];
        });
        const hidden = new Set(["id", "owner_id", "name", "created_at", "updated_at"]);
        const row = Object.fromEntries(
          Object.entries(design).filter(([key]) => !hidden.has(key) && !key.endsWith("_part_id")),
        );
        return send(response, 200, { design: row, parts: shown });
      }

      case "POST /rest/v1/rpc/build_photo_paths": {
        const viewer = bearerUser(request);
        const input = await body(request);
        const prefix = `${String(input.p_build_id)}/`;
        const paths = [...objects.keys()]
          .filter((path) => path.startsWith(prefix) && ownsPhotoPath(viewer, path))
          .sort();
        return send(response, 200, paths);
      }

      case "POST /auth/v1/token": {
        const grant = url.searchParams.get("grant_type");
        const input = await body(request);
        if (grant === "password") {
          if (config.signInDelayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, config.signInDelayMs));
          }
          if (config.failSignIn)
            return authError(response, 503, "unexpected_failure", "Service Unavailable");
          const user = users.get(String(input.email).toLowerCase());
          if (!user || user.password !== input.password) {
            return authError(response, 400, "invalid_credentials", "Invalid login credentials");
          }
          if (!user.confirmed)
            return authError(response, 400, "email_not_confirmed", "Email not confirmed");
          return send(response, 200, session(user));
        }
        if (grant === "refresh_token") {
          const token = String(input.refresh_token);
          const user = userById(refreshTokens.get(token));
          if (!user)
            return authError(response, 400, "refresh_token_not_found", "Invalid Refresh Token");
          refreshTokens.delete(token);
          return send(response, 200, session(user));
        }
        return authError(response, 400, "unsupported_grant_type", "Unsupported grant type");
      }

      case "POST /auth/v1/signup": {
        const { email, password } = await body(request);
        const address = String(email).toLowerCase();
        if (users.has(address)) {
          return authError(response, 422, "user_already_exists", "User already registered");
        }
        const user = addUser(address, String(password), undefined, !config.requireConfirmation);
        return send(response, 200, user.confirmed ? session(user) : userJson(user));
      }

      case "GET /auth/v1/user": {
        const user = bearerUser(request);
        if (!user) return authError(response, 403, "bad_jwt", "invalid JWT");
        return send(response, 200, userJson(user));
      }

      case "POST /auth/v1/logout": {
        if (config.failLogout)
          return authError(response, 500, "unexpected_failure", "Logout failed");
        const token = request.headers.authorization?.replace(/^Bearer\s+/i, "");
        if (token) accessTokens.delete(token);
        return send(response, 204);
      }

      case "GET /rest/v1/profiles": {
        const viewer = bearerUser(request);
        const wanted = url.searchParams.get("id")?.replace(/^eq\./, "");
        const target = userById(wanted);
        // Mirrors the read policy closely enough for the shell: own row, or any row for admins.
        const visible = viewer && target && (viewer.id === target.id || viewer.role === "admin");
        const rows = visible ? [{ id: target.id, email: target.email, role: target.role }] : [];
        return send(response, 200, rows);
      }

      default:
        return send(response, 404, { message: `fake-supabase: no handler for ${route}` });
    }
  } catch (error) {
    return send(response, 500, { message: String(error) });
  }
});

const port = Number(process.argv[2] ?? process.env.FAKE_SUPABASE_PORT ?? 54339);
server.listen(port, "127.0.0.1", () => {
  console.log(`fake-supabase listening on http://127.0.0.1:${port}`);
});
