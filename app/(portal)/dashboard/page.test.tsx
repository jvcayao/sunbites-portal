import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { render, screen } from "@/__tests__/test-utils";

import DashboardPage from "./page";

import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { DashboardData } from "@/types/portal";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

jest.mock("./_components/spending-insights", () => ({
  SpendingInsights: ({ students }: { students: unknown[] }) => (
    <div data-testid="spending-insights" data-count={students.length} />
  ),
}));

type DashboardStudent = DashboardData["students"][number];

const studentFixture: DashboardStudent = {
  id: 1,
  student_number: "2024-001",
  full_name: "Juan Dela Cruz",
  grade_level: "Grade 3",
  branch_name: "Main Branch",
  wallet_balance: 500,
  credit_balance: 0,
  wallet_alert_threshold: 0,
  enrollment_status: "enrolled",
  student_type: "subscription",
};

function mockDashboard(data: DashboardData) {
  server.use(
    http.get(`${API}/portal/dashboard`, () => HttpResponse.json(data)),
  );
}

describe("DashboardPage", () => {
  it("shows skeletons while loading", async () => {
    server.use(
      http.get(`${API}/portal/dashboard`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return HttpResponse.json({
          students: [studentFixture],
          recent_orders: [],
        } satisfies DashboardData);
      }),
    );

    render(<DashboardPage />);

    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Your Kids")).toBeInTheDocument();
    expect(screen.queryByTestId("spending-insights")).not.toBeInTheDocument();
    expectRenderFixture("loading");

    await screen.findByText("Juan Dela Cruz");
  });

  it("shows an error message when the dashboard fails to load", async () => {
    server.use(
      http.get(`${API}/portal/dashboard`, () =>
        HttpResponse.json({ message: "Server error" }, { status: 500 }),
      ),
    );

    render(<DashboardPage />);

    expect(
      await screen.findByText(
        "Failed to load dashboard. Please refresh the page.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("spending-insights")).not.toBeInTheDocument();
    expectRenderFixture("error");
  });

  it("shows an empty state when no students are linked", async () => {
    mockDashboard({ students: [], recent_orders: [] });

    render(<DashboardPage />);

    expect(
      await screen.findByText("No students linked to your account yet."),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("spending-insights")).not.toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("renders student cards and passes students through to SpendingInsights", async () => {
    mockDashboard({ students: [studentFixture], recent_orders: [] });

    render(<DashboardPage />);

    expect(await screen.findByText("Juan Dela Cruz")).toBeInTheDocument();
    expect(screen.getByText("Grade 3 · Main Branch")).toBeInTheDocument();
    expect(screen.getByText("Subscription")).toBeInTheDocument();
    expect(screen.getByText("PHP 500.00")).toBeInTheDocument();
    expect(screen.queryByText("Credit owed")).not.toBeInTheDocument();

    const insights = screen.getByTestId("spending-insights");
    expect(insights).toHaveAttribute("data-count", "1");
    expectRenderFixture("loaded");
  });

  it("shows the credit-owed line for a non-subscription student who owes money", async () => {
    mockDashboard({
      students: [
        {
          ...studentFixture,
          student_type: "non_subscription",
          credit_balance: 150,
        },
      ],
      recent_orders: [],
    });

    render(<DashboardPage />);

    expect(await screen.findByText("Juan Dela Cruz")).toBeInTheDocument();
    expect(screen.getByText("Non-Subscription")).toBeInTheDocument();
    expect(screen.getByText("Credit owed")).toBeInTheDocument();
    expect(screen.getByText("PHP 150.00")).toBeInTheDocument();
    expectRenderFixture("loaded-credit-owed");
  });
});
