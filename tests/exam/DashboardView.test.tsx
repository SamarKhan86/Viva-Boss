import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import type { DashboardData } from "@/types/frontend";

vi.mock("@/components/react-bits/CountUp", () => ({
  default: ({ to, suffix = "" }: { to: number; suffix?: string }) => String(to) + suffix,
}));
vi.mock("@/components/ui/spotlight", () => ({ Spotlight: "div" }));

afterEach(() => vi.restoreAllMocks());

it("retries a failed dashboard request and shows an empty workspace", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ error: "Service unavailable" }, { status: 503 }))
    .mockResolvedValueOnce(Response.json({
      overview: { averageScore: 0, sessionsCompleted: 0, minutesPractised: 0, streakDays: 0, scoreTrend: [] },
      weakTopics: [], revision: [], materials: [], recentSessions: [],
    } satisfies DashboardData));
  render(<DashboardView />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Service unavailable");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("No vivas yet")).toBeInTheDocument();
  expect(fetchSpy).toHaveBeenCalledTimes(2);
  expect(fetchSpy.mock.calls[0][0]).toMatch(/^\/api\/dashboard\?timeZone=/);
});

it("links recent sessions and revision to the saved report", async () => {
  const completedAt = "2026-12-14T12:00:00Z";
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({
    overview: { averageScore: 65, sessionsCompleted: 1, minutesPractised: 2, streakDays: 1,
      scoreTrend: [{ label: "14 Dec", score: 65 }] },
    weakTopics: [{ topic: "Joins", vivaTopic: "SQL", score: 65, attempts: 1 }],
    revision: [{ topic: "Joins", reason: "Review unmatched rows.", reportId: "saved" }],
    materials: [{ id: "m1", name: "notes.pdf", uploadedAt: completedAt }],
    recentSessions: [{ id: "saved", topic: "SQL", mode: "simulation", overallScore: 65, attempted: 1, completedAt }],
  } satisfies DashboardData));
  render(<DashboardView />);
  expect(await screen.findByText("notes.pdf")).toBeInTheDocument();
  expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "65");
  expect(screen.getByRole("link", { name: /SQL.*Simulated/ })).toHaveAttribute("href", "/report/saved");
  expect(screen.getByRole("link", { name: /View report/ })).toHaveAttribute("href", "/report/saved");
});
