"use client";

import type { Dispatch, SetStateAction } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { SectionCard, FieldError } from "./pre-registration-form";

import type { FormValues } from "./pre-registration-form";
import type { Branch } from "@/types/pre-registration";

interface BranchSectionProps {
  branches: Branch[];
  branchesLoading: boolean;
  values: Pick<FormValues, "branch_id">;
  setValues: Dispatch<SetStateAction<FormValues>>;
  fieldErrors: Record<string, string[]>;
}

export function BranchSection({
  branches,
  branchesLoading,
  values,
  setValues,
  fieldErrors,
}: BranchSectionProps) {
  return (
    <SectionCard title="Branch">
      {branchesLoading ? (
        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {branches.map((branch) => (
            <button
              key={branch.id}
              type="button"
              onClick={() => setValues((v) => ({ ...v, branch_id: branch.id }))}
              className={cn(
                "rounded-lg border p-3 text-left text-sm transition-colors",
                values.branch_id === branch.id
                  ? "border-primary bg-primary/5 font-semibold text-primary"
                  : "border-border hover:bg-muted/40",
              )}
            >
              {branch.name}
            </button>
          ))}
        </div>
      )}
      <FieldError message={fieldErrors.branch_id?.[0]} />
    </SectionCard>
  );
}
