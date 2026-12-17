import { render, screen } from "@/__tests__/test-utils";
import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { PaymentHistoryTab } from "./payment-history-tab";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { PaymentHistoryEntry } from "@/types/notification";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const PAYMENT_HISTORY_URL = `${API}/portal/students/1/payment-history`;

// school_month/year, status and paid_at cover both reachable PaymentStatus values and both
// paid_at branches. "voided" is not exercised here: the backend controller filters it out
// server-side (`StudentPaymentHistoryController`), so this endpoint can never actually return
// it — not a live instance of the "falls back to Unpaid" bug seen elsewhere in this spec.
const mockPayments: PaymentHistoryEntry[] = [
  {
    id: 1,
    school_month: "june",
    year: 2026,
    amount: 1234.5,
    status: "paid",
    paid_at: "2026-06-05T10:00:00.000000Z",
  },
  {
    id: 2,
    school_month: "july",
    year: 2026,
    amount: 1500,
    status: "unpaid",
    paid_at: null,
  },
];

describe("PaymentHistoryTab", () => {
  it("shows a loading skeleton while payment history is fetching", () => {
    server.use(http.get(PAYMENT_HISTORY_URL, () => new Promise(() => {})));

    const { container } = render(<PaymentHistoryTab studentId={1} />);

    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
      4,
    );
    expectRenderFixture("payment-history-loading");
  });

  it("shows an error message when the request fails", async () => {
    server.use(
      http.get(PAYMENT_HISTORY_URL, () =>
        HttpResponse.json({ message: "Server error" }, { status: 500 }),
      ),
    );

    render(<PaymentHistoryTab studentId={1} />);

    expect(
      await screen.findByText("Failed to load payment history."),
    ).toBeInTheDocument();
    expectRenderFixture("payment-history-error");
  });

  it("shows an empty state when there are no payment records", async () => {
    server.use(
      http.get(PAYMENT_HISTORY_URL, () => HttpResponse.json({ data: [] })),
    );

    render(<PaymentHistoryTab studentId={1} />);

    expect(
      await screen.findByText("No payment records found."),
    ).toBeInTheDocument();
    expectRenderFixture("payment-history-empty");
  });

  it("renders payment rows with month, formatted currency, status label, and paid date", async () => {
    server.use(
      http.get(PAYMENT_HISTORY_URL, () =>
        HttpResponse.json({ data: mockPayments }),
      ),
    );

    render(<PaymentHistoryTab studentId={1} />);

    expect(await screen.findByText("june 2026")).toBeInTheDocument();
    expect(screen.getByText("july 2026")).toBeInTheDocument();

    // Fractional peso amount formats with 2 decimals via Intl.NumberFormat("en-PH", {style:"currency"}).
    expect(screen.getByText("₱1,234.50")).toBeInTheDocument();
    expect(screen.getByText("₱1,500.00")).toBeInTheDocument();

    // Both reachable PaymentStatus enum values render their exact label.
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(screen.getByText("Unpaid")).toBeInTheDocument();

    // paid_at: a real ISO date formats via toLocaleDateString("en-PH"); null renders an em dash.
    expect(screen.getByText("6/5/2026")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();

    expectRenderFixture("payment-history-loaded");
  });
});
