import { queryOptions } from "@tanstack/react-query";

import { dashboardApi } from "@/lib/api/portal";

export const dashboardKeys = {
  all: ["dashboard"] as const,
};

export const dashboardQueries = {
  get: () =>
    queryOptions({
      queryKey: dashboardKeys.all,
      queryFn: dashboardApi.get,
    }),
};
