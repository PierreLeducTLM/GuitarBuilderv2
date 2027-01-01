// @vitest-environment jsdom
import { ToastProvider } from "@gb/ui";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BuildProvider } from "@/components/builds/BuildProvider";
import { DialogProvider } from "@/components/DialogProvider";
import { NavigationGuardProvider } from "@/components/shell/NavigationGuard";
import { possibleCards } from "@/lib/summary/figures";
import { goodAnswer } from "@/lib/summary/test/answer";
import { fullSource } from "@/lib/summary/test/source";
import type { StoredSummary } from "@/lib/summary/types";
import { readAnswer } from "@/lib/summary/writing";
import { createClient } from "@/lib/supabase/client";
import { renderWithIntl, type TestLocale } from "@/test/intl";
import en from "../../../messages/en.json";
import { SummaryPage } from "./SummaryPage";
import { buildData } from "./test-build";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh }),
  usePathname: () => "/builds/b1/summary",
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));

const written = readAnswer(JSON.stringify(goodAnswer()), possibleCards(fullSource, "en", en));
if (!written.ok) throw new Error(written.reason);
const stored: StoredSummary = {
  locale: "en",
  workshop: "Maple Lane",
  ...written.summary,
  writtenAt: "2027-01-02T10:00:00Z",
  updatedAt: "2027-01-02T10:00:00Z",
};

type Answer = { status: number; body: unknown };
/** The server: pictures always load unless `failPicture`; writing gives `answer`. */
const server = {
  answer: { status: 200, body: { summary: stored } } as Answer,
  hold: null as Promise<void> | null,
  failPicture: null as number | null,
};
const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
  if (url.endsWith("/write")) {
    await server.hold;
    return new Response(JSON.stringify(server.answer.body), { status: server.answer.status });
  }
  const number = Number(/card\/(\d+)/.exec(url)?.[1]);
  if (number === server.failPicture) return new Response(null, { status: 500 });
  return new Response(`png ${number}`, { headers: { "content-type": "image/png" } });
});
const writes = () => fetchMock.mock.calls.filter(([url]) => url.endsWith("/write"));

/** The table: what was saved, and the row given back (none when it fails). */
function supabase({ fail = false } = {}) {
  const updates: Record<string, unknown>[] = [];
  vi.mocked(createClient).mockReturnValue({
    from: () => ({
      update: (row: Record<string, unknown>) => {
        updates.push(row);
        return {
          eq: () => ({
            select: async () =>
              fail
                ? { data: null, error: { message: "no" } }
                : {
                    data: [
                      {
                        locale: "en",
                        ...row,
                        written_at: stored.writtenAt,
                        updated_at: "2027-01-02T11:00:00Z",
                      },
                    ],
                    error: null,
                  },
          }),
        };
      },
    }),
  } as unknown as ReturnType<typeof createClient>);
  return updates;
}

const downloads: string[] = [];
beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(server, {
    answer: { status: 200, body: { summary: stored } },
    hold: null,
    failPicture: null,
  });
  downloads.length = 0;
  vi.stubGlobal("fetch", fetchMock);
  let urls = 0;
  URL.createObjectURL = vi.fn(() => `blob:${++urls}`);
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    if (this.download) downloads.push(this.download);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "canShare");
  Reflect.deleteProperty(navigator, "share");
});

function show({
  summary = stored,
  missing = null,
  canEdit = true,
  locale = "en",
}: {
  summary?: StoredSummary | null | "failed";
  missing?: Parameters<typeof SummaryPage>[0]["missing"];
  canEdit?: boolean;
  locale?: TestLocale;
} = {}) {
  return renderWithIntl(
    <ToastProvider
      closeLabel="Close"
      regionLabel="Notifications"
      typeLabels={{ success: "Success", error: "Error", warning: "Warning", info: "Info" }}
    >
      <DialogProvider>
        <NavigationGuardProvider>
          <BuildProvider build={buildData} canEdit={canEdit}>
            <SummaryPage summary={summary} missing={missing} defaultLocale={locale} />
          </BuildProvider>
        </NavigationGuardProvider>
      </DialogProvider>
    </ToastProvider>,
    { locale },
  );
}
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
const loaded = () => waitFor(() => expect(button("Download all").disabled).toBe(false));
const card = (name: string) => {
  const item = screen.getByRole("heading", { name }).closest("li");
  if (!item) throw new Error(`no card ${name}`);
  return within(item);
};

describe("writing", () => {
  it("writes in the chosen language and shows the cards", async () => {
    let release = () => {};
    server.hold = new Promise((resolve) => {
      release = resolve;
    });
    show({ summary: null });
    expect(screen.getByText("No summary yet")).toBeTruthy();
    expect(screen.getByText(en.summary.page.notice)).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "English" }).checked).toBe(true);
    await userEvent.click(screen.getByRole("radio", { name: "French" }));
    await userEvent.click(button("Write the summary"));
    expect(button("Writing…").disabled).toBe(true);
    await act(async () => release());
    expect(
      await screen.findByRole("img", { name: "197.7\u00a0Hz: Where the top lives" }),
    ).toBeTruthy();
    expect(JSON.parse(String(writes()[0]?.[1]?.body))).toEqual({ locale: "fr" });
    expect(button("Write again")).toBeTruthy();
    expect(refresh).toHaveBeenCalled();
  });

  it("starts with the interface language", () => {
    show({ summary: null, locale: "fr" });
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Français" }).checked).toBe(true);
  });

  it("asks before replacing, and sends nothing when cancelled", async () => {
    show();
    await userEvent.click(button("Write again"));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(en.summary.page.replaceMessage)).toBeTruthy();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(writes()).toHaveLength(0);
    await userEvent.click(button("Write again"));
    await userEvent.click(screen.getByRole("button", { name: "Replace" }));
    await waitFor(() => expect(writes()).toHaveLength(1));
  });

  it.each([
    ["notConfigured", "The AI service is not set up"],
    ["limit", "Daily limit reached. Try again tomorrow."],
    ["failed", "The summary could not be written. Please try again."],
    [undefined, "The summary could not be written. Please try again."],
  ])("shows why it failed (%s) and keeps the page", async (error, message) => {
    server.answer = { status: 500, body: { error } };
    show({ summary: null });
    await userEvent.click(button("Write the summary"));
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(button("Write the summary").disabled).toBe(false);
  });

  it("lists what is missing and disables writing", () => {
    show({ summary: null, missing: ["records", "measurement", "design", "panel"] });
    expect(screen.getByText("Not enough is recorded yet to write a summary")).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(button("Write the summary").disabled).toBe(true);
  });

  it("shows an administrator the cards without the controls", async () => {
    show({ canEdit: false });
    await loaded();
    expect(screen.getAllByRole("img")).toHaveLength(5);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /Write|Save|Move|Remove/ })).toBeNull();
    expect(screen.getByText(/My new guitar/)).toBeTruthy();
  });
});

describe("editing", () => {
  it("saves every text, the order, a removed card and the workshop name", async () => {
    const updates = supabase();
    show();
    const edit = async (field: HTMLElement, text: string) => {
      await userEvent.clear(field);
      await userEvent.type(field, text);
    };
    await edit(screen.getByLabelText("Workshop name on the cards"), "Leduc");
    await edit(card("Card 3").getByLabelText("Box"), "My target is 190 to 200 Hz.");
    await edit(card("Card 3").getByLabelText("Figure"), "198 Hz");
    await edit(screen.getByLabelText("Text to post"), "Done in 2027.");
    await userEvent.click(button("Move card 3 up"));
    expect(document.activeElement?.textContent).toBe("Card 2");
    expect(card("Card 2").getByLabelText<HTMLInputElement>("Figure").value).toBe("198 Hz");
    await userEvent.click(button("Remove card 4"));
    expect(screen.getByText("Unsaved changes")).toBeTruthy();
    await userEvent.click(button("Save"));
    await waitFor(() => expect(screen.queryByText("Unsaved changes")).toBeNull());
    const saved = updates[0] as { workshop: string; post: string; cards: StoredSummary["cards"] };
    expect(saved).toMatchObject({ workshop: "Leduc", post: "Done in 2027." });
    expect(saved.cards.figures.map(({ id }) => id)).toEqual(["topResonance", "topThickness"]);
    expect(saved.cards.figures[0]).toMatchObject({
      figure: "198 Hz",
      box: "My target is 190 to 200 Hz.",
      drawing: stored.cards.figures[1]?.drawing,
    });
    // The pictures are those of the saved version.
    await waitFor(() =>
      expect(fetchMock.mock.calls.at(-1)?.[0]).toContain("v=2027-01-02T11%3A00%3A00Z"),
    );
  });

  it("keeps the changes when the save fails", async () => {
    supabase({ fail: true });
    show();
    const title = card("Cover").getByLabelText<HTMLInputElement>("Title");
    await userEvent.type(title, "!");
    await userEvent.click(button("Save"));
    expect(await screen.findByText("Failed to save the summary")).toBeTruthy();
    expect(title.value).toBe("An OM, as measured!");
    expect(screen.getByText("Unsaved changes")).toBeTruthy();
  });

  it("does not remove the last figure card", async () => {
    const figures = stored.cards.figures.slice(0, 1);
    show({ summary: { ...stored, cards: { ...stored.cards, figures } } });
    expect(button("Remove card 2").disabled).toBe(true);
  });
});

describe("pictures", () => {
  it("names each picture and downloads it", async () => {
    show();
    await loaded();
    expect(screen.getByRole("img", { name: "Cover: An OM, as measured" })).toBeTruthy();
    await userEvent.click(button("Download card 2"));
    expect(downloads).toEqual(["Marie's OM- 3-4-02.png"]);
    downloads.length = 0;
    await userEvent.click(button("Download all"));
    await waitFor(() => expect(downloads).toHaveLength(5), { timeout: 3000 });
    expect(downloads[4]).toBe("Marie's OM- 3-4-05.png");
  });

  it("does not offer Share where the device cannot share files", async () => {
    show();
    await loaded();
    expect(screen.queryByRole("button", { name: "Share" })).toBeNull();
  });

  it("shares every picture in order", async () => {
    const share = vi.fn(async (_: { files: File[] }) => {});
    Object.assign(navigator, { canShare: () => true, share });
    show();
    await loaded();
    await userEvent.click(button("Share"));
    const files = share.mock.calls[0]?.[0].files ?? [];
    expect(files.map((file) => file.name.slice(-6))).toEqual([
      "01.png",
      "02.png",
      "03.png",
      "04.png",
      "05.png",
    ]);
    expect(files[2]?.type).toBe("image/png");
  });

  it("disables saving pictures while there are unsaved changes", async () => {
    Object.assign(navigator, { canShare: () => true, share: vi.fn() });
    show();
    await loaded();
    await userEvent.type(card("Cover").getByLabelText("Title"), "!");
    for (const name of ["Share", "Download all", "Download card 1"]) {
      expect(button(name).disabled).toBe(true);
    }
    expect(screen.getByText("Save your changes first")).toBeTruthy();
  });

  it("offers to load a failed picture again", async () => {
    server.failPicture = 2;
    show();
    expect(await screen.findByText("This picture could not be loaded.")).toBeTruthy();
    expect(button("Download all").disabled).toBe(true);
    server.failPicture = null;
    await userEvent.click(button("Try again"));
    await loaded();
  });

  it("copies the text to post", async () => {
    const user = userEvent.setup();
    show();
    await user.click(button("Copy the text"));
    expect(await navigator.clipboard.readText()).toBe(stored.post);
    expect(button("Copied!")).toBeTruthy();
  });
});
