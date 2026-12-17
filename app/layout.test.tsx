import { render, screen, cleanup } from "@testing-library/react";

import RootLayout, { metadata } from "./layout";

jest.mock("./providers", () => ({
  Providers: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock("sonner", () => ({
  Toaster: () => <div data-testid="toaster" />,
}));

afterEach(cleanup);

describe("RootLayout", () => {
  it("exports the Sunbites Portal title and description", () => {
    expect(metadata).toEqual({
      title: "Sunbites Portal",
      description: "Sunbites Kitchen Parent Portal",
    });
  });

  it("sets lang/class/color-scheme on the html element and renders children + Toaster through Providers", () => {
    // React 19 resolves <html>/<body> here as singleton host components and
    // patches the real document.documentElement/body directly, rather than
    // nesting a second <html> inside RTL's container div (which would be
    // invalid HTML). React still logs a hydration-nesting console.error for
    // the attempted nesting; that's characterized here, not hidden.
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    render(
      <RootLayout>
        <div data-testid="child">hello</div>
      </RootLayout>,
    );

    expect(document.documentElement.lang).toBe("en");
    expect(document.documentElement.className).toBe("light");
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(screen.getByTestId("child")).toHaveTextContent("hello");
    expect(screen.getByTestId("toaster")).toBeInTheDocument();
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("cannot be a child of"),
      "<html>",
      "div",
      expect.anything(),
      expect.anything(),
    );

    errorSpy.mockRestore();
  });
});
