"use client";

import { render, screen } from "@/__tests__/test-utils";
import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import StudentsPage from "./page";
import type { StudentDetail } from "@/types/portal";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const mockUpdateParent = jest.fn();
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
  updateParent: mockUpdateParent,
};

jest.mock("@/lib/store/auth", () => ({
  useAuthStore: Object.assign(
    (sel: (s: typeof mockAuthState) => unknown) => sel(mockAuthState),
    { getState: () => mockAuthState },
  ),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => "/students",
}));

const studentFixture: StudentDetail = {
  id: 1,
  student_number: "2024-001",
  full_name: "Juan Dela Cruz",
  first_name: "Juan",
  last_name: "Dela Cruz",
  grade_level: "Grade 3",
  section: "Rizal",
  birthday: "2016-03-10",
  notes: "No notes.",
  qr_code: "SB-2024001",
  photo_url: "https://sunbites.test/photos/1.jpg",
  branch_name: "Main Branch",
  allergies: "None known.",
  wallet_balance: 500,
  credit_balance: 0,
  wallet_alert_threshold: 0,
  enrollment_status: "enrolled",
  student_type: "subscription",
  subscription_monthly_status: null,
};

beforeEach(() => {
  mockUpdateParent.mockClear();
  server.use(
    http.get(`${API}/portal/students`, () =>
      HttpResponse.json({ data: [studentFixture] } satisfies {
        data: StudentDetail[];
      }),
    ),
  );
});

describe("StudentsPage", () => {
  it("renders students returned from the API", async () => {
    render(<StudentsPage />);
    expect(await screen.findByText("Juan Dela Cruz")).toBeInTheDocument();
    expect(screen.getByText("Grade 3 · Main Branch")).toBeInTheDocument();
    expectRenderFixture("loaded");
  });

  it("calls updateParent when subscription flag does not match live data", async () => {
    render(<StudentsPage />);
    await screen.findByText("Juan Dela Cruz");
    expect(mockUpdateParent).toHaveBeenCalledWith(
      expect.objectContaining({ has_subscription_student: true }),
    );
  });

  it("shows empty state when no students are linked", async () => {
    server.use(
      http.get(`${API}/portal/students`, () =>
        HttpResponse.json({ data: [] } satisfies { data: StudentDetail[] }),
      ),
    );
    render(<StudentsPage />);
    expect(
      await screen.findByText("No students linked to your account."),
    ).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("shows an error message when students fail to load", async () => {
    server.use(
      http.get(`${API}/portal/students`, () =>
        HttpResponse.json({ message: "Server error" }, { status: 500 }),
      ),
    );
    render(<StudentsPage />);
    expect(
      await screen.findByText(
        "Failed to load students. Please refresh the page.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("shows an unenrolled student instead of crashing", async () => {
    server.use(
      http.get(`${API}/portal/students`, () =>
        HttpResponse.json({
          data: [{ ...studentFixture, enrollment_status: "unenrolled" }],
        } satisfies { data: StudentDetail[] }),
      ),
    );
    render(<StudentsPage />);
    expect(await screen.findByText("Juan Dela Cruz")).toBeInTheDocument();
    expect(screen.getByText("Unenrolled")).toBeInTheDocument();
    expectRenderFixture("unenrolled-loaded");
  });
});
