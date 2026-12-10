import { queryOptions } from "@tanstack/react-query";

import { mealPlanApi } from "@/lib/api/portal";

export const mealPlanKeys = {
  week: (month: string, week: number) =>
    ["portal-meal-plan", month, week] as const,
};

export const mealPlanQueries = {
  week: (month: string, week: number) =>
    queryOptions({
      queryKey: mealPlanKeys.week(month, week),
      queryFn: () => mealPlanApi.get(month, week),
    }),
};
