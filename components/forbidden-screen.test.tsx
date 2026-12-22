import { render, screen } from "@testing-library/react";

import { ForbiddenScreen } from "./forbidden-screen";

describe("ForbiddenScreen", () => {
  it("renders the fixed forbidden heading and description", () => {
    render(<ForbiddenScreen />);

    expect(
      screen.getByText("This page isn't available to you"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Looks like you don't have access here. Reach out to the school if this seems wrong.",
      ),
    ).toBeInTheDocument();
  });

  it("links back to the dashboard", () => {
    render(<ForbiddenScreen />);

    expect(
      screen.getByRole("link", { name: "Go to dashboard" }),
    ).toHaveAttribute("href", "/dashboard");
  });
});
