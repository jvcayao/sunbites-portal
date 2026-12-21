import { render, screen } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import { NotificationItem } from "./notification-item";

const announcementUnread = {
  id: "1",
  type: "App\\Notifications\\AnnouncementNotification" as const,
  data: {
    announcement_id: 10,
    title: "Holiday Notice",
    message: "School is closed on June 20.",
    sender_name: "Admin",
    sent_at: "2026-06-13T10:00:00Z",
  },
  read_at: null,
  created_at: "2026-06-13T10:00:00Z",
};

const paymentReminderUnread = {
  id: "2",
  type: "App\\Notifications\\PaymentReminderNotification" as const,
  data: {
    school_month: "June",
    school_year: 2026,
    due_date: "2026-06-30",
    students: [{ full_name: "Juan dela Cruz", amount: 1500 }],
    total_amount: 1500,
  },
  read_at: null,
  created_at: "2026-06-13T08:00:00Z",
};

const noop = jest.fn();

describe("NotificationItem (Portal)", () => {
  beforeEach(() => jest.clearAllMocks());

  it("renders unread announcement with bold title", () => {
    render(
      <NotificationItem
        notification={announcementUnread}
        onMarkRead={noop}
        onDelete={noop}
        isMarkingRead={false}
        isDeleting={false}
        onCardClick={noop}
      />,
    );
    expect(screen.getByText("Holiday Notice")).toHaveClass("font-semibold");
  });

  it("clicking an announcement calls onCardClick", async () => {
    const onCardClick = jest.fn();
    render(
      <NotificationItem
        notification={announcementUnread}
        onMarkRead={noop}
        onDelete={noop}
        isMarkingRead={false}
        isDeleting={false}
        onCardClick={onCardClick}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: /holiday notice/i }),
    );
    expect(onCardClick).toHaveBeenCalledTimes(1);
  });

  it("clicking a payment reminder calls onCardClick", async () => {
    const onCardClick = jest.fn();
    render(
      <NotificationItem
        notification={paymentReminderUnread}
        onMarkRead={noop}
        onDelete={noop}
        isMarkingRead={false}
        isDeleting={false}
        onCardClick={onCardClick}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: /payment reminder/i }),
    );
    expect(onCardClick).toHaveBeenCalledTimes(1);
  });
});
