import { render, screen } from "@testing-library/react";

import NotFound from "./not-found";

describe("app/not-found.tsx", () => {
  it("renders the Portal 404 copy", () => {
    render(<NotFound />);

    expect(screen.getByText("Oops, we lost this page")).toBeInTheDocument();
    expect(
      screen.getByText(
        "The page you're looking for wandered off. Let's get you back home.",
      ),
    ).toBeInTheDocument();
  });

  it("renders an accessible link back to the dashboard", () => {
    render(<NotFound />);

    expect(
      screen.getByRole("link", { name: "Take me home" }),
    ).toHaveAttribute("href", "/dashboard");
  });
});
