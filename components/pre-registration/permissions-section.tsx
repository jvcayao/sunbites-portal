"use client";

import type { Dispatch, SetStateAction } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { SectionCard, FieldError, FormField } from "./pre-registration-form";

import type { FormValues } from "./pre-registration-form";

interface PermissionsSectionProps {
  values: Pick<FormValues, "permissions_checked" | "signatory_name">;
  setValues: Dispatch<SetStateAction<FormValues>>;
  fieldErrors: Record<string, string[]>;
}

export function PermissionsSection({
  values,
  setValues,
  fieldErrors,
}: PermissionsSectionProps) {
  return (
    <SectionCard title="Permissions & Acknowledgement">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={values.permissions_checked}
          onChange={(e) =>
            setValues((v) => ({
              ...v,
              permissions_checked: e.target.checked,
            }))
          }
          className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
        />
        <span className="text-sm text-foreground">
          I confirm that the information provided is accurate and I authorize
          Sunbites canteen to process this pre-registration. I understand that
          approval is subject to review.
        </span>
      </label>
      <FieldError message={fieldErrors.permissions_checked?.[0]} />

      <FormField
        label="Parent/Guardian Signature (Full Name)"
        htmlFor="signatory_name"
        required
        error={fieldErrors.signatory_name?.[0]}
      >
        <Input
          id="signatory_name"
          value={values.signatory_name}
          onChange={(e) =>
            setValues((v) => ({ ...v, signatory_name: e.target.value }))
          }
          placeholder="Type your full name as signature"
          aria-invalid={!!fieldErrors.signatory_name}
          className={cn(fieldErrors.signatory_name && "border-destructive")}
        />
      </FormField>

      <p className="text-xs text-muted-foreground">
        Date:{" "}
        {new Date().toLocaleDateString("en-PH", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })}
      </p>
    </SectionCard>
  );
}
