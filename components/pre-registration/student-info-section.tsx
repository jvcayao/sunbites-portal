"use client";

import { useEffect, useState } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import {
  SectionCard,
  FormField,
  SELECT_CLASSES,
  TEXTAREA_CLASSES,
} from "./form-primitives";

import type { FormValues } from "./types";

const GRADE_LEVELS = [
  "Nursery",
  "Kinder 1",
  "Kinder 2",
  "Grade 1",
  "Grade 2",
  "Grade 3",
  "Grade 4",
  "Grade 5",
  "Grade 6",
  "Grade 7",
  "Grade 8",
  "Grade 9",
  "Grade 10",
  "Grade 11",
  "Grade 12",
];

interface StudentInfoSectionProps {
  values: Pick<
    FormValues,
    | "first_name"
    | "last_name"
    | "grade_level"
    | "section"
    | "birthday"
    | "student_number"
    | "allergies"
    | "notes"
  >;
  setField: <K extends keyof FormValues>(key: K, value: FormValues[K]) => void;
  fieldErrors: Record<string, string[]>;
}

export function StudentInfoSection({
  values,
  setField,
  fieldErrors,
}: StudentInfoSectionProps) {
  // `/pre-register` is prerendered; `new Date()` during render would print the
  // build-time date on the server and a different one on the client, causing
  // a hydration mismatch. Apply the max only after mount instead (F-57).
  const [maxBirthday, setMaxBirthday] = useState<string | undefined>(undefined);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: this value only exists on the client
    setMaxBirthday(new Date().toISOString().split("T")[0]);
  }, []);

  return (
    <SectionCard title="Student Information">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="First Name"
          htmlFor="first_name"
          required
          error={fieldErrors.first_name?.[0]}
        >
          <Input
            id="first_name"
            value={values.first_name}
            onChange={(e) => setField("first_name", e.target.value)}
            aria-invalid={!!fieldErrors.first_name}
            className={cn(fieldErrors.first_name && "border-destructive")}
          />
        </FormField>

        <FormField
          label="Last Name"
          htmlFor="last_name"
          required
          error={fieldErrors.last_name?.[0]}
        >
          <Input
            id="last_name"
            value={values.last_name}
            onChange={(e) => setField("last_name", e.target.value)}
            aria-invalid={!!fieldErrors.last_name}
            className={cn(fieldErrors.last_name && "border-destructive")}
          />
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="Grade Level"
          htmlFor="grade_level"
          required
          error={fieldErrors.grade_level?.[0]}
        >
          <select
            id="grade_level"
            value={values.grade_level}
            onChange={(e) => setField("grade_level", e.target.value)}
            className={cn(
              SELECT_CLASSES,
              fieldErrors.grade_level && "border-destructive",
            )}
          >
            <option value="">Select grade…</option>
            {GRADE_LEVELS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          label="Section (optional)"
          htmlFor="section"
          error={undefined}
        >
          <Input
            id="section"
            value={values.section}
            onChange={(e) => setField("section", e.target.value)}
            placeholder="e.g. Sampaguita"
          />
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="Birthday"
          htmlFor="birthday"
          required
          error={fieldErrors.birthday?.[0]}
        >
          <Input
            id="birthday"
            type="date"
            value={values.birthday}
            max={maxBirthday}
            onChange={(e) => setField("birthday", e.target.value)}
            aria-invalid={!!fieldErrors.birthday}
            className={cn(fieldErrors.birthday && "border-destructive")}
          />
        </FormField>

        <FormField
          label="Student No. (optional)"
          htmlFor="student_number"
          error={undefined}
        >
          <Input
            id="student_number"
            value={values.student_number}
            onChange={(e) => setField("student_number", e.target.value)}
            placeholder="e.g. SB-2024-001"
          />
        </FormField>
      </div>

      <FormField
        label="Allergies / Dietary Restrictions (optional)"
        htmlFor="allergies"
        error={undefined}
      >
        <textarea
          id="allergies"
          value={values.allergies}
          onChange={(e) => setField("allergies", e.target.value)}
          rows={2}
          placeholder="List any known allergies or dietary restrictions"
          className={TEXTAREA_CLASSES}
        />
      </FormField>

      <FormField label="Notes (optional)" htmlFor="notes" error={undefined}>
        <textarea
          id="notes"
          value={values.notes}
          onChange={(e) => setField("notes", e.target.value)}
          rows={2}
          placeholder="Any additional information for the canteen staff"
          className={TEXTAREA_CLASSES}
        />
      </FormField>
    </SectionCard>
  );
}
