import { render, screen, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { toast } from "sonner";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { WalletTab } from "./wallet-tab";

import type { WalletData } from "@/types/portal";

// Isolates the alert-threshold mutation's onSuccess/onError branches from sonner's real
// portal rendering, so each toast call can be asserted directly.
jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

const mockToastSuccess = jest.mocked(toast.success);
const mockToastError = jest.mocked(toast.error);

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const mockWallet: WalletData = {
  balance: 500,
  credit_balance: 0,
  wallet_alert_threshold: 50,
  data: [
    {
      id: 1,
      type: "deposit",
      amount: "1500.00",
      meta: null,
      created_at: "2026-06-01T10:00:00.000000Z",
    },
    {
      id: 2,
      type: "withdraw",
      amount: "-150.00",
      meta: null,
      created_at: "2026-06-02T10:00:00.000000Z",
    },
  ],
  meta: { current_page: 1, last_page: 1, per_page: 20, total: 2 },
};

describe("WalletTab", () => {
  beforeEach(() => {
    server.use(
      http.get(`${API}/portal/students/1/wallet`, () =>
        HttpResponse.json(mockWallet),
      ),
    );
  });

  it("renders current balance", async () => {
    render(<WalletTab studentId={1} />);
    expect(await screen.findByText("Current Balance")).toBeInTheDocument();
    expect(await screen.findByText(/\+PHP 1,500\.00/)).toBeInTheDocument();
    expect(screen.getByText("PHP -150.00")).toBeInTheDocument();
    expectRenderFixture("loaded");
  });

  it("selecting Top-up pill calls API with type=deposit", async () => {
    let capturedUrl = "";
    server.use(
      http.get(`${API}/portal/students/1/wallet`, ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json(mockWallet);
      }),
    );

    render(<WalletTab studentId={1} />);
    await screen.findByText("Current Balance");

    await userEvent.click(screen.getByRole("button", { name: "Top-up" }));

    await waitFor(() => {
      expect(capturedUrl).toContain("type=deposit");
    });
  });

  it("selecting Deductions pill calls API with type=withdraw", async () => {
    let capturedUrl = "";
    server.use(
      http.get(`${API}/portal/students/1/wallet`, ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json({
          ...mockWallet,
          data: [],
        } satisfies WalletData);
      }),
    );

    render(<WalletTab studentId={1} />);
    await screen.findByText("Current Balance");

    await userEvent.click(screen.getByRole("button", { name: "Deductions" }));

    await waitFor(() => {
      expect(capturedUrl).toContain("type=withdraw");
    });
  });

  it("selecting Today pill calls API with from and to date params", async () => {
    let capturedUrl = "";
    server.use(
      http.get(`${API}/portal/students/1/wallet`, ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json(mockWallet);
      }),
    );

    render(<WalletTab studentId={1} />);
    await screen.findByText("Current Balance");

    await userEvent.click(screen.getByRole("button", { name: "Today" }));

    await waitFor(() => {
      expect(capturedUrl).toContain("from=");
      expect(capturedUrl).toContain("to=");
    });
  });
});

describe("WalletTab — failed load", () => {
  it("shows an error message when the wallet request fails", async () => {
    server.use(
      http.get(`${API}/portal/students/1/wallet`, () =>
        HttpResponse.json({ message: "Server error" }, { status: 500 }),
      ),
    );

    render(<WalletTab studentId={1} />);

    expect(
      await screen.findByText("Failed to load transactions. Please try again."),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("shows the forbidden screen when the wallet request returns 403", async () => {
    server.use(
      http.get(`${API}/portal/students/1/wallet`, () =>
        HttpResponse.json({ message: "Forbidden" }, { status: 403 }),
      ),
    );

    render(<WalletTab studentId={1} />);

    expect(
      await screen.findByText("This page isn't available to you"),
    ).toBeInTheDocument();
  });
});

describe("WalletTab — low balance alert", () => {
  beforeEach(() => {
    mockToastSuccess.mockClear();
    mockToastError.mockClear();
    server.use(
      http.get(`${API}/portal/students/1/wallet`, () =>
        HttpResponse.json(mockWallet),
      ),
    );
  });

  it("opens the edit form with the current threshold pre-filled", async () => {
    render(<WalletTab studentId={1} />);
    await screen.findByText("Current Balance");

    await userEvent.click(screen.getByRole("button", { name: "Edit" }));

    expect(screen.getByLabelText("Alert threshold amount")).toHaveValue(50);
  });

  it("rejects a negative threshold without calling the API", async () => {
    render(<WalletTab studentId={1} />);
    await screen.findByText("Current Balance");

    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    const input = screen.getByLabelText("Alert threshold amount");
    await userEvent.clear(input);
    await userEvent.type(input, "-5");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith(
        "Enter a valid threshold amount.",
      ),
    );
    // The invalid branch returns before mutating, so the form stays open.
    expect(screen.getByLabelText("Alert threshold amount")).toBeInTheDocument();
  });

  it("saves a valid threshold and shows the updated amount", async () => {
    let capturedBody: unknown;
    server.use(
      http.patch(
        `${API}/portal/students/1/wallet/alert`,
        async ({ request }) => {
          capturedBody = await request.json();
          return HttpResponse.json({ message: "ok" });
        },
      ),
      http.get(`${API}/portal/students/1/wallet`, () =>
        HttpResponse.json({ ...mockWallet, wallet_alert_threshold: 100 }),
      ),
    );

    render(<WalletTab studentId={1} />);
    await screen.findByText("Current Balance");

    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    const input = screen.getByLabelText("Alert threshold amount");
    await userEvent.clear(input);
    await userEvent.type(input, "100");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(mockToastSuccess).toHaveBeenCalledWith(
        "Wallet alert threshold updated.",
      ),
    );
    expect(capturedBody).toEqual({ threshold: 100 });
    // onSuccess closes the form and the refetched threshold replaces the old one.
    expect(
      screen.queryByLabelText("Alert threshold amount"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("PHP 100.00")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
  });

  it("shows the API error message when saving the threshold fails", async () => {
    server.use(
      http.patch(`${API}/portal/students/1/wallet/alert`, () =>
        HttpResponse.json(
          { message: "Threshold must be positive." },
          { status: 422 },
        ),
      ),
    );

    render(<WalletTab studentId={1} />);
    await screen.findByText("Current Balance");

    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    const input = screen.getByLabelText("Alert threshold amount");
    await userEvent.clear(input);
    await userEvent.type(input, "100");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith(
        "Threshold must be positive.",
      ),
    );
    // onError leaves the form open — nothing to retry but the input the parent typed.
    expect(screen.getByLabelText("Alert threshold amount")).toBeInTheDocument();
  });
});

describe("WalletTab — outstanding credit (spec 14)", () => {
  function serveWallet(creditBalance: number) {
    server.use(
      http.get(`${API}/portal/students/1/wallet`, () =>
        HttpResponse.json({
          ...mockWallet,
          credit_balance: creditBalance,
        } satisfies WalletData),
      ),
    );
  }

  it("shows the outstanding credit when the student owes money", async () => {
    serveWallet(150);
    render(<WalletTab studentId={1} />);

    expect(await screen.findByText("Outstanding Credit")).toBeInTheDocument();
    expect(screen.getByText("PHP 150.00")).toBeInTheDocument();
    expectRenderFixture("loaded-with-credit");
  });

  it("tells parents it must be settled at the counter and cannot be paid online", async () => {
    serveWallet(150);
    render(<WalletTab studentId={1} />);

    expect(
      await screen.findByText(/credit cannot be paid online/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/canteen counter/i)).toBeInTheDocument();
  });

  it("hides the credit card entirely when nothing is owed", async () => {
    serveWallet(0);
    render(<WalletTab studentId={1} />);

    // Wait for real data before asserting absence, or the assertion would pass merely
    // because the query had not resolved yet.
    await waitFor(() =>
      expect(screen.getAllByText("PHP 500.00").length).toBeGreaterThan(0),
    );
    expect(screen.queryByText("Outstanding Credit")).not.toBeInTheDocument();
    expectRenderFixture("loaded-no-credit");
  });

  it("still shows the wallet balance alongside the credit card", async () => {
    serveWallet(150);
    render(<WalletTab studentId={1} />);

    // Gate on a data-dependent element: the "Current Balance" label renders immediately
    // with an em dash while the query is still in flight.
    expect(await screen.findByText("Outstanding Credit")).toBeInTheDocument();

    expect(screen.getByText("Current Balance")).toBeInTheDocument();
    // The mocked deposit row also renders PHP 500.00, so assert presence, not uniqueness.
    expect(screen.getAllByText("PHP 500.00").length).toBeGreaterThan(0);
    expect(screen.getByText("PHP 150.00")).toBeInTheDocument();
  });
});
