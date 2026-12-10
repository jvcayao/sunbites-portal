import { render, screen, cleanup } from "@testing-library/react";

import PreRegisterLayout from "./layout";

// Uses the REAL GoogleReCaptchaProvider, not a mock. Verified empirically: with no
// network access and no sitekey (the case below, matching this Jest environment),
// its effect skips script injection entirely and renders children unchanged, with
// no thrown error. react-google-recaptcha-v3 does carry a "recaptcha key not
// provided" console.warn for this case, but it is gated behind
// `process.env.NODE_ENV !== "production"` with inverted logic (warns only in
// production), so no warning fires here either (NODE_ENV is "test"). Mocking the
// provider would hide this real, currently-silent degradation path.
afterEach(cleanup);

describe("PreRegisterLayout", () => {
  it("renders children through the real GoogleReCaptchaProvider when NEXT_PUBLIC_RECAPTCHA_SITE_KEY is unset", () => {
    expect(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY).toBeUndefined();
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

    render(
      <PreRegisterLayout>
        <div data-testid="child">pre-register content</div>
      </PreRegisterLayout>,
    );

    expect(screen.getByTestId("child")).toHaveTextContent(
      "pre-register content",
    );
    // The library's own console.warn for a missing key never fires in this
    // environment (see comment above) — characterized, not asserted as "correct".
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("renders children through the real GoogleReCaptchaProvider when the site key is set", () => {
    const original = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
    process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY = "test-site-key";

    render(
      <PreRegisterLayout>
        <div data-testid="child">pre-register content</div>
      </PreRegisterLayout>,
    );

    expect(screen.getByTestId("child")).toHaveTextContent(
      "pre-register content",
    );

    process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY = original;
  });
});
