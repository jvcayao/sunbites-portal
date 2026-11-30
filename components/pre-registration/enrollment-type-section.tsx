"use client";

import type { Dispatch, SetStateAction } from "react";

import { cn } from "@/lib/utils";

import { SectionCard, FieldError } from "./pre-registration-form";

import type { FormValues } from "./pre-registration-form";

interface EnrollmentTypeSectionProps {
  values: Pick<FormValues, "enrollment_type">;
  setValues: Dispatch<SetStateAction<FormValues>>;
  fieldErrors: Record<string, string[]>;
}

export function EnrollmentTypeSection({
  values,
  setValues,
  fieldErrors,
}: EnrollmentTypeSectionProps) {
  return (
    <SectionCard title="Enrollment Type">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {[
          {
            value: "non_subscription" as const,
            label: "Non-Subscription",
            desc: "Wallet-only purchases",
          },
          {
            value: "subscription" as const,
            label: "Subscription",
            desc: "Monthly fee-based enrollment",
          },
        ].map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() =>
              setValues((v) => ({ ...v, enrollment_type: opt.value }))
            }
            className={cn(
              "rounded-lg border p-4 text-left transition-colors",
              values.enrollment_type === opt.value
                ? "border-primary bg-primary/5"
                : "border-border hover:bg-muted/40",
            )}
          >
            <p
              className={cn(
                "text-sm font-semibold",
                values.enrollment_type === opt.value
                  ? "text-primary"
                  : "text-foreground",
              )}
            >
              {opt.label}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{opt.desc}</p>
          </button>
        ))}
      </div>
      <FieldError message={fieldErrors.enrollment_type?.[0]} />
    </SectionCard>
  );
}
