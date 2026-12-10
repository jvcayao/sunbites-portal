import { http, HttpResponse } from "msw";

import { render, screen, waitFor, within } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import NotificationsPage from "./page";

import type {
  NotificationListResponse,
  ParentNotification,
} from "@/types/notification";
import type { ApiError } from "@/types/auth";

// ---------------------------------------------------------------------------
// sonner mock — same pattern as feedback/page.test.tsx: isolates the
// mutations' success/error toast branches from whether a <Toaster/> happens
// to be mounted (it isn't, in this page's own test tree).
// ---------------------------------------------------------------------------

jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

const mockToastError = jest.mocked(toast.error);
const mockToastSuccess = jest.mocked(toast.success);

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// ---------------------------------------------------------------------------
// Router mock
// ---------------------------------------------------------------------------

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

const mockAuthState = { parent: { id: 1, name: "Parent User" }, token: null };
jest.mock("@/lib/store/auth", () => ({
  useAuthStore: Object.assign(
    (sel: (s: typeof mockAuthState) => unknown) => sel(mockAuthState),
    { getState: () => mockAuthState },
  ),
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

// Microsecond precision, matching the backend's response format (string:iso8601_micro).
function microsecondsAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60 * 1000)
    .toISOString()
    .replace("Z", "000Z");
}

const paymentReminderFixture: ParentNotification = {
  id: "notif-1",
  type: "App\\Notifications\\PaymentReminderNotification",
  data: {
    school_month: "august",
    school_year: 2026,
    due_date: "2026-08-01",
    students: [{ id: 42, full_name: "Juan Santos", amount: 2430 }],
    total_amount: 2430,
    note: "If you have already paid, please disregard this notification.",
  },
  read_at: null,
  created_at: microsecondsAgo(5),
};

const announcementFixture: ParentNotification = {
  id: "notif-2",
  type: "App\\Notifications\\AnnouncementNotification",
  data: {
    announcement_id: 7,
    title: "Canteen closure notice",
    message: "The canteen will be closed on Friday due to maintenance.",
    sender_name: "Maria Santos",
    sent_at: microsecondsAgo(10),
  },
  read_at: null,
  created_at: microsecondsAgo(10),
};

// Neither a payment reminder nor an announcement — exercises the
// `getNotificationPreview` branch inside the detail sheet (page.tsx:240)
// and the sheet's "no navigation action" case (no View Payments, no Close).
const creditChargedFixture: ParentNotification = {
  id: "notif-3",
  type: "App\\Notifications\\CreditChargedNotification",
  data: {
    student_id: 42,
    student_name: "Juan Santos",
    amount: 150,
    outstanding_balance: 150,
  },
  read_at: null,
  created_at: microsecondsAgo(3),
};

// A payment reminder whose listed student has no `id` — exercises the
// "View Payments" fallback to the plain /students list (page.tsx:269-273).
const paymentNoIdFixture: ParentNotification = {
  ...paymentReminderFixture,
  id: "notif-4",
  data: {
    ...paymentReminderFixture.data,
    students: [{ full_name: "Ana Cruz", amount: 500 }],
  },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function setupHandlers(
  notifications: ParentNotification[],
  unreadCount = notifications.length,
) {
  server.use(
    http.get(`${API}/portal/notifications`, () =>
      HttpResponse.json({
        data: notifications,
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 20,
          total: notifications.length,
        },
      } satisfies NotificationListResponse),
    ),
    http.get(`${API}/portal/notifications/unread-count`, () =>
      HttpResponse.json({ count: unreadCount } satisfies { count: number }),
    ),
    http.patch(`${API}/portal/notifications/:id/read`, () =>
      HttpResponse.json({
        message: "Marked as read.",
      } satisfies { message: string }),
    ),
    http.delete(`${API}/portal/notifications/:id`, () =>
      HttpResponse.json({ message: "Deleted." } satisfies { message: string }),
    ),
    http.post(`${API}/portal/notifications/mark-all-read`, () =>
      HttpResponse.json({
        message: "All marked as read.",
      } satisfies { message: string }),
    ),
    http.delete(`${API}/portal/notifications`, () =>
      HttpResponse.json({ message: "Cleared." } satisfies { message: string }),
    ),
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

beforeEach(() => {
  mockPush.mockClear();
  mockToastError.mockClear();
  mockToastSuccess.mockClear();
});

describe("NotificationsPage (Portal)", () => {
  it("renders a payment reminder with the correct title and preview", async () => {
    setupHandlers([paymentReminderFixture]);

    render(<NotificationsPage />);

    expect(await screen.findByText("Payment Reminder")).toBeInTheDocument();
    expect(screen.getByText("august 2026 — ₱2,430 due")).toBeInTheDocument();
  });

  it("renders an announcement with its title and message", async () => {
    setupHandlers([announcementFixture]);

    render(<NotificationsPage />);

    expect(
      await screen.findByText("Canteen closure notice"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "The canteen will be closed on Friday due to maintenance.",
      ),
    ).toBeInTheDocument();
  });

  it("shows the empty state when there are no notifications", async () => {
    setupHandlers([]);

    render(<NotificationsPage />);

    expect(
      await screen.findByText(/You're all caught up/i),
    ).toBeInTheDocument();
  });

  it("detail sheet shows student names and note for a payment reminder", async () => {
    setupHandlers([paymentReminderFixture]);

    render(<NotificationsPage />);

    const item = await screen.findByRole("button", {
      name: /payment reminder/i,
    });
    await userEvent.click(item);

    expect(await screen.findByText("Juan Santos")).toBeInTheDocument();
    expect(
      screen.getByText(
        "If you have already paid, please disregard this notification.",
      ),
    ).toBeInTheDocument();
  });

  it("shows ₱0 instead of crashing when a payment reminder's amount is missing from the backend response (F-56)", async () => {
    const missingAmountFixture: ParentNotification = {
      ...paymentReminderFixture,
      id: "notif-5",
      data: {
        ...paymentReminderFixture.data,
        students: [
          {
            id: 42,
            full_name: "Juan Santos",
            amount: undefined as unknown as number,
          },
        ],
        total_amount: undefined as unknown as number,
      },
    };
    setupHandlers([missingAmountFixture]);

    render(<NotificationsPage />);

    const item = await screen.findByRole("button", {
      name: /payment reminder/i,
    });
    await userEvent.click(item);

    expect(await screen.findByText("Juan Santos")).toBeInTheDocument();
    expect(screen.getAllByText("₱0").length).toBeGreaterThan(0);
  });

  it("clicking a payment reminder opens the sheet and the view button navigates to /payments", async () => {
    setupHandlers([paymentReminderFixture]);

    render(<NotificationsPage />);

    const item = await screen.findByRole("button", {
      name: /payment reminder/i,
    });

    await userEvent.click(item);

    const viewBtn = await screen.findByRole("button", {
      name: /view payments/i,
    });
    await userEvent.click(viewBtn);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/students/42?tab=payment");
    });
  });

  it("clears the stale 'Unread' badge in the detail sheet once the notification is marked read (F-47)", async () => {
    // A mutable, server-like handler: unlike setupHandlers' static fixture,
    // this reflects the mark-read PATCH on the next GET, the way the real
    // backend does -- otherwise onSettled's refetch would clobber the
    // optimistic update with the original unread fixture and mask the fix.
    let notifications = [announcementFixture];
    server.use(
      http.get(`${API}/portal/notifications`, () =>
        HttpResponse.json({
          data: notifications,
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 20,
            total: notifications.length,
          },
        } satisfies NotificationListResponse),
      ),
      http.get(`${API}/portal/notifications/unread-count`, () =>
        HttpResponse.json({
          count: notifications.filter((n) => n.read_at === null).length,
        } satisfies { count: number }),
      ),
      http.patch(`${API}/portal/notifications/:id/read`, ({ params }) => {
        notifications = notifications.map((n) =>
          n.id === params.id
            ? { ...n, read_at: "2026-07-01T05:00:00.000000Z" }
            : n,
        );
        return HttpResponse.json({ message: "Marked as read." } satisfies {
          message: string;
        });
      }),
    );

    render(<NotificationsPage />);

    const item = await screen.findByRole("button", {
      name: "Canteen closure notice",
    });
    await userEvent.click(item);

    const dialog = within(await screen.findByRole("dialog"));
    await waitFor(() => {
      expect(dialog.queryByText("Unread")).not.toBeInTheDocument();
    });
    // Still the same open sheet, not a close/reopen.
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("clicking an announcement does not navigate away", async () => {
    setupHandlers([announcementFixture]);

    render(<NotificationsPage />);

    const item = await screen.findByRole("button", {
      name: /canteen closure notice/i,
    });

    await userEvent.click(item);

    expect(mockPush).not.toHaveBeenCalled();
  });

  it("shows the 'Today' date group header for notifications created today", async () => {
    setupHandlers([paymentReminderFixture]);

    render(<NotificationsPage />);

    expect(await screen.findByText("Today")).toBeInTheDocument();
  });

  it("switching from the Unread tab back to All shows every notification again", async () => {
    const readFixture = {
      ...paymentReminderFixture,
      id: "notif-read",
      read_at: new Date().toISOString(),
    };
    setupHandlers([paymentReminderFixture, readFixture], 1);

    render(<NotificationsPage />);
    await screen.findAllByText("Payment Reminder");

    await userEvent.click(screen.getByRole("tab", { name: /unread/i }));
    await waitFor(() => {
      expect(
        screen.getAllByRole("button", { name: /payment reminder/i }),
      ).toHaveLength(1);
    });

    await userEvent.click(screen.getByRole("tab", { name: /^all$/i }));
    await waitFor(() => {
      expect(
        screen.getAllByRole("button", { name: /payment reminder/i }),
      ).toHaveLength(2);
    });
  });

  it("pressing Escape closes the detail sheet via onOpenChange", async () => {
    setupHandlers([announcementFixture]);

    render(<NotificationsPage />);
    const card = await screen.findByRole("button", {
      name: "Canteen closure notice",
    });
    await userEvent.click(card);

    expect(await screen.findByRole("dialog")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("Unread tab filters to only unread notifications", async () => {
    const readFixture = {
      ...paymentReminderFixture,
      id: "notif-read",
      read_at: new Date().toISOString(),
    };
    setupHandlers([paymentReminderFixture, readFixture], 1);

    render(<NotificationsPage />);

    await screen.findAllByText("Payment Reminder");

    await userEvent.click(screen.getByRole("tab", { name: /unread/i }));

    await waitFor(() => {
      expect(
        screen.getAllByRole("button", { name: /payment reminder/i }),
      ).toHaveLength(1);
    });
  });

  it("detail sheet for a non-payment, non-announcement notification shows its preview and no navigation action", async () => {
    setupHandlers([creditChargedFixture]);

    render(<NotificationsPage />);

    const item = await screen.findByRole("button", {
      name: "Canteen Credit Used",
    });
    await userEvent.click(item);

    const sheet = within(await screen.findByRole("dialog"));
    expect(
      sheet.getByText("Juan Santos used ₱150.00 credit. Outstanding: ₱150.00."),
    ).toBeInTheDocument();
    expect(
      sheet.queryByRole("button", { name: /view payments/i }),
    ).not.toBeInTheDocument();
    // No "View Payments" or "Close" action is rendered for this type — only
    // the sheet's own built-in X-close button and the Delete action remain.
    expect(sheet.getAllByRole("button")).toHaveLength(2);
    expect(sheet.getByRole("button", { name: /delete/i })).toBeInTheDocument();
    expectRenderFixture("detail-sheet-credit-charged");
  });

  it("shows a Credit type badge (not Announcement) for a credit-charged notification (F-37)", async () => {
    setupHandlers([creditChargedFixture]);

    render(<NotificationsPage />);

    const item = await screen.findByRole("button", {
      name: "Canteen Credit Used",
    });
    await userEvent.click(item);

    const sheet = within(await screen.findByRole("dialog"));
    expect(sheet.getByText("Credit")).toBeInTheDocument();
    expect(sheet.queryByText("Announcement")).not.toBeInTheDocument();
  });

  it("View Payments falls back to /students when no listed student has an id", async () => {
    setupHandlers([paymentNoIdFixture]);

    render(<NotificationsPage />);

    const item = await screen.findByRole("button", {
      name: /payment reminder/i,
    });
    await userEvent.click(item);

    const viewBtn = await screen.findByRole("button", {
      name: /view payments/i,
    });
    await userEvent.click(viewBtn);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/students");
    });
  });

  // ---------------------------------------------------------------------------
  // Mutations: mark-read, delete, mark-all-read, clear-all, and their error
  // paths.
  // ---------------------------------------------------------------------------

  it("rolls back the optimistic read state when marking as read fails (no error toast shown)", async () => {
    let patchCalls = 0;
    setupHandlers([announcementFixture]);
    server.use(
      http.patch(`${API}/portal/notifications/notif-2/read`, () => {
        patchCalls += 1;
        return HttpResponse.json(
          { message: "Server error" } satisfies ApiError,
          { status: 500 },
        );
      }),
    );

    render(<NotificationsPage />);
    const card = await screen.findByRole("button", {
      name: "Canteen closure notice",
    });

    // Use the card's own "Mark as read" menu item, not a click on the card
    // itself: that would also open the detail sheet, which marks the
    // background `inert`/`aria-hidden` and hides the card from queries.
    await userEvent.click(
      within(card).getByRole("button", { name: "Notification actions" }),
    );
    await userEvent.click(await screen.findByText("Mark as read"));

    await waitFor(() => expect(patchCalls).toBe(1));

    // no onSuccess/toast for this mutation's failure, and the rollback plus
    // the settled refetch (against the still-unread default handler) leave
    // it visible and unread
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Canteen closure notice" }),
      ).toBeInTheDocument();
    });
    expect(mockToastError).not.toHaveBeenCalled();
    expect(mockToastSuccess).not.toHaveBeenCalled();
  });

  it("deleting a notification from its card menu removes it immediately and stays removed after the refetch", async () => {
    let notifications = [paymentReminderFixture, announcementFixture];
    server.use(
      http.get(`${API}/portal/notifications`, () =>
        HttpResponse.json({
          data: notifications,
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 20,
            total: notifications.length,
          },
        } satisfies NotificationListResponse),
      ),
      http.get(`${API}/portal/notifications/unread-count`, () =>
        HttpResponse.json({
          count: notifications.filter((n) => n.read_at === null).length,
        } satisfies { count: number }),
      ),
      http.delete(`${API}/portal/notifications/notif-2`, () => {
        notifications = notifications.filter((n) => n.id !== "notif-2");
        return HttpResponse.json({ message: "Deleted." } satisfies {
          message: string;
        });
      }),
    );

    render(<NotificationsPage />);
    const card = await screen.findByRole("button", {
      name: "Canteen closure notice",
    });
    await userEvent.click(
      within(card).getByRole("button", { name: "Notification actions" }),
    );
    await userEvent.click(await screen.findByText("Delete"));

    // optimistic removal
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Canteen closure notice" }),
      ).not.toBeInTheDocument();
    });

    // still gone once the settled refetch returns the server's own state
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Canteen closure notice" }),
      ).not.toBeInTheDocument();
    });
  });

  it("rolls back and shows an error toast when deleting a notification fails", async () => {
    setupHandlers([announcementFixture]);
    server.use(
      http.delete(`${API}/portal/notifications/notif-2`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    render(<NotificationsPage />);
    const card = await screen.findByRole("button", {
      name: "Canteen closure notice",
    });
    await userEvent.click(
      within(card).getByRole("button", { name: "Notification actions" }),
    );
    await userEvent.click(await screen.findByText("Delete"));

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith(
        "Failed to delete notification.",
      ),
    );

    // rolled back: the card is visible again
    expect(
      await screen.findByRole("button", { name: "Canteen closure notice" }),
    ).toBeInTheDocument();
  });

  it("deleting from the detail sheet shows a pending state, then closes the sheet", async () => {
    setupHandlers([announcementFixture]);
    server.use(
      http.delete(`${API}/portal/notifications/notif-2`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return HttpResponse.json({ message: "Deleted." } satisfies {
          message: string;
        });
      }),
    );

    render(<NotificationsPage />);
    const card = await screen.findByRole("button", {
      name: /canteen closure notice/i,
    });
    await userEvent.click(card);

    const deleteBtn = await screen.findByRole("button", { name: "Delete" });
    await userEvent.click(deleteBtn);

    expect(
      await screen.findByRole("button", { name: "Deleting…" }),
    ).toBeInTheDocument();

    // onSettled closes the sheet (setSelectedNotification(null))
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Deleting…" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Delete" }),
      ).not.toBeInTheDocument();
    });
  });

  it("marking all as read shows a success toast and refetches the list", async () => {
    let getCalls = 0;
    setupHandlers([paymentReminderFixture]);
    server.use(
      http.get(`${API}/portal/notifications`, () => {
        getCalls += 1;
        return HttpResponse.json({
          data: [paymentReminderFixture],
          meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 },
        } satisfies NotificationListResponse);
      }),
    );

    render(<NotificationsPage />);
    await screen.findByText("Payment Reminder");
    getCalls = 0;

    await userEvent.click(
      screen.getByRole("button", { name: "Mark all notifications as read" }),
    );

    await waitFor(() =>
      expect(mockToastSuccess).toHaveBeenCalledWith(
        "All notifications marked as read.",
      ),
    );
    await waitFor(() => expect(getCalls).toBeGreaterThan(0));
  });

  it("marking all as read shows no toast and no rollback when it fails (no onError handler)", async () => {
    let postCalls = 0;
    setupHandlers([paymentReminderFixture]);
    server.use(
      http.post(`${API}/portal/notifications/mark-all-read`, () => {
        postCalls += 1;
        return HttpResponse.json(
          { message: "Server error" } satisfies ApiError,
          { status: 500 },
        );
      }),
    );

    render(<NotificationsPage />);
    await screen.findByText("Payment Reminder");

    await userEvent.click(
      screen.getByRole("button", { name: "Mark all notifications as read" }),
    );

    await waitFor(() => expect(postCalls).toBe(1));
    expect(
      screen.getByRole("button", { name: "Payment Reminder" }),
    ).toBeInTheDocument();
    expect(mockToastError).not.toHaveBeenCalled();
    expect(mockToastSuccess).not.toHaveBeenCalled();
  });

  it("clearing all notifications calls the bulk delete endpoint, closes the dialog and shows a success toast", async () => {
    let cleared = false;
    setupHandlers([paymentReminderFixture]);
    server.use(
      http.delete(`${API}/portal/notifications`, () => {
        cleared = true;
        return HttpResponse.json({ message: "Cleared." } satisfies {
          message: string;
        });
      }),
    );

    render(<NotificationsPage />);
    await screen.findByText("Payment Reminder");

    await userEvent.click(
      screen.getByRole("button", { name: "Clear all notifications" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Clear all" }),
    );

    await waitFor(() => expect(cleared).toBe(true));
    await waitFor(() =>
      expect(mockToastSuccess).toHaveBeenCalledWith(
        "All notifications cleared.",
      ),
    );
    expect(
      screen.queryByText("Clear all notifications?"),
    ).not.toBeInTheDocument();
  });

  it("clearing all shows no toast when the request fails (no onError handler), and the dialog stays open", async () => {
    let deleteCalls = 0;
    setupHandlers([paymentReminderFixture]);
    server.use(
      http.delete(`${API}/portal/notifications`, () => {
        deleteCalls += 1;
        return HttpResponse.json(
          { message: "Server error" } satisfies ApiError,
          { status: 500 },
        );
      }),
    );

    render(<NotificationsPage />);
    await screen.findByText("Payment Reminder");

    await userEvent.click(
      screen.getByRole("button", { name: "Clear all notifications" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Clear all" }),
    );

    await waitFor(() => expect(deleteCalls).toBe(1));

    // no onSuccess means `setClearDialogOpen(false)` never runs, so the
    // dialog (an uncontrolled-by-default AlertDialogAction click) stays open
    expect(screen.getByText("Clear all notifications?")).toBeInTheDocument();
    expect(mockToastError).not.toHaveBeenCalled();
    expect(mockToastSuccess).not.toHaveBeenCalled();
  });
});
