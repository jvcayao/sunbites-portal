"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { studentKeys, studentQueries } from "@/lib/queries/students";
import { useSyncSubscriptionFlag } from "@/hooks/use-sync-subscription-flag";
import { cn } from "@/lib/utils";

import { StudentHeader } from "./student-header";
import { ProfileTab } from "./profile-tab";
import { WalletTab } from "./wallet-tab";
import { OrderHistoryTab } from "./order-history-tab";
import { PaymentHistoryTab } from "./payment-history-tab";

type TabId = "profile" | "wallet" | "order-history" | "payment";

const BASE_TABS: { id: TabId; label: string }[] = [
  { id: "profile", label: "Profile" },
  { id: "wallet", label: "Wallet" },
  { id: "order-history", label: "Order History" },
];

interface StudentDetailShellProps {
  studentId: number;
}

function HeaderSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-3">
      <div className="flex items-start gap-5">
        <Skeleton className="h-20 w-20 rounded-full shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-32" />
          <div className="flex gap-2">
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-5 w-28 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function StudentDetailShell({ studentId }: StudentDetailShellProps) {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const initialTab = (searchParams.get("tab") as TabId | null) ?? "profile";
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);

  const { data: studentsData, isLoading } = useQuery(studentQueries.list());

  useSyncSubscriptionFlag(studentsData?.data);

  const student = studentsData?.data.find((s) => s.id === studentId);
  const isSubscription = student?.student_type === "subscription";

  const tabs = isSubscription
    ? [...BASE_TABS, { id: "payment" as TabId, label: "Payment" }]
    : BASE_TABS;

  const effectiveTab: TabId =
    activeTab === "payment" && !isSubscription ? "profile" : activeTab;

  function handlePhotoUploaded() {
    queryClient.invalidateQueries({ queryKey: studentKeys.all });
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        href="/students"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        Students
      </Link>

      {/* Student header */}
      {isLoading ? (
        <HeaderSkeleton />
      ) : student ? (
        <StudentHeader
          student={student}
          onPhotoUploaded={handlePhotoUploaded}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Student not found.</p>
      )}

      {/* Tab bar */}
      {student && (
        <>
          <div className="border-b border-border">
            <div
              className="-mb-px flex gap-4"
              role="tablist"
              aria-label="Student tabs"
            >
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  onClick={() => setActiveTab(tab.id)}
                  aria-selected={effectiveTab === tab.id}
                  className={cn(
                    "border-b-2 pb-3 text-sm font-medium transition-colors",
                    effectiveTab === tab.id
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tab content */}
          {effectiveTab === "profile" && <ProfileTab student={student} />}
          {effectiveTab === "wallet" && <WalletTab studentId={studentId} />}
          {effectiveTab === "order-history" && (
            <OrderHistoryTab studentId={studentId} />
          )}
          {effectiveTab === "payment" && isSubscription && (
            <PaymentHistoryTab studentId={studentId} />
          )}
        </>
      )}
    </div>
  );
}
