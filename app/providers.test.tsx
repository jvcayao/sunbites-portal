import { useQueryClient } from "@tanstack/react-query";
import { render, cleanup } from "@testing-library/react";

import { Providers } from "./providers";

afterEach(cleanup);

function ClientProbe({
  onClient,
}: {
  onClient: (client: ReturnType<typeof useQueryClient>) => void;
}) {
  onClient(useQueryClient());
  return null;
}

describe("Providers", () => {
  it("renders children through a QueryClientProvider configured with staleTime 60s and retry 1", () => {
    let client: ReturnType<typeof useQueryClient> | undefined;

    render(
      <Providers>
        <ClientProbe onClient={(c) => (client = c)} />
        <div data-testid="child">hello</div>
      </Providers>,
    );

    expect(client?.getDefaultOptions().queries?.staleTime).toBe(60_000);
    expect(client?.getDefaultOptions().queries?.retry).toBe(1);
  });

  it("keeps the same QueryClient instance across re-renders", () => {
    let client: ReturnType<typeof useQueryClient> | undefined;

    const { rerender } = render(
      <Providers>
        <ClientProbe onClient={(c) => (client = c)} />
      </Providers>,
    );
    const first = client;

    rerender(
      <Providers>
        <ClientProbe onClient={(c) => (client = c)} />
      </Providers>,
    );

    expect(client).toBe(first);
  });
});
