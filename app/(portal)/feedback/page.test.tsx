import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { render, screen, waitFor, within } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import FeedbackPage from "./page";

import type {
  FeedbackItem,
  FeedbackResponse,
  StudentDetail,
} from "@/types/portal";

// ---------------------------------------------------------------------------
// sonner mock — isolates the submit mutation's success/error toast branches,
// same pattern as student-header.test.tsx.
// ---------------------------------------------------------------------------

jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

const mockToastError = jest.mocked(toast.error);
const mockToastSuccess = jest.mocked(toast.success);

// ---------------------------------------------------------------------------
// Auth store mock — mutable object so tests can assert `updateParent` calls
// and control `parent.has_subscription_student`, same pattern as
// meal-plan/page.test.tsx.
// ---------------------------------------------------------------------------

const mockAuthState = {
  token: "test-token",
  parent: {
    id: 1,
    first_name: "Maria",
    last_name: "Santos",
    email: "parent@sunbites.test",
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
// Fixtures / helpers
// ---------------------------------------------------------------------------

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

function makeStudent(overrides: Partial<StudentDetail> = {}): StudentDetail {
  return {
    id: 1,
    student_number: "2024-001",
    full_name: "Juan Dela Cruz",
    first_name: "Juan",
    last_name: "Dela Cruz",
    grade_level: "Grade 3",
    section: null,
    birthday: null,
    notes: null,
    qr_code: "SB-1",
    photo_url: null,
    branch_name: "Main Branch",
    allergies: null,
    wallet_balance: 500,
    credit_balance: 0,
    wallet_alert_threshold: 0,
    enrollment_status: "enrolled",
    student_type: "non_subscription",
    subscription_monthly_status: null,
    ...overrides,
  };
}

function makeFeedbackItem(overrides: Partial<FeedbackItem> = {}): FeedbackItem {
  return {
    id: 1,
    category: "FoodQuality",
    message: "The lunch was great today!",
    admin_reply: null,
    replied_at: null,
    created_at: "2026-03-01T08:00:00Z",
    ...overrides,
  };
}

/** The real create response omits admin_reply/replied_at (store() never sets them). */
function asCreateResponse(
  item: FeedbackItem,
): Omit<FeedbackItem, "admin_reply" | "replied_at"> {
  const clone: Partial<FeedbackItem> = { ...item };
  delete clone.admin_reply;
  delete clone.replied_at;
  return clone as Omit<FeedbackItem, "admin_reply" | "replied_at">;
}

function makeMeta(total: number) {
  return { current_page: 1, last_page: 1, per_page: 20, total };
}

function mockStudents(students: StudentDetail[]) {
  server.use(
    http.get(`${API}/portal/students`, () =>
      HttpResponse.json({ data: students }),
    ),
  );
}

function mockFeedbackList(response: FeedbackResponse) {
  server.use(
    http.get(`${API}/portal/feedback`, () => HttpResponse.json(response)),
  );
}

beforeEach(() => {
  mockToastError.mockClear();
  mockToastSuccess.mockClear();
  mockAuthState.updateParent.mockClear();
  mockAuthState.parent.has_subscription_student = false;
  // Default baseline: no students, no feedback history — individual tests override.
  mockStudents([]);
  mockFeedbackList({ data: [], meta: makeMeta(0) });
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("FeedbackPage", () => {
  it("renders the page heading and subtitle", async () => {
    render(<FeedbackPage />);
    expect(screen.getByText("Feedback")).toBeInTheDocument();
    expect(
      screen.getByText("Share your thoughts and view admin responses."),
    ).toBeInTheDocument();
    await screen.findByText("No feedback submitted yet.");
  });

  describe("FeedbackForm — student selector", () => {
    it("shows only the default option when the student list is empty", async () => {
      render(<FeedbackPage />);
      await screen.findByText("No feedback submitted yet.");

      const select = screen.getByLabelText(
        "About (optional)",
      ) as HTMLSelectElement;
      expect(select.options).toHaveLength(1);
      expect(select.options[0].textContent).toBe(
        "General / Not about a specific student",
      );
    });

    it("lists each student's full name as an option once the list loads", async () => {
      mockStudents([
        makeStudent({ id: 1, full_name: "Juan Dela Cruz" }),
        makeStudent({ id: 2, full_name: "Maria Reyes" }),
      ]);

      render(<FeedbackPage />);

      const select = (await screen.findByLabelText(
        "About (optional)",
      )) as HTMLSelectElement;
      await waitFor(() => expect(select.options).toHaveLength(3));
      expect(select.options[1].textContent).toBe("Juan Dela Cruz");
      expect(select.options[1].value).toBe("1");
      expect(select.options[2].textContent).toBe("Maria Reyes");
    });
  });

  describe("FeedbackForm — has_subscription_student sync effect", () => {
    it("calls updateParent when the store flag disagrees with the fetched student list", async () => {
      mockAuthState.parent.has_subscription_student = false;
      mockStudents([makeStudent({ student_type: "subscription" })]);

      render(<FeedbackPage />);

      await waitFor(() =>
        expect(mockAuthState.updateParent).toHaveBeenCalledWith({
          ...mockAuthState.parent,
          has_subscription_student: true,
        }),
      );
    });

    it("does not call updateParent when the store flag already matches", async () => {
      mockAuthState.parent.has_subscription_student = true;
      mockStudents([makeStudent({ student_type: "subscription" })]);

      render(<FeedbackPage />);

      await screen.findByLabelText("About (optional)");
      expect(mockAuthState.updateParent).not.toHaveBeenCalled();
    });

    it("does not call updateParent while the student list has not loaded (error)", async () => {
      server.use(
        http.get(
          `${API}/portal/students`,
          () => new HttpResponse(null, { status: 500 }),
        ),
      );

      render(<FeedbackPage />);

      await screen.findByText("No feedback submitted yet.");
      expect(mockAuthState.updateParent).not.toHaveBeenCalled();
    });
  });

  describe("FeedbackForm — category select", () => {
    it("renders the default option plus exactly the 5 known categories in order", async () => {
      render(<FeedbackPage />);
      await screen.findByText("No feedback submitted yet.");

      const select = screen.getByLabelText("Category") as HTMLSelectElement;
      const labels = Array.from(select.options).map((o) => o.textContent);
      expect(labels).toEqual([
        "Select a category…",
        "Food Quality",
        "Service",
        "Portion Size",
        "Cleanliness",
        "General",
      ]);
      const values = Array.from(select.options).map((o) => o.value);
      expect(values).toEqual([
        "",
        "FoodQuality",
        "Service",
        "PortionSize",
        "Cleanliness",
        "General",
      ]);
    });
  });

  describe("StarRating", () => {
    it("highlights stars up to and including the clicked star, and leaves the rest dim", async () => {
      const user = userEvent.setup();
      render(<FeedbackPage />);
      await screen.findByText("No feedback submitted yet.");

      await user.click(screen.getByRole("button", { name: "3 stars" }));

      expect(screen.getByRole("button", { name: "1 star" })).toHaveClass(
        "text-amber-400",
      );
      expect(screen.getByRole("button", { name: "3 stars" })).toHaveClass(
        "text-amber-400",
      );
      expect(screen.getByRole("button", { name: "4 stars" })).toHaveClass(
        "text-muted-foreground/30",
      );
    });
  });

  describe("FeedbackForm — validation", () => {
    it("shows all three field errors when submitting a fully empty form, without calling the API", async () => {
      let submitCalled = false;
      server.use(
        http.post(`${API}/portal/feedback`, () => {
          submitCalled = true;
          return HttpResponse.json(asCreateResponse(makeFeedbackItem()));
        }),
      );
      const user = userEvent.setup();
      render(<FeedbackPage />);
      await screen.findByText("No feedback submitted yet.");

      await user.click(screen.getByRole("button", { name: "Submit Feedback" }));

      expect(
        await screen.findByText("Please select a category"),
      ).toBeInTheDocument();
      expect(screen.getByText("Please select a rating")).toBeInTheDocument();
      expect(
        screen.getByText("Message must be at least 10 characters"),
      ).toBeInTheDocument();
      expect(submitCalled).toBe(false);
      expectRenderFixture("validation-errors");
    });

    it("shows only the message error when category and rating are valid but the message is too short", async () => {
      const user = userEvent.setup();
      render(<FeedbackPage />);
      await screen.findByText("No feedback submitted yet.");

      await user.selectOptions(screen.getByLabelText("Category"), "Service");
      await user.click(screen.getByRole("button", { name: "4 stars" }));
      await user.type(screen.getByLabelText("Message"), "short");
      await user.click(screen.getByRole("button", { name: "Submit Feedback" }));

      expect(
        await screen.findByText("Message must be at least 10 characters"),
      ).toBeInTheDocument();
      expect(
        screen.queryByText("Please select a category"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText("Please select a rating"),
      ).not.toBeInTheDocument();
    });
  });

  describe("FeedbackForm — submit success", () => {
    it("submits the chosen student/category/rating/message, resets the form, shows a success toast, and refetches previous feedback", async () => {
      mockStudents([makeStudent({ id: 7, full_name: "Juan Dela Cruz" })]);
      let feedbackCalls = 0;
      server.use(
        http.get(`${API}/portal/feedback`, () => {
          feedbackCalls += 1;
          if (feedbackCalls === 1) {
            return HttpResponse.json({ data: [], meta: makeMeta(0) });
          }
          return HttpResponse.json({
            data: [makeFeedbackItem({ message: "Great service overall!" })],
            meta: makeMeta(1),
          });
        }),
      );
      const captured: { body: Record<string, unknown> | null } = { body: null };
      server.use(
        http.post(`${API}/portal/feedback`, async ({ request }) => {
          captured.body = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json(asCreateResponse(makeFeedbackItem()));
        }),
      );

      const user = userEvent.setup();
      render(<FeedbackPage />);
      await screen.findByText("No feedback submitted yet.");

      await user.selectOptions(screen.getByLabelText("About (optional)"), "7");
      await user.selectOptions(screen.getByLabelText("Category"), "Service");
      await user.click(screen.getByRole("button", { name: "5 stars" }));
      await user.type(
        screen.getByLabelText("Message"),
        "Great service overall!",
      );
      await user.click(screen.getByRole("button", { name: "Submit Feedback" }));

      await waitFor(() =>
        expect(mockToastSuccess).toHaveBeenCalledWith(
          "Feedback submitted. Thank you!",
        ),
      );
      expect(captured.body).toEqual({
        student_id: 7,
        category: "Service",
        rating: 5,
        message: "Great service overall!",
      });

      // Form reset.
      expect(
        (screen.getByLabelText("Category") as HTMLSelectElement).value,
      ).toBe("");
      expect(
        (screen.getByLabelText("Message") as HTMLTextAreaElement).value,
      ).toBe("");
      expect(screen.getByRole("button", { name: "1 star" })).not.toHaveClass(
        "text-amber-400",
      );

      // Previous-feedback query was invalidated and refetched with the new item.
      expect(
        await screen.findByText("Great service overall!"),
      ).toBeInTheDocument();
      expect(feedbackCalls).toBeGreaterThanOrEqual(2);
      expectRenderFixture("submit-success");
    });
  });

  describe("FeedbackForm — submit error", () => {
    it("shows the API's error message in a toast", async () => {
      server.use(
        http.post(`${API}/portal/feedback`, () =>
          HttpResponse.json({ message: "Rate limited." }, { status: 429 }),
        ),
      );
      const user = userEvent.setup();
      render(<FeedbackPage />);
      await screen.findByText("No feedback submitted yet.");

      await user.selectOptions(screen.getByLabelText("Category"), "General");
      await user.click(screen.getByRole("button", { name: "2 stars" }));
      await user.type(screen.getByLabelText("Message"), "Needs improvement.");
      await user.click(screen.getByRole("button", { name: "Submit Feedback" }));

      await waitFor(() =>
        expect(mockToastError).toHaveBeenCalledWith("Rate limited."),
      );
    });

    it("falls back to a generic message when the error has no message field", async () => {
      server.use(
        http.post(`${API}/portal/feedback`, () =>
          HttpResponse.json({}, { status: 500 }),
        ),
      );
      const user = userEvent.setup();
      render(<FeedbackPage />);
      await screen.findByText("No feedback submitted yet.");

      await user.selectOptions(screen.getByLabelText("Category"), "General");
      await user.click(screen.getByRole("button", { name: "2 stars" }));
      await user.type(screen.getByLabelText("Message"), "Needs improvement.");
      await user.click(screen.getByRole("button", { name: "Submit Feedback" }));

      await waitFor(() =>
        expect(mockToastError).toHaveBeenCalledWith(
          "Failed to submit feedback.",
        ),
      );
    });
  });

  describe("PreviousFeedbackSection", () => {
    it("shows a loading skeleton while the feedback history is in flight", () => {
      const { container } = render(<FeedbackPage />);
      expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
        2,
      );
    });

    it("shows an error message when the feedback history fails to load", async () => {
      server.use(
        http.get(
          `${API}/portal/feedback`,
          () => new HttpResponse(null, { status: 500 }),
        ),
      );
      render(<FeedbackPage />);

      expect(
        await screen.findByText("Failed to load feedback history."),
      ).toBeInTheDocument();
      expectRenderFixture("feedback-history-error");
    });

    it("shows the empty state when there is no feedback history", async () => {
      render(<FeedbackPage />);
      expect(
        await screen.findByText("No feedback submitted yet."),
      ).toBeInTheDocument();
      expectRenderFixture("feedback-history-empty");
    });

    it("renders a feedback item with its category badge, date and message, and no staff-reply box when there is no reply", async () => {
      mockFeedbackList({
        data: [
          makeFeedbackItem({
            category: "Cleanliness",
            message: "The canteen floor was wet.",
            created_at: "2026-03-05T08:00:00Z",
            admin_reply: null,
          }),
        ],
        meta: makeMeta(1),
      });
      render(<FeedbackPage />);

      expect(
        await screen.findByText("The canteen floor was wet."),
      ).toBeInTheDocument();
      const historySection = screen
        .getByRole("heading", { name: "My Previous Feedback" })
        .closest("section") as HTMLElement;
      expect(
        within(historySection).getByText("Cleanliness"),
      ).toBeInTheDocument();
      expect(
        within(historySection).getByText("March 5, 2026"),
      ).toBeInTheDocument();
      expect(
        within(historySection).queryByText("Staff Reply"),
      ).not.toBeInTheDocument();
    });

    it("renders the staff reply block (text and replied-at date) when admin_reply is present", async () => {
      mockFeedbackList({
        data: [
          makeFeedbackItem({
            message: "Food was cold.",
            admin_reply: "Sorry about that, we'll fix it.",
            replied_at: "2026-03-06T09:00:00.000000Z",
          }),
        ],
        meta: makeMeta(1),
      });
      render(<FeedbackPage />);

      expect(await screen.findByText("Food was cold.")).toBeInTheDocument();
      expect(screen.getByText("Staff Reply")).toBeInTheDocument();
      expect(
        screen.getByText("Sorry about that, we'll fix it."),
      ).toBeInTheDocument();
      expect(screen.getByText("March 6, 2026")).toBeInTheDocument();
      expectRenderFixture("feedback-history-with-reply");
    });

    it("falls back to the raw category string and the muted color for a category outside the known 5", async () => {
      mockFeedbackList({
        data: [makeFeedbackItem({ category: "Snacks" })],
        meta: makeMeta(1),
      });
      render(<FeedbackPage />);

      const badge = await screen.findByText("Snacks");
      expect(badge).toHaveClass("bg-muted", "text-muted-foreground");
      expectRenderFixture("feedback-history-unmapped-category");
    });
  });
});
