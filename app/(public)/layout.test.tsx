import { render, screen, cleanup } from "@testing-library/react";

import PublicLayout from "./layout";

afterEach(cleanup);

describe("PublicLayout", () => {
  it("renders children unchanged with no wrapper element", () => {
    const { container } = render(
      <PublicLayout>
        <div data-testid="child">hello</div>
      </PublicLayout>,
    );

    expect(screen.getByTestId("child")).toHaveTextContent("hello");
    expect(container.innerHTML).toBe('<div data-testid="child">hello</div>');
  });
});
