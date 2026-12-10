import { useEffect } from "react";

import { useAuthStore } from "@/lib/store/auth";

import type { StudentSummary } from "@/types/portal";

/** Keeps parent.has_subscription_student accurate after staff enrollment changes. */
export function useSyncSubscriptionFlag(
  students: StudentSummary[] | undefined,
): void {
  const updateParent = useAuthStore((s) => s.updateParent);
  const parent = useAuthStore((s) => s.parent);

  useEffect(() => {
    if (!students || !parent) return;
    const hasSubscription = students.some(
      (s) => s.student_type === "subscription",
    );
    if (parent.has_subscription_student !== hasSubscription) {
      updateParent({ ...parent, has_subscription_student: hasSubscription });
    }
  }, [students, parent, updateParent]);
}
