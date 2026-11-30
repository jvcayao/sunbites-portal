"use client";

import type { Dispatch, SetStateAction } from "react";

import { cn } from "@/lib/utils";

import {
  SectionCard,
  FormField,
  SELECT_CLASSES,
} from "./pre-registration-form";

import type { FormValues } from "./pre-registration-form";

const SCHOOL_MONTHS = [
  { value: "june", label: "June" },
  { value: "july", label: "July" },
  { value: "august", label: "August" },
  { value: "september", label: "September" },
  { value: "october", label: "October" },
  { value: "november", label: "November" },
  { value: "december", label: "December" },
  { value: "january", label: "January" },
  { value: "february", label: "February" },
  { value: "march", label: "March" },
];

const CURRENT_YEAR = new Date().getFullYear();
const SCHOOL_YEARS = [CURRENT_YEAR, CURRENT_YEAR + 1, CURRENT_YEAR + 2];

interface SubscriptionPeriodSectionProps {
  values: Pick<
    FormValues,
    | "enrollment_type"
    | "subscription_start_month"
    | "subscription_start_year"
    | "subscription_end_month"
    | "subscription_end_year"
  >;
  setValues: Dispatch<SetStateAction<FormValues>>;
  fieldErrors: Record<string, string[]>;
}

export function SubscriptionPeriodSection({
  values,
  setValues,
  fieldErrors,
}: SubscriptionPeriodSectionProps) {
  if (values.enrollment_type !== "subscription") {
    return null;
  }

  return (
    <SectionCard title="Subscription Period">
      <p className="text-xs text-muted-foreground">
        Select the range of school months to create payment records for this
        student.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="Start Month"
          htmlFor="sub_start_month"
          required
          error={fieldErrors.subscription_start_month?.[0]}
        >
          <select
            id="sub_start_month"
            value={values.subscription_start_month}
            onChange={(e) =>
              setValues((v) => ({
                ...v,
                subscription_start_month: e.target.value,
              }))
            }
            className={cn(
              SELECT_CLASSES,
              fieldErrors.subscription_start_month && "border-destructive",
            )}
          >
            <option value="">Select month…</option>
            {SCHOOL_MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          label="Start Year"
          htmlFor="sub_start_year"
          required
          error={fieldErrors.subscription_start_year?.[0]}
        >
          <select
            id="sub_start_year"
            value={values.subscription_start_year ?? ""}
            onChange={(e) =>
              setValues((v) => ({
                ...v,
                subscription_start_year: e.target.value
                  ? Number(e.target.value)
                  : null,
              }))
            }
            className={cn(
              SELECT_CLASSES,
              fieldErrors.subscription_start_year && "border-destructive",
            )}
          >
            <option value="">Select year…</option>
            {SCHOOL_YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          label="End Month"
          htmlFor="sub_end_month"
          required
          error={fieldErrors.subscription_end_month?.[0]}
        >
          <select
            id="sub_end_month"
            value={values.subscription_end_month}
            onChange={(e) =>
              setValues((v) => ({
                ...v,
                subscription_end_month: e.target.value,
              }))
            }
            className={cn(
              SELECT_CLASSES,
              fieldErrors.subscription_end_month && "border-destructive",
            )}
          >
            <option value="">Select month…</option>
            {SCHOOL_MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          label="End Year"
          htmlFor="sub_end_year"
          required
          error={fieldErrors.subscription_end_year?.[0]}
        >
          <select
            id="sub_end_year"
            value={values.subscription_end_year ?? ""}
            onChange={(e) =>
              setValues((v) => ({
                ...v,
                subscription_end_year: e.target.value
                  ? Number(e.target.value)
                  : null,
              }))
            }
            className={cn(
              SELECT_CLASSES,
              fieldErrors.subscription_end_year && "border-destructive",
            )}
          >
            <option value="">Select year…</option>
            {SCHOOL_YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </FormField>
      </div>
    </SectionCard>
  );
}
