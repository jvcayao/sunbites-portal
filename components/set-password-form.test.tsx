import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { render, screen } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import { SetPasswordForm, type SetPasswordFormCopy } from "./set-password-form";

let mockSearchParams = new URLSearchParams(
  "token=secret-token-123&email=parent@sunbites.test",
);
const mockRouterReplace = jest.fn();

jest.mock("next/navigation", () => ({
  useSearchParams: () => mockSearchParams,
  usePathname: () => "/reset-password",
  useRouter: () => ({ replace: mockRouterReplace }),
}));

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const copy: SetPasswordFormCopy = {
  invalidLink: {
    message: "Invalid link.",
    href: "/forgot-password",
    label: "Request a new link",
  },
  success: {
    heading: "Done!",
    subtext: "Your password was set.",
    body: "You can now sign in.",
  },
  tokenErrorMessage: "This link is invalid or has expired.",
  heading: "Set your password",
  subtext: (email) => `Enter a new password for ${email}.`,
  submitLabel: "Save",
  submitPendingLabel: "Saving…",
};

beforeEach(() => {
  mockSearchParams = new URLSearchParams(
    "token=secret-token-123&email=parent@sunbites.test",
  );
  mockRouterReplace.mockClear();
});

describe("SetPasswordForm", () => {
  it("replaces the URL with the bare pathname once the token and email are captured", () => {
    render(<SetPasswordForm copy={copy} />);

    expect(mockRouterReplace).toHaveBeenCalledWith("/reset-password");
  });

  it("does not strip the URL when neither token nor email is present", () => {
    mockSearchParams = new URLSearchParams();

    render(<SetPasswordForm copy={copy} />);

    expect(mockRouterReplace).not.toHaveBeenCalled();
  });

  it("still submits the token and email captured before the URL was stripped", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.post(`${API}/portal/auth/password/reset`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ message: "Password reset." });
      }),
    );

    const user = userEvent.setup();
    render(<SetPasswordForm copy={copy} />);

    expect(mockRouterReplace).toHaveBeenCalledWith("/reset-password");

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Done!")).toBeInTheDocument();
    expect(captured.body).toEqual({
      token: "secret-token-123",
      email: "parent@sunbites.test",
      password: "Longenoughpass1!",
      password_confirmation: "Longenoughpass1!",
    });
  });
});
