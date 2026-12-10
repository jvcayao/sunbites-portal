import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";

import { render, screen, waitFor } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import { StudentDetailShell } from "./student-detail-shell";

import type { AuthParent } from "@/types/auth";
import type { StudentDetail } from "@/types/portal";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// ---------------------------------------------------------------------------
// next/navigation mock — only `useSearchParams` is used by the shell
// ---------------------------------------------------------------------------

let mockTabParam: string | null = null;

jest.mock("next/navigation", () => ({
  useSearchParams: () => ({
    get: (key: string) => (key === "tab" ? mockTabParam : null),
  }),
}));

// ---------------------------------------------------------------------------
// Auth store mock
// ---------------------------------------------------------------------------

const mockUpdateParent = jest.fn();
let mockParent: AuthParent = {
  id: 1,
  first_name: "Maria",
  last_name: "Santos",
  email: "p@test.test",
  phone: null,
  address: null,
  profile_photo_url: null,
  has_subscription_student: false,
};

const mockAuthState = {
  get parent() {
    return mockParent;
  },
  updateParent: mockUpdateParent,
};

jest.mock("@/lib/store/auth", () => ({
  useAuthStore: Object.assign(
    (selector: (s: typeof mockAuthState) => unknown) => selector(mockAuthState),
    { getState: () => mockAuthState },
  ),
}));

// ---------------------------------------------------------------------------
// Child component mocks — each tab/header is owned and tested elsewhere;
// the shell only needs to prove it wires studentId/callbacks correctly and
// picks the right one to render.
// ---------------------------------------------------------------------------

jest.mock("./student-header", () => ({
  StudentHeader: ({ onPhotoUploaded }: { onPhotoUploaded: () => void }) => (
    <div data-testid="student-header">
      <button type="button" onClick={onPhotoUploaded}>
        trigger photo uploaded
      </button>
    </div>
  ),
}));

jest.mock("./profile-tab", () => ({
  ProfileTab: () => <div data-testid="profile-tab" />,
}));

jest.mock("./wallet-tab", () => ({
  WalletTab: ({ studentId }: { studentId: number }) => (
    <div data-testid="wallet-tab" data-student-id={studentId} />
  ),
}));

jest.mock("./order-history-tab", () => ({
  OrderHistoryTab: ({ studentId }: { studentId: number }) => (
    <div data-testid="order-history-tab" data-student-id={studentId} />
  ),
}));

jest.mock("./payment-history-tab", () => ({
  PaymentHistoryTab: ({ studentId }: { studentId: number }) => (
    <div data-testid="payment-history-tab" data-student-id={studentId} />
  ),
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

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

let requestCount = 0;

function serveStudents(data: StudentDetail[]) {
  server.use(
    http.get(`${API}/portal/students`, () => {
      requestCount += 1;
      return HttpResponse.json({ data } satisfies { data: StudentDetail[] });
    }),
  );
}

beforeEach(() => {
  requestCount = 0;
  mockTabParam = null;
  mockUpdateParent.mockClear();
  mockParent = {
    id: 1,
    first_name: "Maria",
    last_name: "Santos",
    email: "p@test.test",
    phone: null,
    address: null,
    profile_photo_url: null,
    has_subscription_student: false,
  };
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("StudentDetailShell", () => {
  it("shows a loading skeleton while the students query is in flight", async () => {
    server.use(
      http.get(`${API}/portal/students`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return HttpResponse.json({
          data: [makeStudent()],
        } satisfies { data: StudentDetail[] });
      }),
    );

    const { container } = render(<StudentDetailShell studentId={1} />);

    expect(
      container.querySelector('[data-slot="skeleton"]'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("student-header")).not.toBeInTheDocument();
    expect(screen.queryByText("Student not found.")).not.toBeInTheDocument();
    expectRenderFixture("loading");

    await screen.findByTestId("student-header");
  });

  it("shows 'Student not found.' when no fetched student matches the id", async () => {
    serveStudents([makeStudent({ id: 99 })]);

    render(<StudentDetailShell studentId={1} />);

    expect(await screen.findByText("Student not found.")).toBeInTheDocument();
    expect(screen.queryByTestId("student-header")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expectRenderFixture("not-found");
  });

  it("defaults to the Profile tab when the URL has no tab param", async () => {
    mockTabParam = null;
    serveStudents([makeStudent()]);

    render(<StudentDetailShell studentId={1} />);

    expect(await screen.findByTestId("student-header")).toBeInTheDocument();
    expect(screen.getByTestId("profile-tab")).toBeInTheDocument();
    expect(screen.queryByTestId("wallet-tab")).not.toBeInTheDocument();
    expect(screen.queryByTestId("order-history-tab")).not.toBeInTheDocument();
    expectRenderFixture("loaded-profile-default");
  });

  it("initializes the active tab from the URL's ?tab= param", async () => {
    mockTabParam = "wallet";
    serveStudents([makeStudent()]);

    render(<StudentDetailShell studentId={1} />);

    await screen.findByTestId("student-header");
    expect(screen.getByTestId("wallet-tab")).toHaveAttribute(
      "data-student-id",
      "1",
    );
    expect(screen.queryByTestId("profile-tab")).not.toBeInTheDocument();
    expectRenderFixture("loaded-wallet-from-url");
  });

  it("uses the ARIA tabs pattern (role=tablist/tab, aria-selected), matching the notifications screen (F-49)", async () => {
    serveStudents([makeStudent()]);

    render(<StudentDetailShell studentId={1} />);
    await screen.findByTestId("profile-tab");

    expect(
      screen.getByRole("tablist", { name: "Student tabs" }),
    ).toBeInTheDocument();

    const profileTab = screen.getByRole("tab", { name: "Profile" });
    expect(profileTab).toHaveAttribute("aria-selected", "true");

    const walletTab = screen.getByRole("tab", { name: "Wallet" });
    expect(walletTab).toHaveAttribute("aria-selected", "false");
  });

  it("switches tabs locally on click, without changing the URL", async () => {
    const pushStateSpy = jest.spyOn(window.history, "pushState");
    const replaceStateSpy = jest.spyOn(window.history, "replaceState");
    serveStudents([makeStudent()]);

    render(<StudentDetailShell studentId={1} />);
    await screen.findByTestId("profile-tab");

    await userEvent.click(screen.getByRole("tab", { name: "Order History" }));

    expect(screen.getByTestId("order-history-tab")).toBeInTheDocument();
    expect(screen.queryByTestId("profile-tab")).not.toBeInTheDocument();
    expect(pushStateSpy).not.toHaveBeenCalled();
    expect(replaceStateSpy).not.toHaveBeenCalled();
    expectRenderFixture("loaded-order-history-selected");

    pushStateSpy.mockRestore();
    replaceStateSpy.mockRestore();
  });

  it("shows a Payment tab for a subscription student and renders PaymentHistoryTab when selected", async () => {
    serveStudents([makeStudent({ student_type: "subscription" })]);

    render(<StudentDetailShell studentId={1} />);
    await screen.findByTestId("profile-tab");

    const paymentTabButton = screen.getByRole("tab", { name: "Payment" });
    await userEvent.click(paymentTabButton);

    expect(screen.getByTestId("payment-history-tab")).toHaveAttribute(
      "data-student-id",
      "1",
    );
    expectRenderFixture("loaded-payment-tab");
  });

  it("does not show a Payment tab button for a non-subscription student", async () => {
    serveStudents([makeStudent({ student_type: "non_subscription" })]);

    render(<StudentDetailShell studentId={1} />);
    await screen.findByTestId("profile-tab");

    expect(
      screen.queryByRole("button", { name: "Payment" }),
    ).not.toBeInTheDocument();
    expectRenderFixture("no-payment-tab-non-subscription");
  });

  it("falls back to the Profile tab for a non-subscription student with ?tab=payment (F-34)", async () => {
    mockTabParam = "payment";
    serveStudents([makeStudent({ student_type: "non_subscription" })]);

    render(<StudentDetailShell studentId={1} />);

    await screen.findByTestId("student-header");
    // No tab button exists for "payment" on a non-subscription student, so there's truly no
    // way to click into it, and the URL-provided tab doesn't apply to this student either --
    // it falls back to Profile instead of leaving the panel blank.
    expect(
      screen.queryByRole("button", { name: "Payment" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId("payment-history-tab")).not.toBeInTheDocument();
    expect(screen.getByTestId("profile-tab")).toBeInTheDocument();
    expect(screen.queryByTestId("wallet-tab")).not.toBeInTheDocument();
    expect(screen.queryByTestId("order-history-tab")).not.toBeInTheDocument();
    expectRenderFixture("fallback-profile-payment-non-subscription");
  });

  it("does not call updateParent when has_subscription_student already matches", async () => {
    mockParent.has_subscription_student = true;
    serveStudents([makeStudent({ student_type: "subscription" })]);

    render(<StudentDetailShell studentId={1} />);
    await screen.findByTestId("profile-tab");

    expect(mockUpdateParent).not.toHaveBeenCalled();
  });

  it("calls updateParent exactly once when the fetched list's subscription status doesn't match, regardless of which student is viewed", async () => {
    mockParent.has_subscription_student = false;
    serveStudents([
      makeStudent({ id: 1, student_type: "non_subscription" }),
      makeStudent({ id: 2, student_type: "subscription" }),
    ]);

    render(<StudentDetailShell studentId={1} />);
    await screen.findByTestId("profile-tab");

    await waitFor(() => expect(mockUpdateParent).toHaveBeenCalledTimes(1));
    expect(mockUpdateParent).toHaveBeenCalledWith({
      ...mockParent,
      has_subscription_student: true,
    });
  });

  it("invalidates the students query when the header reports a photo upload", async () => {
    serveStudents([makeStudent()]);

    render(<StudentDetailShell studentId={1} />);
    await screen.findByTestId("student-header");
    expect(requestCount).toBe(1);

    await userEvent.click(
      screen.getByRole("button", { name: "trigger photo uploaded" }),
    );

    await waitFor(() => expect(requestCount).toBe(2));
  });
});
