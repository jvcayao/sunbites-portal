import { http, HttpResponse } from "msw";

import { render, screen, waitFor, within } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import MealPlanPage from "./page";

import type { MealPlanResponse } from "@/types/portal";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// ---------------------------------------------------------------------------
// Router mock
// ---------------------------------------------------------------------------

const mockReplace = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  usePathname: () => "/meal-plan",
}));

// ---------------------------------------------------------------------------
// Auth store mock
// ---------------------------------------------------------------------------

const mockAuthState = {
  token: "test-token",
  parent: {
    id: 1,
    first_name: "Maria",
    last_name: "Santos",
    email: "p@test.test",
    phone: null,
    address: null,
    profile_photo_url: null,
    has_subscription_student: false,
  },
  login: jest.fn(),
  logout: jest.fn(),
  updateParent: jest.fn(),
};

jest.mock("@/lib/store/auth", () => ({
  useAuthStore: Object.assign(
    (sel: (s: typeof mockAuthState) => unknown) => sel(mockAuthState),
    { getState: () => mockAuthState },
  ),
}));

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

beforeEach(() => {
  mockReplace.mockClear();
  mockAuthState.parent.has_subscription_student = false;
});

describe("MealPlanPage — route guard", () => {
  it("calls router.replace('/dashboard') and renders nothing when has_subscription_student is false", async () => {
    const { container } = render(<MealPlanPage />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/dashboard");
    });

    expect(container).toBeEmptyDOMElement();
  });

  it("does not call router.replace when has_subscription_student is true", () => {
    mockAuthState.parent.has_subscription_student = true;

    render(<MealPlanPage />);

    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("renders meal plan content when has_subscription_student is true", async () => {
    mockAuthState.parent.has_subscription_student = true;

    server.use(
      http.get(`${API}/portal/meal-planner`, () =>
        HttpResponse.json({
          visible_to_parents: true,
          days: [
            {
              day: "1",
              day_label: "Monday",
              ulam: "Adobo",
              vegetables: "Kangkong",
              fruit: "Banana",
              soup: "Sinigang",
              snacks: "Banana Bread",
            },
          ],
        } satisfies MealPlanResponse),
      ),
    );

    render(<MealPlanPage />);

    expect(
      screen.getByRole("heading", { name: "Meal Plan" }),
    ).toBeInTheDocument();
  });
});

describe("MealPlanPage — content states", () => {
  it("shows an error message when the request fails", async () => {
    mockAuthState.parent.has_subscription_student = true;
    server.use(
      http.get(`${API}/portal/meal-planner`, () =>
        HttpResponse.json({ message: "Server error" }, { status: 500 }),
      ),
    );

    render(<MealPlanPage />);

    expect(
      await screen.findByText("Failed to load meal plan. Please try again."),
    ).toBeInTheDocument();
    expectRenderFixture("error");
  });

  it("shows the not-available message when the week is hidden from parents (success response, visible_to_parents: false)", async () => {
    mockAuthState.parent.has_subscription_student = true;
    server.use(
      http.get(`${API}/portal/meal-planner`, () =>
        HttpResponse.json({
          visible_to_parents: false,
          days: [],
        } satisfies MealPlanResponse),
      ),
    );

    render(<MealPlanPage />);

    expect(
      await screen.findByText("Meal plan for this week is not yet available."),
    ).toBeInTheDocument();
    expectRenderFixture("not-available");
  });

  it("renders the full grid with day rows, every category column, and a dash for missing cells", async () => {
    mockAuthState.parent.has_subscription_student = true;
    server.use(
      http.get(`${API}/portal/meal-planner`, () =>
        HttpResponse.json({
          visible_to_parents: true,
          days: [
            {
              day: "1",
              day_label: "Monday",
              ulam: "Adobo",
              vegetables: "Kangkong",
              fruit: "Banana",
              soup: "Sinigang",
              snacks: "Banana Bread",
            },
            {
              day: "2",
              day_label: "Tuesday",
              ulam: "",
              vegetables: null,
              fruit: "Apple",
              soup: "Miswa",
              snacks: "Puto",
            },
          ],
        } satisfies MealPlanResponse),
      ),
    );

    render(<MealPlanPage />);

    expect(await screen.findByText("Monday")).toBeInTheDocument();
    expect(screen.getByText("Tuesday")).toBeInTheDocument();
    for (const label of [
      "Day",
      "Ulam",
      "Vegetables",
      "Fruit",
      "Soup",
      "Snacks",
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText("Adobo")).toBeInTheDocument();

    const tuesdayRow = screen.getByText("Tuesday").closest("tr") as HTMLElement;
    // empty string and null each render the "—" fallback (ulam, vegetables)
    expect(within(tuesdayRow).getAllByText("—")).toHaveLength(2);
    expectRenderFixture("loaded-grid");
  });

  it("switching month and week pills re-fires the query with the new activeMonth/activeWeek", async () => {
    mockAuthState.parent.has_subscription_student = true;
    const seenRequests: string[] = [];
    server.use(
      http.get(`${API}/portal/meal-planner`, ({ request }) => {
        const url = new URL(request.url);
        seenRequests.push(
          `${url.searchParams.get("month")}-${url.searchParams.get("week")}`,
        );
        return HttpResponse.json({
          visible_to_parents: true,
          days: [],
        } satisfies MealPlanResponse);
      }),
    );

    render(<MealPlanPage />);
    await waitFor(() => expect(seenRequests).toContain("june-1"));

    await userEvent.click(screen.getByRole("button", { name: "Jul" }));
    await waitFor(() => expect(seenRequests).toContain("july-1"));

    await userEvent.click(screen.getByRole("button", { name: "Week 2" }));
    await waitFor(() => expect(seenRequests).toContain("july-2"));
  });
});
