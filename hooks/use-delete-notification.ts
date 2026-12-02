import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { notificationApi } from "@/lib/api/notifications";
import { notificationKeys } from "@/lib/queries/notifications";

import type { QueryKey } from "@tanstack/react-query";
import type {
  NotificationListResponse,
  ParentNotification,
} from "@/types/notification";

interface UseDeleteNotificationOptions {
  invalidateKeys: QueryKey[];
  /** notifications-screen.tsx only -- bell/panel fail silently, same as POS's F-44. */
  showErrorToast?: boolean;
  onSettled?: () => void;
}

/** Deletes a parent notification, with an optimistic update of the list cache. */
export function useDeleteNotification({
  invalidateKeys,
  showErrorToast,
  onSettled,
}: UseDeleteNotificationOptions) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationApi.destroy(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const prev = queryClient.getQueryData(notificationKeys.all) as
        NotificationListResponse | undefined;
      queryClient.setQueryData(
        notificationKeys.all,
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
      if (ctx?.prev) queryClient.setQueryData(notificationKeys.all, ctx.prev);
      if (showErrorToast) {
        toast.error("Failed to delete notification.");
      }
    },
    onSettled: () => {
      invalidateKeys.forEach((key) =>
        queryClient.invalidateQueries({ queryKey: key }),
      );
      onSettled?.();
    },
  });
}
