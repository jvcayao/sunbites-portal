"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { NotificationDetailSheet } from "@/components/notification-detail-sheet";
import { NotificationPanel } from "@/components/notification-panel";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useEcho } from "@/components/providers/echo-provider";
import { notificationApi } from "@/lib/api/notifications";
import { useAuthStore } from "@/lib/store/auth";
import { cn } from "@/lib/utils";

import type {
  NotificationListResponse,
  ParentNotification,
} from "@/types/notification";

interface Props {
  className?: string;
}

// ---------------------------------------------------------------------------
// Bell
// ---------------------------------------------------------------------------

export function NotificationBell({ className }: Props) {
  const [open, setOpen] = useState(false);
  const [selectedNotification, setSelectedNotification] =
    useState<ParentNotification | null>(null);
  const queryClient = useQueryClient();
  const echo = useEcho();
  const parent = useAuthStore((s) => s.parent);

  const { data } = useQuery({
    queryKey: ["unread-count"],
    queryFn: () => notificationApi.unreadCount(),
    enabled: !!parent,
  });

  const unreadCount = data?.count ?? 0;

  function invalidateAll() {
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    queryClient.invalidateQueries({ queryKey: ["unread-count"] });
  }

  const deleteMutation = useMutation({
    mutationFn: (id: string) => notificationApi.destroy(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["notifications"] });
      const prev = queryClient.getQueryData(["notifications"]) as
        NotificationListResponse | undefined;
      queryClient.setQueryData(
        ["notifications"],
        (old: NotificationListResponse | undefined) => ({
          ...old,
          data: old?.data?.filter((n: ParentNotification) => n.id !== id),
        }),
      );
      return { prev };
    },
    onError: (
      _err: unknown,
      _id: string,
      ctx: { prev: NotificationListResponse | undefined } | undefined,
    ) => {
      if (ctx?.prev) queryClient.setQueryData(["notifications"], ctx.prev);
    },
    onSettled: () => {
      invalidateAll();
      setSelectedNotification(null);
    },
  });

  useEffect(() => {
    if (!echo || !parent) return;
    const channel = echo
      .private(`parents.${parent.id}`)
      .listen("PaymentReminderNotification", () => {
        queryClient.invalidateQueries({ queryKey: ["unread-count"] });
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
      })
      .listen("AnnouncementNotification", () => {
        queryClient.invalidateQueries({ queryKey: ["unread-count"] });
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
      });
    return () => {
      channel.stopListening("PaymentReminderNotification");
      channel.stopListening("AnnouncementNotification");
    };
  }, [echo, parent, queryClient]);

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
            onItemSelect={(n) => {
              setSelectedNotification(n);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>

      <NotificationDetailSheet
        notification={selectedNotification}
        onClose={() => setSelectedNotification(null)}
        onDelete={(id) => deleteMutation.mutate(id)}
        isDeleting={
          deleteMutation.isPending &&
          deleteMutation.variables === selectedNotification?.id
        }
      />
    </>
  );
}
