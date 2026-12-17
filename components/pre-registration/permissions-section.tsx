"use client";

import { useEffect, useState } from "react";

import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import { SectionCard, FieldError, FormField } from "./form-primitives";

import type { FormValues } from "./types";

interface PermissionsSectionProps {
  values: Pick<FormValues, "permissions_checked" | "signatory_name">;
  setField: <K extends keyof FormValues>(key: K, value: FormValues[K]) => void;
  fieldErrors: Record<string, string[]>;
}

export function PermissionsSection({
  values,
  setField,
  fieldErrors,
}: PermissionsSectionProps) {
  // `/pre-register` is prerendered; `new Date()` during render would print the
  // build-time date on the server and a different one on the client, causing
  // a hydration mismatch. Render it only after mount instead (F-17).
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: this value only exists on the client
    setToday(new Date().toISOString());
  }, []);

  return (
    <SectionCard title="Permissions & Acknowledgement">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={values.permissions_checked}
          onChange={(e) => setField("permissions_checked", e.target.checked)}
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
          onChange={(e) => setField("signatory_name", e.target.value)}
          placeholder="Type your full name as signature"
          aria-invalid={!!fieldErrors.signatory_name}
          className={cn(fieldErrors.signatory_name && "border-destructive")}
        />
      </FormField>

      <p className="text-xs text-muted-foreground">
        Date: {today ? formatDate(today) : null}
      </p>
    </SectionCard>
  );
}
