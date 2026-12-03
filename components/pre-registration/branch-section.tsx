"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { SectionCard, FieldError } from "./form-primitives";

import type { FormValues } from "./types";
import type { Branch } from "@/types/pre-registration";

interface BranchSectionProps {
  branches: Branch[];
  branchesLoading: boolean;
  values: Pick<FormValues, "branch_id">;
  setField: <K extends keyof FormValues>(key: K, value: FormValues[K]) => void;
  fieldErrors: Record<string, string[]>;
}

export function BranchSection({
  branches,
  branchesLoading,
  values,
  setField,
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
              onClick={() => setField("branch_id", branch.id)}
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
