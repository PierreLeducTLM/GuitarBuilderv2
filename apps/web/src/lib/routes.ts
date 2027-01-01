import type { AppRole } from "@gb/db";

export const DEFAULT_ROUTE = "/builds";
export const SIGN_IN_ROUTE = "/sign-in";

/** app-shell: Application Sections and URLs — the four destinations, in navigation order. */
export const destinations = [
  { id: "builds", href: "/builds", sections: [] },
  {
    id: "tools",
    href: "/tools",
    sections: [
      { id: "designs", href: "/designs" },
      { id: "parts", href: "/parts" },
      { id: "woodPanels", href: "/wood-properties" },
      { id: "simulator", href: "/simulator" },
    ],
  },
  { id: "assistant", href: "/chat", sections: [] },
  { id: "you", href: "/you", sections: [] },
] as const;

const adminEntries = [
  { id: "references", href: "/references" },
  { id: "admin", href: "/admin" },
] as const;

export type Destination = (typeof destinations)[number];
export type DestinationId = Destination["id"];
export type AdminEntry = (typeof adminEntries)[number];
export type EntryId = DestinationId | Destination["sections"][number]["id"] | AdminEntry["id"];

/** The destination a section sits under (its page bar returns there), if any. */
export function parentOf(id: EntryId): Destination | undefined {
  return destinations.find((destination) =>
    destination.sections.some((section) => section.id === id),
  );
}

/** app-shell: Admin-Only Sections. Until the role is known, pass `null`: nothing is shown. */
export function adminEntriesFor(role: AppRole | null): readonly AdminEntry[] {
  return role === "admin" ? adminEntries : [];
}

/** app-shell: Navigation Entry Presentation — the entry whose URL prefix matches is active. */
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

const holds = (destination: Destination, pathname: string) =>
  [destination, ...destination.sections].some((entry) => isActive(pathname, entry.href));

/** The bottom-tab-bar destination that holds `pathname`, or null (admin pages have no tab). */
export function activeTab(pathname: string): DestinationId | null {
  return destinations.find((destination) => holds(destination, pathname))?.id ?? null;
}

/** The most specific sidebar entry that holds `pathname`, or null. */
export function activeEntry(pathname: string): EntryId | null {
  const entries = [
    ...destinations.flatMap((destination) => destination.sections),
    ...destinations,
    ...adminEntries,
  ];
  return entries.find((entry) => isActive(pathname, entry.href))?.id ?? null;
}

export type RouteKind =
  | "story"
  | "signIn"
  | "authCallback"
  | "root"
  | "section"
  | "adminSection"
  | "unknown";

/** Classifies a path for the access gate (see design.md, decision 4). */
export function classifyPath(pathname: string): RouteKind {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === "/") return "root";
  // The story and its 3D viewer (build-story-sharing: Public Story Route, Story 3D Viewer).
  if (/^\/story\/[^/]+(\/guitar)?$/.test(path)) return "story";
  if (path === SIGN_IN_ROUTE) return "signIn";
  if (path === "/auth/confirm") return "authCallback";
  if (path === "/references" || path === "/admin") return "adminSection";
  if (BUILD_PATH.test(path)) return "section";
  // Called by the owner's app, never opened (build-story-sharing: Story Update Notifications).
  if (/^\/builds\/[^/]+\/announce$/.test(path)) return "section";
  // Called by the summary page (build-summary-cards: Writing a Summary, Card Pictures).
  if (/^\/builds\/[^/]+\/summary\/(write|card\/[1-9])$/.test(path)) return "section";
  if (DESIGN_PATH.test(path)) return "section";
  if (PART_PATH.test(path)) return "section";
  if (TOP_LEVEL_SECTIONS.has(path)) return "section";
  return "unknown";
}

/**
 * `/builds`, a build and its views, summary, part flows and steps (guitar-builds: Build Deep
 * Links). Keys are checked by shape only; the build pages check them against the template.
 */
const BUILD_PATH =
  /^\/builds(\/[^/]+(\/map(\/[a-z-]{1,40})?|\/overview|\/summary|\/steps\/[A-Za-z0-9]{1,64})?)?$/;

/**
 * `/designs`, one design and its print page (guitar-design: Designs Library Access,
 * Designer Page; design-outputs: Print Page).
 */
const DESIGN_PATH = /^\/designs(\/[^/]+(\/print)?)?$/;

/** `/parts` and one part (parts-inventory: Parts Library Access, Part Page). */
const PART_PATH = /^\/parts(\/[^/]+)?$/;

const TOP_LEVEL_SECTIONS: ReadonlySet<string> = new Set([
  "/tools",
  "/you",
  "/chat",
  "/simulator",
  "/wood-properties",
]);

/**
 * Accepts a post-sign-in destination only if it is a path on this site; anything
 * else (absolute URLs, `//host`, backslashes, the sign-in page itself) becomes the
 * default route. Prevents open redirects.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next?.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return DEFAULT_ROUTE;
  }
  // biome-ignore lint/suspicious/noControlCharactersInRegex: rejecting control characters is the point
  if (/[\u0000-\u001f\u007f]/.test(next)) return DEFAULT_ROUTE;
  try {
    const base = "https://guitar-builder.invalid";
    const url = new URL(next, base);
    if (url.origin !== base) return DEFAULT_ROUTE;
    const kind = classifyPath(url.pathname);
    if (kind === "signIn" || kind === "authCallback") return DEFAULT_ROUTE;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return DEFAULT_ROUTE;
  }
}

/** The sign-in URL that brings the visitor back to `pathAndQuery` afterwards. */
export function signInUrl(pathAndQuery: string): string {
  const next = safeNextPath(pathAndQuery);
  const meaningless = next === "/" || (next === DEFAULT_ROUTE && pathAndQuery !== DEFAULT_ROUTE);
  return meaningless ? SIGN_IN_ROUTE : `${SIGN_IN_ROUTE}?next=${encodeURIComponent(next)}`;
}
