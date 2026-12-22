import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { render, screen } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import ActivatePage from "./page";

import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { ApiError } from "@/types/auth";

let mockSearchParams = new URLSearchParams();
const mockRouterReplace = jest.fn();

jest.mock("next/navigation", () => ({
  useSearchParams: () => mockSearchParams,
  usePathname: () => "/activate",
  useRouter: () => ({ replace: mockRouterReplace }),
}));

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

beforeEach(() => {
  mockSearchParams = new URLSearchParams(
    "token=activate-token-123&email=parent@sunbites.test",
  );
});

describe("ActivatePage", () => {
  it("shows the invalid-link message when both token and email are missing", () => {
    mockSearchParams = new URLSearchParams();

    render(<ActivatePage />);

    expect(screen.getByText("Invalid activation link.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to sign in" }),
    ).toHaveAttribute("href", "/login");
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
    expectRenderFixture("invalid-link");
  });

  it("shows the invalid-link message when the token is present but the email is missing", () => {
    mockSearchParams = new URLSearchParams("token=activate-token-123");

    render(<ActivatePage />);

    expect(screen.getByText("Invalid activation link.")).toBeInTheDocument();
  });

  it("shows the invalid-link message when the email is present but the token is missing", () => {
    mockSearchParams = new URLSearchParams("email=parent@sunbites.test");

    render(<ActivatePage />);

    expect(screen.getByText("Invalid activation link.")).toBeInTheDocument();
  });

  it("renders the set-your-password form", () => {
    render(<ActivatePage />);

    expect(screen.getByText("Set your password")).toBeInTheDocument();
    expect(
      screen.getByText("Choose a password to activate your account."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("New password")).toBeInTheDocument();
    expect(screen.getByLabelText("Confirm password")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Set Password" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to sign in" }),
    ).toHaveAttribute("href", "/login");
    expectRenderFixture("loaded-form");
  });

  it("shows a field error when the new password is shorter than 8 characters", async () => {
    const user = userEvent.setup();
    render(<ActivatePage />);

    await user.type(screen.getByLabelText("New password"), "short1");
    await user.type(screen.getByLabelText("Confirm password"), "short1");
    await user.click(screen.getByRole("button", { name: "Set Password" }));

    expect(
      await screen.findByText("Password must be at least 8 characters"),
    ).toBeInTheDocument();
    expectRenderFixture("field-error-short-password");
  });

  it("shows a mismatch error when the confirmation does not match the password", async () => {
    const user = userEvent.setup();
    render(<ActivatePage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(screen.getByLabelText("Confirm password"), "differentpass");
    await user.click(screen.getByRole("button", { name: "Set Password" }));

    expect(
      await screen.findByText("Passwords do not match"),
    ).toBeInTheDocument();
  });

  it("shows a required error when the confirmation is left empty", async () => {
    const user = userEvent.setup();
    render(<ActivatePage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.click(screen.getByRole("button", { name: "Set Password" }));

    expect(
      await screen.findByText("Please confirm your password"),
    ).toBeInTheDocument();
  });

  it("submits token, email and the new password, then shows the activated success state", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.post(`${API}/portal/auth/password/reset`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ message: "Password set." });
      }),
    );

    const user = userEvent.setup();
    render(<ActivatePage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Set Password" }));

    expect(await screen.findByText("All set!")).toBeInTheDocument();
    expect(
      screen.getByText("Your password has been set. You can now sign in."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Your account is now activated. Welcome to Sunbites!"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Sign in to your account" }),
    ).toHaveAttribute("href", "/login");
    expect(captured.body).toEqual({
      token: "activate-token-123",
      email: "parent@sunbites.test",
      password: "Longenoughpass1!",
      password_confirmation: "Longenoughpass1!",
    });
    expectRenderFixture("success");
  });

  it("shows an invalid-or-expired message when the API rejects the token", async () => {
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
    render(<ActivatePage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Set Password" }));

    expect(
      await screen.findByText(
        "This activation link is invalid or has expired.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("token-error");
  });

  it("falls back to the API message when the error has no token field", async () => {
    server.use(
      http.post(`${API}/portal/auth/password/reset`, () =>
        HttpResponse.json(
          { message: "This activation token is invalid." } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<ActivatePage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Set Password" }));

    expect(
      await screen.findByText("This activation token is invalid."),
    ).toBeInTheDocument();
  });

  it("falls back to a generic message when the error has neither a token field nor a message", async () => {
    server.use(
      http.post(`${API}/portal/auth/password/reset`, () =>
        HttpResponse.json({} satisfies ApiError, { status: 422 }),
      ),
    );

    const user = userEvent.setup();
    render(<ActivatePage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Set Password" }));

    expect(
      await screen.findByText("Something went wrong. Please try again."),
    ).toBeInTheDocument();
  });

  it("disables the submit button and shows the pending label while the request is in flight", async () => {
    server.use(
      http.post(`${API}/portal/auth/password/reset`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return HttpResponse.json({ message: "Password set." });
      }),
    );

    const user = userEvent.setup();
    render(<ActivatePage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Set Password" }));

    expect(
      screen.getByRole("button", { name: "Setting password…" }),
    ).toBeDisabled();
    expectRenderFixture("disabled-pending");
  });
});
