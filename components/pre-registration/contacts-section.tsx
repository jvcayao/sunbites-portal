"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import {
  SectionCard,
  FieldError,
  FormField,
  SELECT_CLASSES,
} from "./pre-registration-form";

import type { ContactField, FormValues } from "./pre-registration-form";

const RELATIONSHIPS = [
  "Mother",
  "Father",
  "Guardian",
  "Grandparent",
  "Sibling",
  "Other",
];

interface ContactsSectionProps {
  values: Pick<FormValues, "contacts">;
  fieldErrors: Record<string, string[]>;
  setContact: (
    index: number,
    field: keyof ContactField,
    value: string | boolean,
  ) => void;
  addContact: () => void;
  removeContact: (index: number) => void;
}

export function ContactsSection({
  values,
  fieldErrors,
  setContact,
  addContact,
  removeContact,
}: ContactsSectionProps) {
  return (
    <SectionCard title="Parent / Guardian Contacts">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          At least one contact required (up to 3).
        </p>
        {values.contacts.length < 3 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addContact}
          >
            + Add Contact
          </Button>
        )}
      </div>
      <FieldError message={fieldErrors.contacts?.[0]} />

      <div className="space-y-4">
        {values.contacts.map((contact, idx) => (
          <div
            key={idx}
            className="rounded-lg border border-border bg-muted/30 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Contact {idx + 1}
                {idx === 0 && " — Primary"}
              </p>
              {idx > 0 && (
                <button
                  type="button"
                  onClick={() => removeContact(idx)}
                  className="text-xs text-destructive hover:underline"
                >
                  Remove
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField
                label="Full Name"
                htmlFor={`contact_${idx}_full_name`}
                required
                error={fieldErrors[`contacts.${idx}.full_name`]?.[0]}
              >
                <Input
                  id={`contact_${idx}_full_name`}
                  value={contact.full_name}
                  onChange={(e) => setContact(idx, "full_name", e.target.value)}
                  aria-invalid={!!fieldErrors[`contacts.${idx}.full_name`]}
                  className={cn(
                    fieldErrors[`contacts.${idx}.full_name`] &&
                      "border-destructive",
                  )}
                />
              </FormField>

              <FormField
                label="Relationship"
                htmlFor={`contact_${idx}_relationship`}
                required
                error={fieldErrors[`contacts.${idx}.relationship`]?.[0]}
              >
                <select
                  id={`contact_${idx}_relationship`}
                  value={contact.relationship}
                  onChange={(e) =>
                    setContact(idx, "relationship", e.target.value)
                  }
                  className={cn(
                    SELECT_CLASSES,
                    fieldErrors[`contacts.${idx}.relationship`] &&
                      "border-destructive",
                  )}
                >
                  <option value="">Select relationship…</option>
                  {RELATIONSHIPS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField
                label="Phone"
                htmlFor={`contact_${idx}_phone`}
                required
                error={fieldErrors[`contacts.${idx}.phone`]?.[0]}
              >
                <Input
                  id={`contact_${idx}_phone`}
                  type="tel"
                  value={contact.phone}
                  onChange={(e) => setContact(idx, "phone", e.target.value)}
                  placeholder="09171234567"
                  aria-invalid={!!fieldErrors[`contacts.${idx}.phone`]}
                  className={cn(
                    fieldErrors[`contacts.${idx}.phone`] &&
                      "border-destructive",
                  )}
                />
              </FormField>

              <FormField
                label="Email (For Parent's Portal access)"
                htmlFor={`contact_${idx}_email`}
                error={undefined}
              >
                <Input
                  id={`contact_${idx}_email`}
                  type="email"
                  value={contact.email}
                  onChange={(e) => setContact(idx, "email", e.target.value)}
                  placeholder="parent@example.com"
                />
              </FormField>
            </div>

            <FormField
              label="Address"
              htmlFor={`contact_${idx}_address`}
              required
              error={fieldErrors[`contacts.${idx}.address`]?.[0]}
            >
              <Input
                id={`contact_${idx}_address`}
                value={contact.address}
                onChange={(e) => setContact(idx, "address", e.target.value)}
                placeholder="Full home address"
                aria-invalid={!!fieldErrors[`contacts.${idx}.address`]}
                className={cn(
                  fieldErrors[`contacts.${idx}.address`] &&
                    "border-destructive",
                )}
              />
            </FormField>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}
