const mockRedirect = jest.fn();
jest.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
}));

import RootPage from "./page";

afterEach(() => {
  mockRedirect.mockClear();
});

describe("RootPage", () => {
  it("redirects to /login (not /dashboard, since an unauthenticated visitor has no session yet)", () => {
    RootPage();

    expect(mockRedirect).toHaveBeenCalledWith("/login");
    expect(mockRedirect).toHaveBeenCalledTimes(1);
  });
});
