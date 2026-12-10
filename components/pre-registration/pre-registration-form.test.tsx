import { renderToStaticMarkup } from "react-dom/server";

import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { render, screen, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import { expectRenderFixture } from "@/__tests__/render-fixture";
import { DO_NOT_FAKE } from "@/__tests__/clock";

import { PreRegistrationForm } from "./pre-registration-form";

import type { ApiError } from "@/types/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

let mockExecuteRecaptcha: jest.Mock | undefined = jest
  .fn()
  .mockResolvedValue("recaptcha-token-abc");

jest.mock("react-google-recaptcha-v3", () => ({
  useGoogleReCaptcha: () => ({ executeRecaptcha: mockExecuteRecaptcha }),
}));

const BRANCHES = [
  { id: 1, name: "Main Branch" },
  { id: 2, name: "Annex Branch" },
];

function mockBranches(data: typeof BRANCHES = BRANCHES) {
  server.use(
    http.get(`${API}/public/branches`, () => HttpResponse.json({ data })),
  );
}

function mockBranchesFailure() {
  server.use(http.get(`${API}/public/branches`, () => HttpResponse.error()));
}

function mockSubmitSuccess() {
  const captured: { body: Record<string, unknown> | null } = { body: null };
  server.use(
    http.post(`${API}/public/pre-registrations`, async ({ request }) => {
      captured.body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ message: "Pre-registration received." });
    }),
  );
  return captured;
}

function mockSubmitFailure(body: ApiError, status = 422) {
  server.use(
    http.post(`${API}/public/pre-registrations`, () =>
      HttpResponse.json(body, { status }),
    ),
  );
}

async function selectBranch(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Main Branch" }));
}

async function fillRequiredStudentFields(
  user: ReturnType<typeof userEvent.setup>,
) {
  await user.type(screen.getByLabelText("First Name*"), "Juan");
  await user.type(screen.getByLabelText("Last Name*"), "dela Cruz");
  await user.selectOptions(screen.getByLabelText("Grade Level*"), "Grade 3");
  await user.type(screen.getByLabelText("Birthday*"), "2015-01-01");
}

async function fillFirstContact(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Full Name*"), "Maria Santos");
  await user.selectOptions(screen.getByLabelText("Relationship*"), "Mother");
  await user.type(screen.getByLabelText("Phone*"), "09171234567");
  await user.type(screen.getByLabelText("Address*"), "123 Main St");
}

async function fillMinimumValidForm(user: ReturnType<typeof userEvent.setup>) {
  await selectBranch(user);
  await fillRequiredStudentFields(user);
  await fillFirstContact(user);
  await user.type(
    screen.getByLabelText(/Parent\/Guardian Signature/),
    "Maria Santos",
  );
  await user.click(screen.getByRole("checkbox"));
}

beforeEach(() => {
  mockExecuteRecaptcha = jest.fn().mockResolvedValue("recaptcha-token-abc");
  mockBranches();
});

describe("PreRegistrationForm — branches fetch", () => {
  it("shows 4 skeleton placeholders while branches are loading", async () => {
    const { container } = render(<PreRegistrationForm />);

    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
      4,
    );
    expect(
      screen.queryByRole("button", { name: "Main Branch" }),
    ).not.toBeInTheDocument();
    expectRenderFixture("branches-loading");

    // Drain the in-flight branches() promise before the test ends, so its state
    // update doesn't land after unmount (outside act()).
    await screen.findByRole("button", { name: "Main Branch" });
  });

  it("shows a button per branch once loaded", async () => {
    render(<PreRegistrationForm />);

    expect(
      await screen.findByRole("button", { name: "Main Branch" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Annex Branch" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/failed/i)).not.toBeInTheDocument();
    expectRenderFixture("branches-loaded");
  });

  it("highlights the selected branch", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationForm />);

    const mainButton = await screen.findByRole("button", {
      name: "Main Branch",
    });
    await user.click(mainButton);

    expect(mainButton.className).toContain("border-primary");
    expect(
      screen.getByRole("button", { name: "Annex Branch" }).className,
    ).not.toContain("border-primary");
    expectRenderFixture("branch-selected");
  });

  it("renders zero branch options and shows no error text when the branches request fails", async () => {
    mockBranchesFailure();
    const { container } = render(<PreRegistrationForm />);

    // Wait for the loading skeletons to clear (branchesLoading becomes false in .finally()).
    await waitFor(() =>
      expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
        0,
      ),
    );
    expect(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: /Branch$/ })).toHaveLength(
      0,
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText(/failed/i)).not.toBeInTheDocument();
    expectRenderFixture("branches-fetch-failed");
  });
});

describe("PreRegistrationForm — enrollment type toggle", () => {
  it("defaults to Non-Subscription with the subscription period section hidden", async () => {
    render(<PreRegistrationForm />);
    await screen.findByRole("button", { name: "Main Branch" });

    expect(
      screen.getByRole("button", { name: /Non-Subscription/ }).className,
    ).toContain("border-primary");
    expect(screen.queryByText("Subscription Period")).not.toBeInTheDocument();
    expectRenderFixture("enrollment-type-non-subscription");
  });

  it("shows the 4 subscription date pickers when Subscription is selected, and hides them again when switched back", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationForm />);
    await screen.findByRole("button", { name: "Main Branch" });

    await user.click(screen.getByRole("button", { name: /^Subscription / }));

    expect(screen.getByText("Subscription Period")).toBeInTheDocument();
    expect(screen.getByLabelText("Start Month*")).toBeInTheDocument();
    expect(screen.getByLabelText("Start Year*")).toBeInTheDocument();
    expect(screen.getByLabelText("End Month*")).toBeInTheDocument();
    expect(screen.getByLabelText("End Year*")).toBeInTheDocument();
    expectRenderFixture("enrollment-type-subscription");

    await user.click(screen.getByRole("button", { name: /Non-Subscription/ }));
    expect(screen.queryByText("Subscription Period")).not.toBeInTheDocument();
  });
});

describe("PreRegistrationForm — contacts", () => {
  it("starts with exactly 1 contact marked Primary, with no Remove button", async () => {
    render(<PreRegistrationForm />);
    await screen.findByRole("button", { name: "Main Branch" });

    expect(screen.getByText("Contact 1 — Primary")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remove" }),
    ).not.toBeInTheDocument();
    expectRenderFixture("contacts-initial");
  });

  it("adds contacts up to 3 and hides the Add Contact button at the limit", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationForm />);
    await screen.findByRole("button", { name: "Main Branch" });

    await user.click(screen.getByRole("button", { name: "+ Add Contact" }));
    expect(screen.getByText("Contact 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "+ Add Contact" }));
    expect(screen.getByText("Contact 3")).toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: "+ Add Contact" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Remove" })).toHaveLength(2);
    expectRenderFixture("contacts-at-max");
  });

  it("removes a non-primary contact and the Add Contact button returns", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationForm />);
    await screen.findByRole("button", { name: "Main Branch" });

    await user.click(screen.getByRole("button", { name: "+ Add Contact" }));
    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(screen.queryByText("Contact 2")).not.toBeInTheDocument();
    expect(screen.getByText("Contact 1 — Primary")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "+ Add Contact" }),
    ).toBeInTheDocument();
  });

  it("does not block removing all the way to 0 contacts in the UI — only Contact 1 (index 0) lacks a Remove button", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationForm />);
    await screen.findByRole("button", { name: "Main Branch" });

    // Index 0 never gets a Remove button, regardless of how many contacts exist.
    expect(
      screen.queryByRole("button", { name: "Remove" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "+ Add Contact" }));
    expect(screen.getAllByRole("button", { name: "Remove" })).toHaveLength(1);
  });

  it("does not move a removed contact's error onto the contact that slides into its slot (F-48)", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationForm />);
    await selectBranch(user);
    await fillRequiredStudentFields(user);

    // Contact 1 (idx 0) — valid.
    await fillFirstContact(user);

    // Contact 2 (idx 1) — left blank/invalid.
    await user.click(screen.getByRole("button", { name: "+ Add Contact" }));

    // Contact 3 (idx 2) — valid.
    await user.click(screen.getByRole("button", { name: "+ Add Contact" }));
    await user.type(screen.getAllByLabelText("Full Name*")[2], "Pedro Reyes");
    await user.selectOptions(
      screen.getAllByLabelText("Relationship*")[2],
      "Father",
    );
    await user.type(screen.getAllByLabelText("Phone*")[2], "09181234567");
    await user.type(screen.getAllByLabelText("Address*")[2], "456 Side St");

    await user.type(
      screen.getByLabelText(/Parent\/Guardian Signature/),
      "Maria Santos",
    );
    await user.click(screen.getByRole("checkbox"));
    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    expect(await screen.findAllByText("Full name is required")).toHaveLength(1);

    // Remove Contact 2 (the invalid one) — Contact 3 slides into its slot.
    await user.click(screen.getAllByRole("button", { name: "Remove" })[0]);

    expect(screen.queryByText("Contact 3")).not.toBeInTheDocument();
    expect(screen.getByText("Contact 2")).toBeInTheDocument();
    // Contact 3 (now shown as Contact 2) was valid; it must not inherit the
    // stale error that belonged to the contact removed from its slot.
    expect(screen.queryByText("Full name is required")).not.toBeInTheDocument();
  });
});

describe("PreRegistrationForm — the honeypot field", () => {
  it("renders a real, focusable text input named 'website', visually hidden off-screen rather than type=hidden", async () => {
    render(<PreRegistrationForm />);
    await screen.findByRole("button", { name: "Main Branch" });

    const honeypot = screen.getByLabelText("Website");
    expect(honeypot).toHaveAttribute("type", "text");
    expect(honeypot).toHaveAttribute("name", "website");
    expect(honeypot).toHaveAttribute("tabindex", "-1");
    expect(honeypot.parentElement).toHaveAttribute("aria-hidden", "true");
    expect(honeypot.parentElement).toHaveStyle({ position: "absolute" });
  });

  it("sends whatever was typed into the honeypot as payload.website, never under a key named 'honeypot'", async () => {
    const captured = mockSubmitSuccess();
    const user = userEvent.setup();
    render(<PreRegistrationForm />);
    await screen.findByRole("button", { name: "Main Branch" });

    await user.type(screen.getByLabelText("Website"), "http://bot.example");
    await fillRequiredStudentFields(user);
    await fillFirstContact(user);
    await user.type(
      screen.getByLabelText(/Parent\/Guardian Signature/),
      "Maria Santos",
    );
    await user.click(screen.getByRole("checkbox"));
    await selectBranch(user);
    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    await screen.findByText("Pre-Registration Received!");
    expect(captured.body).not.toHaveProperty("honeypot");
    expect(captured.body?.website).toBe("http://bot.example");
  });
});

describe("PreRegistrationForm — submit gate ordering", () => {
  it("when executeRecaptcha is not ready, blocks immediately with its own message and shows no field errors even though the form is otherwise empty", async () => {
    mockExecuteRecaptcha = undefined;
    const user = userEvent.setup();
    render(<PreRegistrationForm />);
    await screen.findByRole("button", { name: "Main Branch" });

    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    expect(
      await screen.findByText(
        "reCAPTCHA not ready. Please wait and try again.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("First name is required"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("Please select a branch"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("You must accept the terms before submitting."),
    ).not.toBeInTheDocument();
    expectRenderFixture("gate-recaptcha-not-ready");
  });

  it("when executeRecaptcha is ready but the form is invalid, shows Zod field errors and never the recaptcha-not-ready or permissions message", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationForm />);
    await screen.findByRole("button", { name: "Main Branch" });

    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    expect(
      await screen.findByText("Please select a branch"),
    ).toBeInTheDocument();
    expect(screen.getByText("First name is required")).toBeInTheDocument();
    expect(screen.getByText("Last name is required")).toBeInTheDocument();
    expect(screen.getByText("Grade level is required")).toBeInTheDocument();
    expect(screen.getByText("Birthday is required")).toBeInTheDocument();
    expect(screen.getByText("Signatory name is required")).toBeInTheDocument();
    // The lone default contact's empty required fields fail contactSchema, not the
    // top-level contacts array bound (length 1 is within min(1)/max(3)), so "Full
    // name is required" shows once, under the Full Name field only (F-35).
    expect(screen.getAllByText("Full name is required")).toHaveLength(1);
    expect(screen.getByText("Relationship is required")).toBeInTheDocument();
    expect(screen.getByText("Phone number is required")).toBeInTheDocument();
    expect(screen.getByText("Address is required")).toBeInTheDocument();
    expect(
      screen.queryByText("reCAPTCHA not ready. Please wait and try again."),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("You must accept the terms before submitting."),
    ).not.toBeInTheDocument();
    expect(mockExecuteRecaptcha).not.toHaveBeenCalled();
    expectRenderFixture("gate-zod-field-errors");
  });

  it("links each invalid field's input to its error text via aria-describedby, matching login/profile/feedback's forms (F-49)", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationForm />);
    await screen.findByRole("button", { name: "Main Branch" });

    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );
    await screen.findByText("First name is required");

    const firstNameInput = screen.getByLabelText("First Name*");
    const describedBy = firstNameInput.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy!)).toHaveTextContent(
      "First name is required",
    );
  });

  it("shows each contact field's own message exactly once, with no stray contacts-section summary, when the array has 1-3 items but a contact's own fields are invalid (F-35)", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationForm />);
    await screen.findByRole("button", { name: "Main Branch" });

    await selectBranch(user);
    await fillRequiredStudentFields(user);
    // Leave the 1 contact's fields empty.
    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    expect(await screen.findAllByText("Full name is required")).toHaveLength(1);
    expect(screen.getByText("Relationship is required")).toBeInTheDocument();
    expect(screen.getByText("Phone number is required")).toBeInTheDocument();
    expect(screen.getByText("Address is required")).toBeInTheDocument();
    expect(
      screen.queryByText("At least one contact is required"),
    ).not.toBeInTheDocument();
  });

  it("when Zod passes but the permissions checkbox is unchecked, shows only the permissions message, not Zod errors", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationForm />);

    await selectBranch(user);
    await fillRequiredStudentFields(user);
    await fillFirstContact(user);
    await user.type(
      screen.getByLabelText(/Parent\/Guardian Signature/),
      "Maria Santos",
    );
    // Do NOT check the permissions checkbox.
    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    expect(
      await screen.findByText("You must accept the terms before submitting."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("First name is required"),
    ).not.toBeInTheDocument();
    expect(mockExecuteRecaptcha).not.toHaveBeenCalled();
    expectRenderFixture("gate-permissions-unchecked");
  });

  it("subscription enrollment with the date pickers left at their default empty option shows the friendly 'required' messages for all 4 fields, never Zod's raw enum message (F-36)", async () => {
    // The month <select>s default to value="". handleSubmit now normalizes that empty
    // string to undefined (matching the year fields' `?? undefined`), so
    // z.enum(SCHOOL_MONTHS).optional() accepts it and the object's .superRefine runs,
    // adding all 4 friendly "is required for subscription" messages.
    const user = userEvent.setup();
    render(<PreRegistrationForm />);

    await selectBranch(user);
    await user.click(screen.getByRole("button", { name: /^Subscription / }));
    await fillRequiredStudentFields(user);
    await fillFirstContact(user);
    await user.type(
      screen.getByLabelText(/Parent\/Guardian Signature/),
      "Maria Santos",
    );
    await user.click(screen.getByRole("checkbox"));
    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    expect(
      await screen.findByText("Start month is required for subscription"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Start year is required for subscription"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("End month is required for subscription"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("End year is required for subscription"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Invalid option: expected one of/),
    ).not.toBeInTheDocument();
    expectRenderFixture("gate-subscription-empty-dates");
  });

  it("raises the friendly 'year is required' messages once a month is actually picked (any non-empty value), leaving the untouched year fields with no message at all because superRefine's issue for an unset value only renders under its own select, and this form has no FieldError wired to show it there either", async () => {
    // With a month selected, subscription_start_month/_end_month parse successfully,
    // so the base shape no longer fails and .superRefine does run. The 2 years are
    // still null -> undefined in schemaData, so superRefine adds its 2 custom issues.
    const user = userEvent.setup();
    render(<PreRegistrationForm />);

    await selectBranch(user);
    await user.click(screen.getByRole("button", { name: /^Subscription / }));
    await user.selectOptions(screen.getByLabelText("Start Month*"), "june");
    await user.selectOptions(screen.getByLabelText("End Month*"), "march");
    await fillRequiredStudentFields(user);
    await fillFirstContact(user);
    await user.type(
      screen.getByLabelText(/Parent\/Guardian Signature/),
      "Maria Santos",
    );
    await user.click(screen.getByRole("checkbox"));
    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    expect(
      await screen.findByText("Start year is required for subscription"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("End year is required for subscription"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Invalid option: expected one of/),
    ).not.toBeInTheDocument();
  });

  it("clears a previous field error once the field is corrected and resubmitted successfully", async () => {
    mockSubmitSuccess();
    const user = userEvent.setup();
    render(<PreRegistrationForm />);

    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );
    expect(
      await screen.findByText("Please select a branch"),
    ).toBeInTheDocument();

    await fillMinimumValidForm(user);
    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    await screen.findByText("Pre-Registration Received!");
    expect(
      screen.queryByText("Please select a branch"),
    ).not.toBeInTheDocument();
  });
});

describe("PreRegistrationForm — successful submit", () => {
  it("calls executeRecaptcha('pre_registration'), submits the mapped payload, and shows the success view", async () => {
    const captured = mockSubmitSuccess();
    const user = userEvent.setup();
    render(<PreRegistrationForm />);

    await fillMinimumValidForm(user);
    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    expect(
      await screen.findByText("Pre-Registration Received!"),
    ).toBeInTheDocument();
    expect(mockExecuteRecaptcha).toHaveBeenCalledWith("pre_registration");
    expect(captured.body).toMatchObject({
      branch_id: 1,
      first_name: "Juan",
      last_name: "dela Cruz",
      grade_level: "Grade 3",
      birthday: "2015-01-01",
      enrollment_type: "non_subscription",
      signatory_name: "Maria Santos",
      recaptcha_token: "recaptcha-token-abc",
      website: "",
      contacts: [
        {
          full_name: "Maria Santos",
          relationship: "Mother",
          phone: "09171234567",
          address: "123 Main St",
          is_primary: true,
        },
      ],
    });
    expect(captured.body?.student_number).toBeUndefined();
    expect(captured.body?.section).toBeUndefined();
    expect(captured.body?.allergies).toBeUndefined();
    expect(captured.body?.notes).toBeUndefined();
    expectRenderFixture("success");
  });

  it("shows the success heading, body copy and a working reset button that returns to a blank form", async () => {
    mockSubmitSuccess();
    const user = userEvent.setup();
    render(<PreRegistrationForm />);

    await fillMinimumValidForm(user);
    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    await screen.findByText("Pre-Registration Received!");
    expect(
      screen.getByText(
        "We've received your pre-registration. Our canteen staff will review it and reach out to you soon. Check your email for a confirmation message.",
      ),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Submit another pre-registration" }),
    );

    expect(
      screen.queryByText("Pre-Registration Received!"),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "Main Branch" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("First Name*")).toHaveValue("");
  });

  it("disables the submit button and shows the pending label while the request is in flight", async () => {
    server.use(
      http.post(`${API}/public/pre-registrations`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return HttpResponse.json({ message: "ok" });
      }),
    );
    const user = userEvent.setup();
    render(<PreRegistrationForm />);

    await fillMinimumValidForm(user);
    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    expect(screen.getByRole("button", { name: "Submitting…" })).toBeDisabled();
    await screen.findByText("Pre-Registration Received!");
  });
});

describe("PreRegistrationForm — submit failure", () => {
  it("shows the API's error message when the submit request fails", async () => {
    mockSubmitFailure(
      { message: "You have reached the submission limit." },
      429,
    );
    const user = userEvent.setup();
    render(<PreRegistrationForm />);

    await fillMinimumValidForm(user);
    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(
      "You have reached the submission limit.",
    );
    expect(
      screen.queryByText("Pre-Registration Received!"),
    ).not.toBeInTheDocument();
    expectRenderFixture("submit-failed-with-message");
  });

  it("falls back to the generic message when the error body has no message (a 422 with only `errors`)", async () => {
    mockSubmitFailure({
      errors: { branch_id: ["The branch id field is invalid."] },
    });
    const user = userEvent.setup();
    render(<PreRegistrationForm />);

    await fillMinimumValidForm(user);
    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(
      "Something went wrong. Please try again.",
    );
    expectRenderFixture("submit-failed-generic");
  });

  it("re-enables the submit button after a failure, so the user can retry", async () => {
    mockSubmitFailure({ message: "Server error." }, 500);
    const user = userEvent.setup();
    render(<PreRegistrationForm />);

    await fillMinimumValidForm(user);
    await user.click(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    );

    await screen.findByRole("alert");
    expect(
      screen.getByRole("button", { name: "Submit Pre-Registration" }),
    ).toBeEnabled();
  });
});

describe("PreRegistrationForm — hydration safety (F-57)", () => {
  it("renders the same initial markup regardless of the current date, so hydration never mismatches", () => {
    // `/pre-register` is prerendered: the server renders this once at build time,
    // then the client re-renders it at some later, different time. Any value that
    // depends on `new Date()` during render (rather than after mount) would disagree
    // between those two renders and throw React's hydration-mismatch error (#418).
    jest.useFakeTimers({ now: new Date("2026-01-01"), doNotFake: DO_NOT_FAKE });
    const builtAt = renderToStaticMarkup(<PreRegistrationForm />);

    jest.setSystemTime(new Date("2026-06-15"));
    const hydratedAt = renderToStaticMarkup(<PreRegistrationForm />);

    jest.useRealTimers();

    expect(builtAt).toBe(hydratedAt);
  });
});
