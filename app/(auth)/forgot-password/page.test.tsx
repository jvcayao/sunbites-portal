import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { render, screen } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import ForgotPasswordPage from "./page";

import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { ApiError } from "@/types/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

describe("ForgotPasswordPage", () => {
  it("renders the request-reset-link form", () => {
    render(<ForgotPasswordPage />);

    expect(screen.getByText("Reset your password")).toBeInTheDocument();
    expect(
      screen.getByText("Enter your email and we'll send you a reset link."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Send Reset Link" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to sign in" }),
    ).toHaveAttribute("href", "/login");
    expectRenderFixture("loaded-form");
  });

  it("shows a field error for an invalid email format", async () => {
    const user = userEvent.setup();
    render(<ForgotPasswordPage />);

    await user.type(screen.getByLabelText("Email address"), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Send Reset Link" }));

    expect(
      await screen.findByText("Enter a valid email address"),
    ).toBeInTheDocument();
    expectRenderFixture("field-error-invalid-email");
  });

  it("shows the submitted state when the API call succeeds", async () => {
    server.use(
      http.post(`${API}/portal/auth/password/email`, () =>
        HttpResponse.json({ message: "Reset link sent." }),
      ),
    );

    const user = userEvent.setup();
    render(<ForgotPasswordPage />);

    await user.type(
      screen.getByLabelText("Email address"),
      "parent@sunbites.test",
    );
    await user.click(screen.getByRole("button", { name: "Send Reset Link" }));

    expect(
      await screen.findByText(
        "If that email is registered, you'll receive a link shortly.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Email address")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to sign in" }),
    ).toHaveAttribute("href", "/login");
    expectRenderFixture("submitted");
  });

  it("shows the identical submitted state when the API call fails (deliberately, so attackers can't enumerate registered emails)", async () => {
    server.use(
      http.post(`${API}/portal/auth/password/email`, () =>
        HttpResponse.json(
          {
            message: "We can't find a user with that email.",
          } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<ForgotPasswordPage />);

    await user.type(
      screen.getByLabelText("Email address"),
      "unregistered@sunbites.test",
    );
    await user.click(screen.getByRole("button", { name: "Send Reset Link" }));

    expect(
      await screen.findByText(
        "If that email is registered, you'll receive a link shortly.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Email address")).not.toBeInTheDocument();
  });

  it("shows the identical submitted state when the API returns 429 (rate limited)", async () => {
    server.use(
      http.post(`${API}/portal/auth/password/email`, () =>
        HttpResponse.json(
          { message: "Too Many Attempts." } satisfies ApiError,
          { status: 429 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<ForgotPasswordPage />);

    await user.type(
      screen.getByLabelText("Email address"),
      "parent@sunbites.test",
    );
    await user.click(screen.getByRole("button", { name: "Send Reset Link" }));

    expect(
      await screen.findByText(
        "If that email is registered, you'll receive a link shortly.",
      ),
    ).toBeInTheDocument();
  });

  it("disables the submit button and shows the pending label while the request is in flight", async () => {
    server.use(
      http.post(`${API}/portal/auth/password/email`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return HttpResponse.json({ message: "Reset link sent." });
      }),
    );

    const user = userEvent.setup();
    render(<ForgotPasswordPage />);

    await user.type(
      screen.getByLabelText("Email address"),
      "parent@sunbites.test",
    );
    await user.click(screen.getByRole("button", { name: "Send Reset Link" }));

    expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled();
    expectRenderFixture("disabled-pending");
  });
});
