import { queryOptions } from "@tanstack/react-query";

import { notificationApi } from "@/lib/api/notifications";

export const notificationKeys = {
  all: ["notifications"] as const,
  unreadCount: ["unread-count"] as const,
};

export const notificationQueries = {
  list: () =>
    queryOptions({
      queryKey: notificationKeys.all,
      queryFn: () => notificationApi.list(),
    }),
  unreadCount: () =>
    queryOptions({
      queryKey: notificationKeys.unreadCount,
      queryFn: () => notificationApi.unreadCount(),
    }),
};
