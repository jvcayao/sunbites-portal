import { render, screen, cleanup, waitFor } from "@/__tests__/test-utils";

import PortalGroupLayout from "./layout";

import { expectRenderFixture } from "@/__tests__/render-fixture";

const mockReplace = jest.fn();
const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

const mockAuthState: { token: string | null } = { token: null };

jest.mock("@/lib/store/auth", () => {
  const actual = jest.requireActual(
    "@/lib/store/auth",
  ) as typeof import("@/lib/store/auth");
  return {
    useAuthStore: Object.assign(
      (selector: (state: { token: string | null }) => unknown) =>
        selector(mockAuthState),
      { persist: actual.useAuthStore.persist },
    ),
  };
});

// Isolates this layout's redirect-gating logic: EchoProvider and PortalLayout
// are each characterized in their own dedicated test file.
jest.mock("@/components/providers/echo-provider", () => ({
  EchoProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
jest.mock("@/components/layouts/portal-layout", () => ({
  PortalLayout: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

afterEach(() => {
  cleanup();
  mockReplace.mockClear();
  mockPush.mockClear();
});

describe("(portal) group layout", () => {
  it("renders nothing and redirects to /login when there is no token", async () => {
    mockAuthState.token = null;

    const { container } = render(
      <PortalGroupLayout>
        <div data-testid="portal-child">portal content</div>
      </PortalGroupLayout>,
    );

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/login"));
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("portal-child")).not.toBeInTheDocument();
    expect(container.textContent).toBe("");

    expectRenderFixture("portal-layout-no-token-renders-null");
  });

  it("renders the children through EchoProvider and PortalLayout when there is a token", async () => {
    mockAuthState.token = "test-token";

    render(
      <PortalGroupLayout>
        <div data-testid="portal-child">portal content</div>
      </PortalGroupLayout>,
    );

    expect(await screen.findByTestId("portal-child")).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();

    expectRenderFixture("portal-layout-renders-children");
  });

  it("mounts before evaluating the redirect: the redirect fires exactly once when mounted, not on every render", async () => {
    // The component's first synchronous render always has `mounted === false`
    // (useState(false)) and returns null before its mount effect has had a
    // chance to run, regardless of auth state. React Testing Library's
    // `render()` flushes effects (via `act`) before returning, so by the time
    // this assertion runs, `mounted` has already flipped to `true` and the
    // redirect effect has already evaluated once — there is no way to observe
    // the pre-mount frame from outside with this harness. What IS observable,
    // and is characterized here, is that the redirect only ever fires once
    // `mounted` is true: with a missing token, exactly one `replace("/login")`
    // call happens, never more (which would indicate the gate re-firing on
    // every render instead of once after mount).
    mockAuthState.token = null;

    render(
      <PortalGroupLayout>
        <div data-testid="portal-child">portal content</div>
      </PortalGroupLayout>,
    );

    await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });
});
