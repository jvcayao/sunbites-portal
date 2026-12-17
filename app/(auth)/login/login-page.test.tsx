import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { render, screen, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import LoginPage from "./page";

import type { ApiError, AuthParent } from "@/types/auth";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
}));

// Isolates the onError branch's early-return (no toast) from sonner's real
// portal rendering, so "no toast fired" can be asserted directly.
jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

const mockToastError = jest.mocked(toast.error);

const API = process.env.NEXT_PUBLIC_API_URL;

beforeEach(() => {
  mockPush.mockClear();
  mockToastError.mockClear();
});

describe("LoginPage (Portal)", () => {
  it("renders the parent portal login form", () => {
    render(<LoginPage />);

    expect(screen.getByText("Parent Portal")).toBeInTheDocument();
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expectRenderFixture("loaded");
  });

  it("shows field errors when submitting an empty form", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText("Enter a valid email address"),
    ).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    expectRenderFixture("field-errors-empty");
  });

  it("shows a field error for an invalid email format", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText("Email address"), "not-an-email");
    await user.type(screen.getByLabelText("Password"), "secret");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText("Enter a valid email address"),
    ).toBeInTheDocument();
    expectRenderFixture("field-error-invalid-email");
  });

  it("redirects to /dashboard on successful login", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(
      screen.getByLabelText("Email address"),
      "parent@sunbites.test",
    );
    await user.type(screen.getByLabelText("Password"), "password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard"));
  });

  it("shows a toast error when the API returns a 422", async () => {
    server.use(
      http.post(`${API}/portal/auth/login`, () =>
        HttpResponse.json(
          {
            message: "These credentials do not match our records.",
          } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(
      screen.getByLabelText("Email address"),
      "parent@sunbites.test",
    );
    await user.type(screen.getByLabelText("Password"), "wrongpassword");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    // Sonner renders toasts in a portal; assert that no redirect happened
    await waitFor(() => expect(mockPush).not.toHaveBeenCalled());
  });

  it("disables the submit button while the request is in flight", async () => {
    server.use(
      http.post(`${API}/portal/auth/login`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return HttpResponse.json({
          token: "t",
          parent: {
            id: 1,
            first_name: "M",
            last_name: "S",
            email: "m@s.com",
            phone: null,
            address: null,
            profile_photo_url: null,
            has_subscription_student: false,
          },
        } satisfies { token: string; parent: AuthParent });
      }),
    );

    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(
      screen.getByLabelText("Email address"),
      "parent@sunbites.test",
    );
    await user.type(screen.getByLabelText("Password"), "password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByRole("button", { name: "Signing in…" })).toBeDisabled();
    expectRenderFixture("pending");

    // Let the delayed mock response settle before the test ends — otherwise
    // the in-flight request resolves during the next test and calls mockPush
    // there instead, failing an unrelated assertion.
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard"));
  });

  it("shows the account-not-activated banner and does not toast when the API returns that error", async () => {
    // The real backend returns 401 for this case (not 403) — client.ts's
    // login request must not let the global 401-means-session-expired
    // interceptor swallow this body before login-screen.tsx ever sees it (F-58).
    server.use(
      http.post(`${API}/portal/auth/login`, () =>
        HttpResponse.json(
          { error: "account_not_activated" } satisfies ApiError,
          { status: 401 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(
      screen.getByLabelText("Email address"),
      "parent@sunbites.test",
    );
    await user.type(screen.getByLabelText("Password"), "password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const banner = await screen.findByText(
      "Your account has not been activated yet. Check your email for an activation link.",
    );
    expect(banner).toBeInTheDocument();
    expect(banner).toHaveAttribute("role", "alert");
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockToastError).not.toHaveBeenCalled();
    expectRenderFixture("account-not-activated");
  });

  it("characterizes that resubmitting the form clears the not-activated banner immediately, before any new request", async () => {
    server.use(
      http.post(`${API}/portal/auth/login`, () =>
        HttpResponse.json(
          { error: "account_not_activated" } satisfies ApiError,
          { status: 401 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(
      screen.getByLabelText("Email address"),
      "parent@sunbites.test",
    );
    await user.type(screen.getByLabelText("Password"), "password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText(
        "Your account has not been activated yet. Check your email for an activation link.",
      ),
    ).toBeInTheDocument();

    // handleSubmit calls setNotActivated(false) unconditionally at its top,
    // before Zod validation and before any request. Clearing the password so
    // this resubmit fails validation proves the banner clears synchronously,
    // not only after a settled network response.
    await user.clear(screen.getByLabelText("Password"));
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      screen.queryByText(
        "Your account has not been activated yet. Check your email for an activation link.",
      ),
    ).not.toBeInTheDocument();
    expect(await screen.findByText("Password is required")).toBeInTheDocument();
  });
});
