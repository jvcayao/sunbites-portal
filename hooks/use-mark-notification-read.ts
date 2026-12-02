import { useMutation, useQueryClient } from "@tanstack/react-query";

import { notificationApi } from "@/lib/api/notifications";
import { notificationKeys } from "@/lib/queries/notifications";

import type { QueryKey } from "@tanstack/react-query";
import type {
  NotificationListResponse,
  ParentNotification,
} from "@/types/notification";

/** Marks a parent notification read, with an optimistic update of the list cache. */
export function useMarkNotificationRead(invalidateKeys: QueryKey[]) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const prev = queryClient.getQueryData(notificationKeys.all) as
        NotificationListResponse | undefined;
      queryClient.setQueryData(
        notificationKeys.all,
        (old: NotificationListResponse | undefined) => ({
          ...old,
          data: old?.data?.map((n: ParentNotification) =>
            n.id === id ? { ...n, read_at: new Date().toISOString() } : n,
          ),
        }),
      );
      return { prev };
    },
    onError: (
      _err: unknown,
      _id: string,
      ctx: { prev: NotificationListResponse | undefined } | undefined,
    ) => {
      if (ctx?.prev) queryClient.setQueryData(notificationKeys.all, ctx.prev);
    },
    onSettled: () => {
      invalidateKeys.forEach((key) =>
        queryClient.invalidateQueries({ queryKey: key }),
      );
    },
  });
}
