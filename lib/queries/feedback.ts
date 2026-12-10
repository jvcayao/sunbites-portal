import { queryOptions } from "@tanstack/react-query";

import { feedbackApi } from "@/lib/api/portal";

export const feedbackKeys = {
  all: ["feedback"] as const,
};

export const feedbackQueries = {
  list: () =>
    queryOptions({
      queryKey: feedbackKeys.all,
      queryFn: feedbackApi.list,
    }),
};
