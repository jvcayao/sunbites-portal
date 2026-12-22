import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { render, screen } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import ResetPasswordPage from "./page";

import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { ApiError } from "@/types/auth";

let mockSearchParams = new URLSearchParams();
const mockRouterReplace = jest.fn();

jest.mock("next/navigation", () => ({
  useSearchParams: () => mockSearchParams,
  usePathname: () => "/reset-password",
  useRouter: () => ({ replace: mockRouterReplace }),
}));

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

beforeEach(() => {
  mockSearchParams = new URLSearchParams(
    "token=reset-token-123&email=parent@sunbites.test",
  );
});

describe("ResetPasswordPage", () => {
  it("shows the invalid-link message when both token and email are missing", () => {
    mockSearchParams = new URLSearchParams();

    render(<ResetPasswordPage />);

    expect(screen.getByText("Invalid reset link.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Request a new reset link" }),
    ).toHaveAttribute("href", "/forgot-password");
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
    expectRenderFixture("invalid-link");
  });

  it("shows the invalid-link message when the token is present but the email is missing", () => {
    mockSearchParams = new URLSearchParams("token=reset-token-123");

    render(<ResetPasswordPage />);

    expect(screen.getByText("Invalid reset link.")).toBeInTheDocument();
  });

  it("shows the invalid-link message when the email is present but the token is missing", () => {
    mockSearchParams = new URLSearchParams("email=parent@sunbites.test");

    render(<ResetPasswordPage />);

    expect(screen.getByText("Invalid reset link.")).toBeInTheDocument();
  });

  it("renders the reset-password form with the emailed address shown", () => {
    render(<ResetPasswordPage />);

    expect(screen.getByText("Reset your password")).toBeInTheDocument();
    expect(screen.getByText("parent@sunbites.test")).toBeInTheDocument();
    expect(screen.getByLabelText("New password")).toBeInTheDocument();
    expect(screen.getByLabelText("Confirm password")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reset Password" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to sign in" }),
    ).toHaveAttribute("href", "/login");
    expectRenderFixture("loaded-form");
  });

  it("shows a field error when the new password is shorter than 8 characters", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "short1");
    await user.type(screen.getByLabelText("Confirm password"), "short1");
    await user.click(screen.getByRole("button", { name: "Reset Password" }));

    expect(
      await screen.findByText("Password must be at least 8 characters"),
    ).toBeInTheDocument();
    expectRenderFixture("field-error-short-password");
  });

  it("shows a mismatch error when the confirmation does not match the password", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(screen.getByLabelText("Confirm password"), "differentpass");
    await user.click(screen.getByRole("button", { name: "Reset Password" }));

    expect(
      await screen.findByText("Passwords do not match"),
    ).toBeInTheDocument();
  });

  it("shows a required error when the confirmation is left empty", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.click(screen.getByRole("button", { name: "Reset Password" }));

    expect(
      await screen.findByText("Please confirm your password"),
    ).toBeInTheDocument();
  });

  it("submits token, email and the new password, then shows the password-updated success state", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.post(`${API}/portal/auth/password/reset`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ message: "Password reset." });
      }),
    );

    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Reset Password" }));

    expect(await screen.findByText("Password updated!")).toBeInTheDocument();
    expect(
      screen.getByText("Your password has been reset successfully."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("You can now sign in with your new password."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Sign in to your account" }),
    ).toHaveAttribute("href", "/login");
    expect(captured.body).toEqual({
      token: "reset-token-123",
      email: "parent@sunbites.test",
      password: "Longenoughpass1!",
      password_confirmation: "Longenoughpass1!",
    });
    expectRenderFixture("success");
  });

  it("shows an invalid-or-expired message with a link to request a new one when the API rejects the token", async () => {
    server.use(
      http.post(`${API}/portal/auth/password/reset`, () =>
        HttpResponse.json(
          {
            errors: { token: ["The token field is invalid."] },
          } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Reset Password" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(
      "This reset link is invalid or has expired.",
    );
    expect(
      screen.getByRole("link", { name: "Request a new link." }),
    ).toHaveAttribute("href", "/forgot-password");
    expectRenderFixture("token-error");
  });

  it("falls back to the API message when the error has no token field", async () => {
    server.use(
      http.post(`${API}/portal/auth/password/reset`, () =>
        HttpResponse.json(
          {
            message: "This password reset token is invalid.",
          } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Reset Password" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(
      "This password reset token is invalid.",
    );
  });

  it("falls back to a generic message when the error has neither a token field nor a message", async () => {
    server.use(
      http.post(`${API}/portal/auth/password/reset`, () =>
        HttpResponse.json({} satisfies ApiError, { status: 422 }),
      ),
    );

    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Reset Password" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(
      "Something went wrong. Please try again.",
    );
  });

  it("disables the submit button and shows the pending label while the request is in flight", async () => {
    server.use(
      http.post(`${API}/portal/auth/password/reset`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return HttpResponse.json({ message: "Password reset." });
      }),
    );

    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Reset Password" }));

    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    expectRenderFixture("disabled-pending");
  });
});
