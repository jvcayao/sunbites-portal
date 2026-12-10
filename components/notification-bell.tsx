"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { NotificationDetailSheet } from "@/components/notification-detail-sheet";
import { NotificationPanel } from "@/components/notification-panel";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useEcho } from "@/components/providers/echo-provider";
import { useDeleteNotification } from "@/hooks/use-delete-notification";
import { useLiveNotification } from "@/hooks/use-live-notification";
import {
  notificationKeys,
  notificationQueries,
} from "@/lib/queries/notifications";
import { useAuthStore } from "@/lib/store/auth";
import { cn } from "@/lib/utils";

interface Props {
  className?: string;
}

// ---------------------------------------------------------------------------
// Bell
// ---------------------------------------------------------------------------

export function NotificationBell({ className }: Props) {
  const [open, setOpen] = useState(false);
  const [selectedNotificationId, setSelectedNotificationId] = useState<
    string | null
  >(null);
  const queryClient = useQueryClient();
  const echo = useEcho();
  const parent = useAuthStore((s) => s.parent);

  const { data } = useQuery({
    ...notificationQueries.unreadCount(),
    enabled: !!parent,
  });

  const { data: listData } = useQuery(notificationQueries.list());

  const unreadCount = data?.count ?? 0;
  const selectedNotification = useLiveNotification(
    selectedNotificationId,
    listData?.data ?? [],
  );

  const deleteMutation = useDeleteNotification({
    showErrorToast: true,
    onSettled: () => setSelectedNotificationId(null),
  });

  useEffect(() => {
    if (!echo || !parent?.id) return;
    const channel = echo
      .private(`parents.${parent.id}`)
      .listen("PaymentReminderNotification", () => {
        queryClient.invalidateQueries({
          queryKey: notificationKeys.unreadCount,
        });
        queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      })
      .listen("AnnouncementNotification", () => {
        queryClient.invalidateQueries({
          queryKey: notificationKeys.unreadCount,
        });
        queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      });
    return () => {
      channel.stopListening("PaymentReminderNotification");
      channel.stopListening("AnnouncementNotification");
    };
  }, [echo, parent?.id, queryClient]);

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <button
              type="button"
              aria-label={
                unreadCount > 0
                  ? `${unreadCount} unread notifications`
                  : "Notifications"
              }
              className={cn(
                "relative flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-muted",
                className,
              )}
            />
          }
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-0.5 text-[10px] font-bold text-destructive-foreground"
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </PopoverTrigger>
        <PopoverContent className="w-[380px] p-0">
          <NotificationPanel
            onClose={() => setOpen(false)}
            onItemSelect={(id) => {
              setSelectedNotificationId(id);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>

      <NotificationDetailSheet
        notification={selectedNotification}
        onClose={() => setSelectedNotificationId(null)}
        onDelete={(id) => deleteMutation.mutate(id)}
        isDeleting={
          deleteMutation.isPending &&
          deleteMutation.variables === selectedNotification?.id
        }
        showNote
      />
    </>
  );
}
