"use client";

import { useRouter } from "next/navigation";
import { CreditCard, ExternalLink, Trash2 } from "lucide-react";

import {
  getNotificationPreview,
  getNotificationTitle,
  TYPE_CONFIG,
} from "@/components/notification-item";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

import type { ParentNotification } from "@/types/notification";

interface DetailSheetProps {
  notification: ParentNotification | null;
  onClose: () => void;
  onDelete: (id: string) => void;
  isDeleting: boolean;
  /**
   * The full notifications page shows a payment reminder's optional admin
   * note; the bell's quick-view sheet didn't before this merge. Kept as an
   * explicit flag (rather than always-on or always-off) so this merge
   * changes neither caller's output -- see F-40, which will decide whether
   * the bell should show it too.
   */
  showNote?: boolean;
}

export function NotificationDetailSheet({
  notification,
  onClose,
  onDelete,
  isDeleting,
  showNote,
}: DetailSheetProps) {
  const router = useRouter();

  const isPayment =
    notification?.type === "App\\Notifications\\PaymentReminderNotification";
  const isAnnouncement =
    notification?.type === "App\\Notifications\\AnnouncementNotification";

  return (
    <Sheet open={notification !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto">
        {notification && (
          <div className="px-2 pb-6 space-y-6">
            <SheetHeader>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={cn(
                    "text-[11px] font-bold px-2.5 py-0.5 rounded-full border",
                    TYPE_CONFIG[notification.type].badgeBg,
                    TYPE_CONFIG[notification.type].badgeText,
                    TYPE_CONFIG[notification.type].badgeBorder,
                  )}
                >
                  {TYPE_CONFIG[notification.type].label}
                </span>
                {notification.read_at === null && (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border bg-primary/10 text-primary border-primary/30">
                    Unread
                  </span>
                )}
              </div>
              <SheetTitle className="text-left">
                {getNotificationTitle(notification)}
              </SheetTitle>
              <SheetDescription className="text-left">
                {new Date(notification.created_at).toLocaleDateString("en-PH", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </SheetDescription>
            </SheetHeader>

            {/* Content */}
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              {isPayment ? (
                <>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                    Payment Details
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Period</span>
                      <span className="font-medium capitalize">
                        {notification.data.school_month}{" "}
                        {notification.data.school_year}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Due date</span>
                      <span className="font-medium">
                        {new Date(
                          notification.data.due_date,
                        ).toLocaleDateString("en-PH", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                    {notification.data.students.length > 0 && (
                      <div className="mt-3 space-y-1 border-t border-border pt-3">
                        {notification.data.students.map((s, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between text-sm"
                          >
                            <span className="text-foreground">
                              {s.full_name}
                            </span>
                            <span className="font-semibold text-foreground">
                              ₱{(s.amount ?? 0).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center justify-between border-t border-border pt-2 mt-2">
                      <span className="text-sm font-semibold">Total</span>
                      <span className="text-base font-bold text-foreground">
                        ₱
                        {(notification.data.total_amount ?? 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  {showNote && notification.data.note && (
                    <p className="mt-3 text-xs italic text-muted-foreground">
                      {notification.data.note}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                    Message
                  </p>
                  <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                    {isAnnouncement
                      ? notification.data.message
                      : getNotificationPreview(notification)}
                  </p>
                  {isAnnouncement && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      From: {notification.data.sender_name}
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Actions */}
            <div className="flex justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onDelete(notification.id)}
                disabled={isDeleting}
                className="text-destructive border-destructive/40 hover:bg-destructive/10"
              >
                <Trash2 className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                {isDeleting ? "Deleting…" : "Delete"}
              </Button>
              {isPayment && (
                <Button
                  size="sm"
                  onClick={() => {
                    onClose();
                    const firstWithId = notification.data.students.find(
                      (s) => s.id != null,
                    );
                    router.push(
                      firstWithId
                        ? `/students/${firstWithId.id}?tab=payment`
                        : "/students",
                    );
                  }}
                >
                  <CreditCard
                    className="h-3.5 w-3.5 mr-1.5"
                    aria-hidden="true"
                  />
                  View Payments
                </Button>
              )}
              {isAnnouncement && (
                <Button variant="outline" size="sm" onClick={onClose}>
                  <ExternalLink
                    className="h-3.5 w-3.5 mr-1.5"
                    aria-hidden="true"
                  />
                  Close
                </Button>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
