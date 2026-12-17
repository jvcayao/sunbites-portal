import { useState } from "react";

import type { ParentNotification } from "@/types/notification";

/**
 * Looks up `id` in `notifications` each render instead of keeping a stale
 * full copy around (F-47), while still showing a notification that an
 * in-flight optimistic delete has briefly removed from the live list — the
 * caller's own pending/onSettled handling is what actually closes it.
 */
export function useLiveNotification(
  id: string | null,
  notifications: ParentNotification[],
): ParentNotification | null {
  const live =
    id === null ? null : (notifications.find((n) => n.id === id) ?? null);

  const [cache, setCache] = useState<{
    id: string | null;
    value: ParentNotification | null;
  }>({ id, value: live });

  if (cache.id !== id) {
    setCache({ id, value: live });
    return live;
  }
  if (live && live !== cache.value) {
    setCache({ id, value: live });
    return live;
  }

  return id === null ? null : (live ?? cache.value);
}
