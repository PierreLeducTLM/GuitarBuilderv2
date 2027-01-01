// @vitest-environment jsdom
import { ToastProvider } from "@gb/ui";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { buildData } from "@/components/summary/test-build";
import { renderWithIntl, type TestLocale } from "@/test/intl";
import { BuildProvider } from "./BuildProvider";
import { type SummaryGlance, TechnicalSummarySection } from "./TechnicalSummarySection";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/builds/b1/overview",
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));

const show = (summary: SummaryGlance, canEdit = true, locale: TestLocale = "en") =>
  renderWithIntl(
    <ToastProvider
      closeLabel="Close"
      regionLabel="Notifications"
      typeLabels={{ success: "Success", error: "Error", warning: "Warning", info: "Info" }}
    >
      <BuildProvider build={buildData} canEdit={canEdit}>
        <TechnicalSummarySection summary={summary} />
      </BuildProvider>
    </ToastProvider>,
    { locale },
  );
const glance = { title: "An OM, as measured", cards: 7, writtenAt: "2027-01-02T10:00:00Z" };

describe("TechnicalSummarySection", () => {
  it("offers the owner to create a summary", () => {
    show(null);
    expect(screen.getByText("No summary yet")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Create the summary" }).getAttribute("href")).toBe(
      "/builds/b1/summary",
    );
  });
  it("offers an administrator nothing without a summary", () => {
    show(null, false);
    expect(screen.getByText("No summary yet")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("shows a summary and opens it, in French too", () => {
    show(glance, false, "fr");
    expect(screen.getByText("An OM, as measured")).toBeTruthy();
    expect(screen.getByText("7 cartes · rédigé le 2 janvier 2027")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ouvrir" })).toBeTruthy();
  });
  it("says when it could not be read", () => {
    show("failed");
    expect(screen.getByRole("alert").textContent).toBe("Failed to load the summary");
  });
});
