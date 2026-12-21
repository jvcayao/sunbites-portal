import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { notificationApi } from "@/lib/api/notifications";
import { notificationKeys } from "@/lib/queries/notifications";

interface UseMarkAllNotificationsReadOptions {
  showSuccessToast?: boolean;
}

/** Marks every parent notification read. */
export function useMarkAllNotificationsRead({
  showSuccessToast,
}: UseMarkAllNotificationsReadOptions = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      queryClient.invalidateQueries({
        queryKey: notificationKeys.unreadCount,
      });
      if (showSuccessToast) {
        toast.success("All notifications marked as read.");
      }
    },
  });
}
