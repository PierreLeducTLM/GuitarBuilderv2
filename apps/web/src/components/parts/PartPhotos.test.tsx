// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/components/AppProviders";
import type { PartPhoto } from "@/lib/parts/types";
import { createClient } from "@/lib/supabase/client";
import { renderWithIntl } from "@/test/intl";

vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));

Object.assign(window, {
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
});

const { PartPhotos } = await import("./PartPhotos");

const PART = "6a1f0c1e-2b8f-4c3d-9e5a-7f6b5c4d3e2a";

function photos(count: number): PartPhoto[] {
  return Array.from({ length: count }, (_, index) => ({
    name: `176500000000${index}_abcd123${index}.jpg`,
    url: `https://example.test/${index}.jpg`,
  }));
}

const calls = { uploads: [] as string[], updates: [] as unknown[], removed: [] as string[] };
let failUpload = (_path: string) => false;

beforeEach(() => {
  calls.uploads = [];
  calls.updates = [];
  calls.removed = [];
  failUpload = () => false;
  vi.mocked(createClient).mockReturnValue({
    from: () => ({
      update: (values: unknown) => {
        calls.updates.push(values);
        return { eq: () => ({ select: async () => ({ data: [{ id: PART }], error: null }) }) };
      },
    }),
    storage: {
      from: () => ({
        upload: async (path: string) => {
          calls.uploads.push(path);
          return failUpload(path)
            ? { data: null, error: { message: "refused" } }
            : { data: { path }, error: null };
        },
        createSignedUrls: async (paths: string[]) => ({
          data: paths.map((path) => ({ path, signedUrl: `https://signed.test/${path}` })),
          error: null,
        }),
        remove: async (paths: string[]) => {
          calls.removed.push(...paths);
          return { data: paths.map((name) => ({ name })), error: null };
        },
      }),
    },
  } as unknown as ReturnType<typeof createClient>);
});

function renderPhotos(initial: PartPhoto[]) {
  return renderWithIntl(
    <AppProviders>
      <PartPhotos partId={PART} partName="Sitka top" photos={initial} />
    </AppProviders>,
  );
}

const jpeg = (name: string, size = 1000) =>
  new File([new Uint8Array(size)], name, { type: "image/jpeg" });

describe("Part photos", () => {
  it("adds photos in the chosen order and counts them", async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderPhotos([]);
    expect(screen.getByRole("heading", { name: "Photos (0 of 8)" })).toBeTruthy();
    await user.upload(screen.getByTestId("part-photo-input"), [jpeg("a.jpg"), jpeg("b.jpg")]);
    expect(await screen.findByRole("heading", { name: "Photos (2 of 8)" })).toBeTruthy();
    expect(calls.uploads).toHaveLength(2);
    for (const path of calls.uploads) {
      expect(path).toMatch(new RegExp(`^${PART}/[0-9]{1,16}_[a-z0-9]{8}\\.jpg$`));
    }
    const names = calls.uploads.map((path) => path.split("/")[1]);
    expect(calls.updates).toEqual([{ photos: names }]);
    expect(screen.getAllByRole("img").map((img) => img.getAttribute("alt"))).toEqual([
      "Photo 1 of Sitka top",
      "Photo 2 of Sitka top",
    ]);
  });

  it("refuses files past the limit without uploading", async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderPhotos(photos(7));
    await user.upload(screen.getByTestId("part-photo-input"), [jpeg("a.jpg"), jpeg("b.jpg")]);
    expect(await screen.findByText("A part holds at most 8 photos")).toBeTruthy();
    expect(calls.uploads).toEqual([]);
  });

  it("refuses another kind or a file over 10 MB", async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderPhotos([]);
    const pdf = new File(["%PDF"], "plan.pdf", { type: "application/pdf" });
    await user.upload(screen.getByTestId("part-photo-input"), pdf);
    expect(await screen.findByText("Only JPEG, PNG or WebP images up to 10 MB")).toBeTruthy();
    await user.upload(screen.getByTestId("part-photo-input"), jpeg("big.jpg", 12 * 1024 * 1024));
    expect(calls.uploads).toEqual([]);
  });

  it("disables adding on a full part", () => {
    renderPhotos(photos(8));
    expect(screen.getByRole("heading", { name: "Photos (8 of 8)" })).toBeTruthy();
    expect((screen.getByRole("button", { name: "Add Photos" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("keeps the stored photos when one upload fails", async () => {
    const user = userEvent.setup({ applyAccept: false });
    failUpload = (path) => calls.uploads.indexOf(path) === 1;
    renderPhotos(photos(1));
    await user.upload(screen.getByTestId("part-photo-input"), [jpeg("a.jpg"), jpeg("b.jpg")]);
    expect(await screen.findByText("Failed to upload photo")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Photos (2 of 8)" })).toBeTruthy();
  });

  it("deletes a photo after confirming", async () => {
    const user = userEvent.setup();
    const initial = photos(2);
    renderPhotos(initial);
    await user.click(screen.getByRole("button", { name: "Delete photo 1" }));
    expect(await screen.findByText("Delete this photo?")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("heading", { name: "Photos (1 of 8)" })).toBeTruthy();
    expect(calls.updates).toEqual([{ photos: [initial[1]?.name] }]);
    expect(calls.removed).toEqual([`${PART}/${initial[0]?.name}`]);
  });

  it("opens a photo full size", async () => {
    const user = userEvent.setup();
    renderPhotos(photos(2));
    await user.click(screen.getByRole("button", { name: "Open photo 2" }));
    expect(screen.getByRole("button", { name: "Close photo" })).toBeTruthy();
  });
});
