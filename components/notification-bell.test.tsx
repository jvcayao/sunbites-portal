import { render, screen, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { toast } from "sonner";

import { server } from "@/__tests__/mocks/server";
import { NotificationBell } from "./notification-bell";
import type {
  NotificationListResponse,
  ParentNotification,
} from "@/types/notification";
import type { ApiError } from "@/types/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// Same pattern as notifications.test.tsx: isolates the error-toast assertion
// from whether a <Toaster/> happens to be mounted (it isn't, in this tree).
jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));
const mockToastError = jest.mocked(toast.error);

jest.mock("@/components/providers/echo-provider", () => ({
  useEcho: () => null,
}));

const mockAuthState = { parent: { id: 1, name: "Parent" }, token: null };
jest.mock("@/lib/store/auth", () => ({
  useAuthStore: Object.assign(
    (sel: (s: typeof mockAuthState) => unknown) => sel(mockAuthState),
    { getState: () => mockAuthState },
  ),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const announcementFixture: ParentNotification = {
  id: "notif-2",
  type: "App\\Notifications\\AnnouncementNotification",
  data: {
    announcement_id: 7,
    title: "Canteen closure notice",
    message: "The canteen will be closed on Friday due to maintenance.",
    sender_name: "Maria Santos",
    sent_at: "2026-07-01T04:00:00.000000Z",
  },
  read_at: null,
  created_at: "2026-07-01T04:00:00.000000Z",
};

const paymentReminderFixture: ParentNotification = {
  id: "notif-3",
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
  created_at: "2026-07-01T04:00:00.000000Z",
};

function setupHandlers(count = 0, items: ParentNotification[] = []) {
  server.use(
    http.get(`${API}/portal/notifications/unread-count`, () =>
      HttpResponse.json({ count } satisfies { count: number }),
    ),
    http.get(`${API}/portal/notifications`, () =>
      HttpResponse.json({
        data: items,
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 20,
          total: items.length,
        },
      } satisfies NotificationListResponse),
    ),
  );
}

beforeEach(() => {
  mockToastError.mockClear();
});

describe("NotificationBell (Portal)", () => {
  it("renders bell without badge when count is 0", async () => {
    setupHandlers(0);
    render(<NotificationBell />);
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Notifications" }),
      ).toBeInTheDocument();
    });
  });

  it("renders badge when unread count > 0", async () => {
    setupHandlers(3);
    render(<NotificationBell />);
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "3 unread notifications" }),
      ).toBeInTheDocument();
    });
  });

  it("clicking bell opens the panel", async () => {
    setupHandlers(0, []);
    render(<NotificationBell />);
    await waitFor(() => screen.getByRole("button", { name: "Notifications" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Notifications" }),
    );
    await waitFor(() => {
      expect(screen.getByText("View all notifications →")).toBeInTheDocument();
    });
  });

  it("shows empty state when no notifications", async () => {
    setupHandlers(0, []);
    render(<NotificationBell />);
    await userEvent.click(
      screen.getByRole("button", { name: "Notifications" }),
    );
    await waitFor(() => {
      expect(screen.getByText("You're all caught up")).toBeInTheDocument();
    });
  });

  it("shows an error toast when deleting from the panel's list fails (F-45)", async () => {
    setupHandlers(1, [announcementFixture]);
    server.use(
      http.delete(`${API}/portal/notifications/notif-2`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    render(<NotificationBell />);
    await userEvent.click(
      await screen.findByRole("button", { name: "1 unread notifications" }),
    );
    await screen.findByRole("button", { name: "Canteen closure notice" });
    await userEvent.click(
      screen.getByRole("button", { name: "Notification actions" }),
    );
    await userEvent.click(await screen.findByText("Delete"));

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith(
        "Failed to delete notification.",
      ),
    );
  });

  it("clears the stale 'Unread' badge in the detail sheet once the notification is marked read (F-47)", async () => {
    // A mutable, server-like handler: unlike setupHandlers' static fixture,
    // this reflects the mark-read PATCH on the next GET, the way the real
    // backend does -- otherwise onSettled's refetch would clobber the
    // optimistic update with the original unread fixture and mask the fix.
    let items = [announcementFixture];
    server.use(
      http.get(`${API}/portal/notifications/unread-count`, () =>
        HttpResponse.json({
          count: items.filter((n) => n.read_at === null).length,
        } satisfies { count: number }),
      ),
      http.get(`${API}/portal/notifications`, () =>
        HttpResponse.json({
          data: items,
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 20,
            total: items.length,
          },
        } satisfies NotificationListResponse),
      ),
      http.patch(`${API}/portal/notifications/:id/read`, ({ params }) => {
        items = items.map((n) =>
          n.id === params.id
            ? { ...n, read_at: "2026-07-01T05:00:00.000000Z" }
            : n,
        );
        return HttpResponse.json({ message: "Marked as read." });
      }),
    );

    render(<NotificationBell />);
    await userEvent.click(
      await screen.findByRole("button", { name: "1 unread notifications" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Canteen closure notice" }),
    );

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("Unread")).not.toBeInTheDocument();
    });
    // Still the same open sheet, not a close/reopen.
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("shows an error toast when deleting from the detail sheet fails (F-45)", async () => {
    setupHandlers(1, [announcementFixture]);
    server.use(
      http.patch(`${API}/portal/notifications/notif-2/read`, () =>
        HttpResponse.json({ message: "Marked as read." }),
      ),
      http.delete(`${API}/portal/notifications/notif-2`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    render(<NotificationBell />);
    await userEvent.click(
      await screen.findByRole("button", { name: "1 unread notifications" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Canteen closure notice" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith(
        "Failed to delete notification.",
      ),
    );
  });

  it("shows the admin's note on a payment reminder, same as the full notifications page (F-40)", async () => {
    setupHandlers(1, [paymentReminderFixture]);
    server.use(
      http.patch(`${API}/portal/notifications/notif-3/read`, () =>
        HttpResponse.json({ message: "Marked as read." }),
      ),
    );

    render(<NotificationBell />);
    await userEvent.click(
      await screen.findByRole("button", { name: "1 unread notifications" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Payment Reminder" }),
    );

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(
      screen.getByText(
        "If you have already paid, please disregard this notification.",
      ),
    ).toBeInTheDocument();
  });
});
