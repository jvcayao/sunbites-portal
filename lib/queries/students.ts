import { queryOptions, skipToken } from "@tanstack/react-query";

import { getDateRange, type DateRangeFilter } from "@/lib/date-range";
import { studentsApi } from "@/lib/api/portal";

export type WalletTypeFilter = "all" | "deposit" | "withdraw";
export type ActivityMethodFilter = "all" | "cash" | "wallet";
export type TimeFilter = "all" | DateRangeFilter;

export const studentKeys = {
  all: ["students"] as const,

  wallet: (
    id: number,
    typeFilter: WalletTypeFilter,
    timeFilter: TimeFilter,
    page: number,
  ) => ["student-wallet", id, typeFilter, timeFilter, page] as const,
  /** 2-element prefix of wallet() -- student only, no filters/page. */
  walletByStudent: (id: number) => ["student-wallet", id] as const,

  activity: (
    id: number,
    methodFilter: ActivityMethodFilter,
    timeFilter: TimeFilter,
    page: number,
    perPage: number,
  ) =>
    ["student-activity", id, methodFilter, timeFilter, page, perPage] as const,

  paymentHistory: (id: number) => ["payment-history", id] as const,

  spendingSummary: (id: number | undefined) =>
    ["spending-summary", id] as const,
};

export const studentQueries = {
  list: () =>
    queryOptions({
      queryKey: studentKeys.all,
      queryFn: studentsApi.list,
    }),
  wallet: (
    id: number,
    typeFilter: WalletTypeFilter,
    timeFilter: TimeFilter,
    page: number,
  ) =>
    queryOptions({
      queryKey: studentKeys.wallet(id, typeFilter, timeFilter, page),
      queryFn: () => {
        const typeParam = typeFilter === "all" ? undefined : typeFilter;
        const dateRange =
          timeFilter === "all" ? undefined : getDateRange(timeFilter);
        return studentsApi.wallet(id, {
          page,
          type: typeParam,
          from: dateRange?.from,
          to: dateRange?.to,
        });
      },
    }),
  activity: (
    id: number,
    methodFilter: ActivityMethodFilter,
    timeFilter: TimeFilter,
    page: number,
    perPage: number,
  ) =>
    queryOptions({
      queryKey: studentKeys.activity(
        id,
        methodFilter,
        timeFilter,
        page,
        perPage,
      ),
      queryFn: () => {
        const methodParam = methodFilter === "all" ? undefined : methodFilter;
        const dateRange =
          timeFilter === "all" ? undefined : getDateRange(timeFilter);
        return studentsApi.activity(id, {
          page,
          per_page: perPage,
          payment_method: methodParam,
          from: dateRange?.from,
          to: dateRange?.to,
        });
      },
    }),
  paymentHistory: (id: number) =>
    queryOptions({
      queryKey: studentKeys.paymentHistory(id),
      queryFn: () => studentsApi.paymentHistory(id),
    }),
  spendingSummary: (id: number | undefined) =>
    queryOptions({
      queryKey: studentKeys.spendingSummary(id),
      queryFn:
        id === undefined ? skipToken : () => studentsApi.spendingSummary(id),
    }),
};
