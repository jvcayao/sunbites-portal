import { render, screen } from "@/__tests__/test-utils";

jest.mock("@/components/pre-registration/pre-registration-form", () => ({
  PreRegistrationForm: () => <div data-testid="pre-registration-form" />,
}));

import PreRegisterPage from "./page";

describe("PreRegisterPage", () => {
  it("renders the heading, intro copy and the pre-registration form inside a main element", () => {
    render(<PreRegisterPage />);

    const main = screen.getByRole("main");
    expect(main).toBeInTheDocument();

    const heading = screen.getByRole("heading", {
      name: "Pre-Register Your Child",
    });
    expect(heading).toBeInTheDocument();
    expect(main).toContainElement(heading);

    expect(
      screen.getByText(
        "Fill in the form below to pre-register your child for Sunbites canteen enrollment. Our staff will review your submission and contact you.",
      ),
    ).toBeInTheDocument();

    const form = screen.getByTestId("pre-registration-form");
    expect(form).toBeInTheDocument();
    expect(main).toContainElement(form);
  });
});
