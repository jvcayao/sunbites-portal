import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { render, screen, waitFor } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import ProfilePage from "./page";

import type { AuthParent } from "@/types/auth";

// ---------------------------------------------------------------------------
// sonner mock — isolates each mutation's success/error toast branches, same
// pattern as student-header.test.tsx.
// ---------------------------------------------------------------------------

jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

const mockToastError = jest.mocked(toast.error);
const mockToastSuccess = jest.mocked(toast.success);

// ---------------------------------------------------------------------------
// Auth store mock — mutable object so tests can assert `store.login` calls,
// same pattern as meal-plan/page.test.tsx.
// ---------------------------------------------------------------------------

const mockAuthState = {
  token: "test-token",
  parent: null as AuthParent | null,
  login: jest.fn(),
  logout: jest.fn(),
  updateParent: jest.fn(),
};

jest.mock("@/lib/store/auth", () => ({
  // ProfileInfoSection/ProfilePhotoSection call useAuthStore() with no
  // selector (they want the whole store), while other call sites pass a
  // selector — support both shapes.
  useAuthStore: Object.assign(
    (sel?: (s: typeof mockAuthState) => unknown) =>
      sel ? sel(mockAuthState) : mockAuthState,
    { getState: () => mockAuthState },
  ),
}));

// ---------------------------------------------------------------------------
// Fixtures / helpers
// ---------------------------------------------------------------------------

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

function makeProfile(overrides: Partial<AuthParent> = {}): AuthParent {
  return {
    id: 1,
    first_name: "Maria",
    last_name: "Santos",
    email: "parent@sunbites.test",
    phone: "09171234567",
    address: "123 Main St",
    profile_photo_url: null,
    has_subscription_student: false,
    ...overrides,
  };
}

function mockProfileGet(body: AuthParent | null, status = 200) {
  server.use(
    http.get(`${API}/portal/profile`, () =>
      HttpResponse.json(body, { status }),
    ),
  );
}

beforeEach(() => {
  mockToastError.mockClear();
  mockToastSuccess.mockClear();
  mockAuthState.login.mockClear();
  mockAuthState.parent = null;
  mockProfileGet(makeProfile());
});

// ---------------------------------------------------------------------------
// Page-level states
// ---------------------------------------------------------------------------

describe("ProfilePage — page-level states", () => {
  it("shows the skeleton while the profile is loading", () => {
    const { container } = render(<ProfilePage />);
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
      4,
    );
    expect(screen.queryByText("My Profile")).not.toBeInTheDocument();
    expectRenderFixture("loading-skeleton");
  });

  it("shows a failure message when the profile request errors", async () => {
    mockProfileGet(null, 500);
    render(<ProfilePage />);

    expect(await screen.findByText("My Profile")).toBeInTheDocument();
    expect(
      screen.getByText("Failed to load profile. Please refresh the page."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Personal Information")).not.toBeInTheDocument();
    expectRenderFixture("load-error");
  });

  it("shows the same failure message when the request succeeds but returns a falsy body", async () => {
    mockProfileGet(null, 200);
    render(<ProfilePage />);

    expect(
      await screen.findByText(
        "Failed to load profile. Please refresh the page.",
      ),
    ).toBeInTheDocument();
  });

  it("renders the heading, email subtitle and all 3 sections in Photo/Info/Password order once loaded", async () => {
    mockProfileGet(makeProfile({ email: "juan@sunbites.test" }));
    render(<ProfilePage />);

    expect(await screen.findByText("My Profile")).toBeInTheDocument();
    expect(screen.getByText("juan@sunbites.test")).toBeInTheDocument();

    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((h) => h.textContent);
    expect(headings).toEqual([
      "Profile Photo",
      "Personal Information",
      "Change Password",
    ]);
    expectRenderFixture("loaded");
  });
});

// ---------------------------------------------------------------------------
// ProfileInfoSection
// ---------------------------------------------------------------------------

describe("ProfileInfoSection", () => {
  it("prefills fields from the loaded profile, with '' for null phone/address", async () => {
    mockProfileGet(
      makeProfile({
        first_name: "Juan",
        last_name: "Dela Cruz",
        phone: null,
        address: null,
      }),
    );
    render(<ProfilePage />);

    expect(await screen.findByLabelText("First name")).toHaveValue("Juan");
    expect(screen.getByLabelText("Last name")).toHaveValue("Dela Cruz");
    expect(screen.getByLabelText("Phone number")).toHaveValue("");
    expect(screen.getByLabelText("Address")).toHaveValue("");
  });

  it("shows required errors for first/last name and does not call the API when both are cleared", async () => {
    let patchCalled = false;
    server.use(
      http.patch(`${API}/portal/profile`, () => {
        patchCalled = true;
        return HttpResponse.json(makeProfile());
      }),
    );
    const user = userEvent.setup();
    render(<ProfilePage />);
    await screen.findByLabelText("First name");

    await user.clear(screen.getByLabelText("First name"));
    await user.clear(screen.getByLabelText("Last name"));
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(
      await screen.findByText("First name is required"),
    ).toBeInTheDocument();
    expect(screen.getByText("Last name is required")).toBeInTheDocument();
    expect(patchCalled).toBe(false);
    expectRenderFixture("info-validation-errors");
  });

  it("submits the updated fields, calls store.login with the response, caches it, and shows a success toast", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    const updated = makeProfile({
      first_name: "Updated",
      phone: "09180000000",
    });
    server.use(
      http.patch(`${API}/portal/profile`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(updated);
      }),
    );
    const user = userEvent.setup();
    render(<ProfilePage />);
    await screen.findByLabelText("First name");

    await user.clear(screen.getByLabelText("First name"));
    await user.type(screen.getByLabelText("First name"), "Updated");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() =>
      expect(mockToastSuccess).toHaveBeenCalledWith("Profile updated."),
    );
    expect(captured.body).toEqual({
      first_name: "Updated",
      last_name: "Santos",
      phone: "09171234567",
      address: "123 Main St",
    });
    expect(mockAuthState.login).toHaveBeenCalledWith("test-token", updated);
    expectRenderFixture("info-update-success");
  });

  it("maps field errors from a 422 response without showing a toast", async () => {
    server.use(
      http.patch(`${API}/portal/profile`, () =>
        HttpResponse.json(
          { errors: { phone: ["The phone format is invalid."] } },
          { status: 422 },
        ),
      ),
    );
    const user = userEvent.setup();
    render(<ProfilePage />);
    await screen.findByLabelText("First name");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(
      await screen.findByText("The phone format is invalid."),
    ).toBeInTheDocument();
    expect(mockToastError).not.toHaveBeenCalled();
  });

  it("shows the API's message in a toast when the error has a message but no field errors", async () => {
    server.use(
      http.patch(`${API}/portal/profile`, () =>
        HttpResponse.json({ message: "Server busy." }, { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    render(<ProfilePage />);
    await screen.findByLabelText("First name");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith("Server busy."),
    );
  });

  it("falls back to a generic toast when the error has neither errors nor a message", async () => {
    server.use(
      http.patch(`${API}/portal/profile`, () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    render(<ProfilePage />);
    await screen.findByLabelText("First name");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith("Failed to update profile."),
    );
  });
});

// ---------------------------------------------------------------------------
// ChangePasswordSection
// ---------------------------------------------------------------------------

describe("ChangePasswordSection", () => {
  it("shows required/length errors for an empty submit", async () => {
    const user = userEvent.setup();
    render(<ProfilePage />);
    await screen.findByLabelText("Current password");

    await user.click(screen.getByRole("button", { name: "Change Password" }));

    expect(
      await screen.findByText("Current password is required"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("New password must be at least 8 characters"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Please confirm your password"),
    ).toBeInTheDocument();
    expectRenderFixture("password-validation-empty");
  });

  it("shows a mismatch error on the confirmation field when passwords differ", async () => {
    const user = userEvent.setup();
    render(<ProfilePage />);
    await screen.findByLabelText("Current password");

    await user.type(screen.getByLabelText("Current password"), "oldpass123");
    await user.type(screen.getByLabelText("New password"), "newpassword1");
    await user.type(
      screen.getByLabelText("Confirm new password"),
      "different1",
    );
    await user.click(screen.getByRole("button", { name: "Change Password" }));

    expect(
      await screen.findByText("Passwords do not match"),
    ).toBeInTheDocument();
  });

  it("submits the password change, clears the form and shows a success toast", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.post(
        `${API}/portal/profile/change-password`,
        async ({ request }) => {
          captured.body = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({ message: "Password changed." });
        },
      ),
    );
    const user = userEvent.setup();
    render(<ProfilePage />);
    await screen.findByLabelText("Current password");

    await user.type(screen.getByLabelText("Current password"), "oldpass123");
    await user.type(screen.getByLabelText("New password"), "newpassword1");
    await user.type(
      screen.getByLabelText("Confirm new password"),
      "newpassword1",
    );
    await user.click(screen.getByRole("button", { name: "Change Password" }));

    await waitFor(() =>
      expect(mockToastSuccess).toHaveBeenCalledWith(
        "Password changed successfully.",
      ),
    );
    expect(captured.body).toEqual({
      current_password: "oldpass123",
      password: "newpassword1",
      password_confirmation: "newpassword1",
    });
    expect(screen.getByLabelText("Current password")).toHaveValue("");
    expect(screen.getByLabelText("New password")).toHaveValue("");
    expect(screen.getByLabelText("Confirm new password")).toHaveValue("");
    expectRenderFixture("password-change-success");
  });

  it("maps field errors from a 422 response without showing a toast", async () => {
    server.use(
      http.post(`${API}/portal/profile/change-password`, () =>
        HttpResponse.json(
          {
            errors: {
              current_password: ["The current password is incorrect."],
            },
          },
          { status: 422 },
        ),
      ),
    );
    const user = userEvent.setup();
    render(<ProfilePage />);
    await screen.findByLabelText("Current password");

    await user.type(screen.getByLabelText("Current password"), "wrongpass");
    await user.type(screen.getByLabelText("New password"), "newpassword1");
    await user.type(
      screen.getByLabelText("Confirm new password"),
      "newpassword1",
    );
    await user.click(screen.getByRole("button", { name: "Change Password" }));

    expect(
      await screen.findByText("The current password is incorrect."),
    ).toBeInTheDocument();
    expect(mockToastError).not.toHaveBeenCalled();
  });

  it("falls back to a generic toast when the error has neither errors nor a message", async () => {
    server.use(
      http.post(`${API}/portal/profile/change-password`, () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    render(<ProfilePage />);
    await screen.findByLabelText("Current password");

    await user.type(screen.getByLabelText("Current password"), "oldpass123");
    await user.type(screen.getByLabelText("New password"), "newpassword1");
    await user.type(
      screen.getByLabelText("Confirm new password"),
      "newpassword1",
    );
    await user.click(screen.getByRole("button", { name: "Change Password" }));

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith("Failed to change password."),
    );
  });
});

// ---------------------------------------------------------------------------
// ProfilePhotoSection
// ---------------------------------------------------------------------------

describe("ProfilePhotoSection", () => {
  function makeFile(name: string, type = "image/png") {
    return new File(["x"], name, { type });
  }

  it("shows initials and the Max 2 MB copy when there is no photo yet", async () => {
    mockProfileGet(
      makeProfile({
        first_name: "Juan",
        last_name: "Cruz",
        profile_photo_url: null,
      }),
    );
    render(<ProfilePage />);

    expect(await screen.findByText("JC")).toBeInTheDocument();
    expect(
      screen.getByText("JPG, PNG, or WebP. Max 2 MB."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expectRenderFixture("photo-no-photo");
  });

  it("renders the photo via next/image when profile_photo_url is set", async () => {
    mockProfileGet(
      makeProfile({
        first_name: "Juan",
        last_name: "Cruz",
        profile_photo_url: "https://sunbites.test/photos/1.jpg",
      }),
    );
    render(<ProfilePage />);

    const img = await screen.findByRole("img", { name: "Juan Cruz" });
    expect(img).toBeInTheDocument();
    expect(screen.queryByText("JC")).not.toBeInTheDocument();
  });

  it("uploads the selected file, updates the store/cache, and shows a success toast (no client-side size check)", async () => {
    const captured: { hasPhoto: boolean } = { hasPhoto: false };
    server.use(
      http.post(`${API}/portal/profile/photo`, async ({ request }) => {
        const form = await request.formData();
        captured.hasPhoto = form.get("photo") !== null;
        return HttpResponse.json({
          profile_photo_url: "https://sunbites.test/photos/new.jpg",
        });
      }),
    );
    render(<ProfilePage />);
    const input = (await screen.findByLabelText(
      "Upload profile photo",
    )) as HTMLInputElement;

    const file = makeFile("avatar.png");
    await waitFor(() => {
      Object.defineProperty(input, "files", { value: [file] });
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });

    await waitFor(() =>
      expect(mockToastSuccess).toHaveBeenCalledWith("Photo updated."),
    );
    expect(captured.hasPhoto).toBe(true);
    expect(mockAuthState.login).toHaveBeenCalledWith(
      "test-token",
      expect.objectContaining({
        profile_photo_url: "https://sunbites.test/photos/new.jpg",
      }),
    );
    // The new photo_url is written back into the ["profile"] cache, so the
    // page re-renders with the uploaded image in place of the initials.
    expect(
      await screen.findByRole("img", { name: "Maria Santos" }),
    ).toBeInTheDocument();
    expectRenderFixture("photo-upload-success");
  });

  it("shows an error toast and keeps the initials when the upload fails", async () => {
    server.use(
      http.post(`${API}/portal/profile/photo`, () =>
        HttpResponse.json({ message: "Upload rejected." }, { status: 422 }),
      ),
    );
    render(<ProfilePage />);
    const input = (await screen.findByLabelText(
      "Upload profile photo",
    )) as HTMLInputElement;

    const file = makeFile("avatar.png");
    await waitFor(() => {
      Object.defineProperty(input, "files", { value: [file] });
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith("Upload rejected."),
    );
    expect(mockAuthState.login).not.toHaveBeenCalled();
  });

  it("does nothing when the file input changes with no file selected", async () => {
    render(<ProfilePage />);
    const input = (await screen.findByLabelText(
      "Upload profile photo",
    )) as HTMLInputElement;

    Object.defineProperty(input, "files", { value: [] });
    input.dispatchEvent(new Event("change", { bubbles: true }));

    expect(mockToastSuccess).not.toHaveBeenCalled();
    expect(mockToastError).not.toHaveBeenCalled();
  });

  it("shows the Uploading… label and overlay, and disables the change button, while the request is in flight", async () => {
    server.use(
      http.post(`${API}/portal/profile/photo`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return HttpResponse.json({
          profile_photo_url: "https://sunbites.test/photos/new.jpg",
        });
      }),
    );
    render(<ProfilePage />);
    const input = (await screen.findByLabelText(
      "Upload profile photo",
    )) as HTMLInputElement;

    const file = makeFile("avatar.png");
    await waitFor(() => {
      Object.defineProperty(input, "files", { value: [file] });
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(
      await screen.findByRole("button", { name: "Uploading…" }),
    ).toBeDisabled();
    expect(
      screen.getByText("Uploading…", { selector: "span" }),
    ).toBeInTheDocument();
    expectRenderFixture("photo-upload-pending");
  });
});
