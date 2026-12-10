import { queryOptions } from "@tanstack/react-query";

import { profileApi } from "@/lib/api/portal";

export const profileKeys = {
  all: ["profile"] as const,
};

export const profileQueries = {
  get: () =>
    queryOptions({
      queryKey: profileKeys.all,
      queryFn: profileApi.get,
    }),
};
