import { render, screen, cleanup, waitFor } from "@/__tests__/test-utils";

import { EchoProvider, useEcho } from "./echo-provider";

// Deferred wrapper avoids the Jest hoisting trap: `jest.mock("laravel-echo", () =>
// ({ default: MockEcho }))` throws "Cannot access 'MockEcho' before initialization"
// because the mock factory's `MockEcho` reference is evaluated before this file's
// own `const MockEcho = jest.fn()` below has run.
jest.mock("laravel-echo", () => ({
  __esModule: true,
  default: function MockEchoConstructor(config: unknown) {
    return MockEcho(config);
  },
}));
jest.mock("pusher-js", () => ({
  __esModule: true,
  default: function MockPusherConstructor() {},
}));

interface MockEchoInstance {
  disconnect: jest.Mock;
}

const echoInstances: MockEchoInstance[] = [];
const MockEcho = jest.fn<MockEchoInstance, [config: unknown]>(() => {
  const instance: MockEchoInstance = { disconnect: jest.fn() };
  echoInstances.push(instance);
  return instance;
});

const mockAuthState: { token: string | null } = { token: null };
jest.mock("@/lib/store/auth", () => ({
  useAuthStore: (selector: (state: { token: string | null }) => unknown) =>
    selector(mockAuthState),
}));

function EchoConsumer() {
  const echo = useEcho();
  return <div data-testid="echo-value">{echo ? "echo" : "null"}</div>;
}

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  cleanup();
  MockEcho.mockClear();
  echoInstances.length = 0;
  mockAuthState.token = null;
  process.env = { ...ORIGINAL_ENV };
});

describe("EchoProvider", () => {
  it("never constructs Echo and keeps the context value null when there is no token", () => {
    mockAuthState.token = null;

    render(
      <EchoProvider>
        <EchoConsumer />
      </EchoProvider>,
    );

    expect(screen.getByTestId("echo-value")).toHaveTextContent("null");
    expect(MockEcho).not.toHaveBeenCalled();
  });

  it("constructs Echo exactly once with the reverb config and bearer token when a token is present", async () => {
    process.env.NEXT_PUBLIC_REVERB_APP_KEY = "test-app-key";
    process.env.NEXT_PUBLIC_REVERB_HOST = "ws.example.com";
    process.env.NEXT_PUBLIC_REVERB_PORT = "1234";
    process.env.NEXT_PUBLIC_REVERB_SCHEME = "https";
    mockAuthState.token = "token-abc";

    render(
      <EchoProvider>
        <EchoConsumer />
      </EchoProvider>,
    );

    expect(MockEcho).toHaveBeenCalledTimes(1);
    expect(MockEcho).toHaveBeenCalledWith({
      broadcaster: "reverb",
      key: "test-app-key",
      wsHost: "ws.example.com",
      wsPort: 1234,
      wssPort: 1234,
      forceTLS: true,
      enabledTransports: ["ws", "wss"],
      authEndpoint: `${process.env.NEXT_PUBLIC_API_URL}/portal/broadcasting/auth`,
      auth: {
        headers: {
          Authorization: "Bearer token-abc",
          Accept: "application/json",
        },
      },
    });
    await waitFor(() =>
      expect(screen.getByTestId("echo-value")).toHaveTextContent("echo"),
    );
  });

  it("disconnects the old instance and constructs a new one when the token changes", async () => {
    mockAuthState.token = "token-1";
    const { rerender } = render(
      <EchoProvider>
        <EchoConsumer />
      </EchoProvider>,
    );
    await waitFor(() => expect(echoInstances).toHaveLength(1));
    const firstInstance = echoInstances[0];

    mockAuthState.token = "token-2";
    rerender(
      <EchoProvider>
        <EchoConsumer />
      </EchoProvider>,
    );

    await waitFor(() => expect(echoInstances).toHaveLength(2));
    expect(firstInstance.disconnect).toHaveBeenCalledTimes(1);
    expect(MockEcho).toHaveBeenLastCalledWith(
      expect.objectContaining({
        auth: {
          headers: expect.objectContaining({ Authorization: "Bearer token-2" }),
        },
      }),
    );
  });

  it("disconnects the instance on unmount when a token is present", async () => {
    mockAuthState.token = "token-x";
    const { unmount } = render(
      <EchoProvider>
        <EchoConsumer />
      </EchoProvider>,
    );
    await waitFor(() => expect(echoInstances).toHaveLength(1));

    unmount();

    expect(echoInstances[0].disconnect).toHaveBeenCalledTimes(1);
  });

  it("useEcho returns null when rendered outside an EchoProvider's context default", () => {
    render(<EchoConsumer />);
    expect(screen.getByTestId("echo-value")).toHaveTextContent("null");
  });
});
