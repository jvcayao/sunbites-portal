"use client";

import { useEffect, useState } from "react";
import { useGoogleReCaptcha } from "react-google-recaptcha-v3";
import { AlertCircle, CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { preRegistrationApi } from "@/lib/api/pre-registration";
import {
  preRegistrationSchema,
  type PreRegistrationFormData,
} from "@/lib/validation/pre-registration";

import { BranchSection } from "./branch-section";
import { EnrollmentTypeSection } from "./enrollment-type-section";
import { StudentInfoSection } from "./student-info-section";
import { SubscriptionPeriodSection } from "./subscription-period-section";
import { ContactsSection } from "./contacts-section";
import { PermissionsSection } from "./permissions-section";

import type { Branch } from "@/types/pre-registration";
import type { ApiError } from "@/types/auth";
import type { ContactField, FormValues } from "./types";

const DEFAULT_CONTACT: ContactField = {
  full_name: "",
  relationship: "",
  phone: "",
  address: "",
  email: "",
  is_primary: false,
};

const INITIAL_VALUES: FormValues = {
  branch_id: null,
  first_name: "",
  last_name: "",
  student_number: "",
  grade_level: "",
  section: "",
  birthday: "",
  enrollment_type: "non_subscription",
  allergies: "",
  notes: "",
  subscription_start_month: "",
  subscription_start_year: null,
  subscription_end_month: "",
  subscription_end_year: null,
  signatory_name: "",
  permissions_checked: false,
  contacts: [{ ...DEFAULT_CONTACT, is_primary: true }],
};

export function PreRegistrationForm() {
  const { executeRecaptcha } = useGoogleReCaptcha();

  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchesLoading, setBranchesLoading] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);

  // Honeypot — filled by bots, must stay empty
  const [honeypot, setHoneypot] = useState("");

  useEffect(() => {
    preRegistrationApi
      .branches()
      .then((res) => setBranches(res.data))
      .catch(() => setBranches([]))
      .finally(() => setBranchesLoading(false));
  }, []);

  function setField<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  function setContact(
    index: number,
    field: keyof ContactField,
    value: string | boolean,
  ) {
    setValues((v) => {
      const contacts = [...v.contacts];
      contacts[index] = { ...contacts[index], [field]: value };
      return { ...v, contacts };
    });
  }

  function addContact() {
    setValues((v) => ({
      ...v,
      contacts: [...v.contacts, { ...DEFAULT_CONTACT }],
    }));
  }

  function removeContact(index: number) {
    setValues((v) => ({
      ...v,
      contacts: v.contacts.filter((_, i) => i !== index),
    }));
    // Errors are keyed by index; removing a contact shifts every later
    // contact's index down, so a stale per-index key would land on whichever
    // contact slides into its old slot (F-48).
    setFieldErrors((errors) => {
      const next: Record<string, string[]> = {};
      for (const [key, value] of Object.entries(errors)) {
        if (!key.startsWith("contacts.")) next[key] = value;
      }
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    setFieldErrors({});

    if (!executeRecaptcha) {
      setServerError("reCAPTCHA not ready. Please wait and try again.");
      return;
    }

    const schemaData: Partial<PreRegistrationFormData> = {
      branch_id: values.branch_id ?? 0,
      first_name: values.first_name,
      last_name: values.last_name,
      student_number: values.student_number || undefined,
      grade_level: values.grade_level,
      section: values.section || undefined,
      birthday: values.birthday,
      enrollment_type: values.enrollment_type,
      allergies: values.allergies || undefined,
      notes: values.notes || undefined,
      signatory_name: values.signatory_name,
      acknowledged_at: new Date().toISOString(),
      contacts: values.contacts.map((c) => ({
        full_name: c.full_name,
        relationship: c.relationship,
        phone: c.phone,
        address: c.address,
        email: c.email || undefined,
        is_primary: c.is_primary,
      })),
    };

    if (values.enrollment_type === "subscription") {
      schemaData.subscription_start_month = (values.subscription_start_month ||
        undefined) as typeof schemaData.subscription_start_month;
      schemaData.subscription_start_year =
        values.subscription_start_year ?? undefined;
      schemaData.subscription_end_month = (values.subscription_end_month ||
        undefined) as typeof schemaData.subscription_end_month;
      schemaData.subscription_end_year =
        values.subscription_end_year ?? undefined;
    }

    const result = preRegistrationSchema.safeParse(schemaData);
    if (!result.success) {
      const errors: Record<string, string[]> = {};
      result.error.issues.forEach((issue) => {
        const path = issue.path.join(".");
        if (!path) return;
        errors[path] = [...(errors[path] ?? []), issue.message];
      });
      setFieldErrors(errors);
      return;
    }

    if (!values.permissions_checked) {
      setFieldErrors({
        permissions_checked: ["You must accept the terms before submitting."],
      });
      return;
    }

    setSubmitting(true);
    try {
      const token = await executeRecaptcha("pre_registration");

      await preRegistrationApi.submit({
        ...result.data,
        recaptcha_token: token,
        website: honeypot,
        student_number: result.data.student_number || undefined,
        section: result.data.section || undefined,
        allergies: result.data.allergies || undefined,
        notes: result.data.notes || undefined,
      });

      setSubmitted(true);
    } catch (err) {
      const apiError = err as ApiError;
      setServerError(
        apiError.message ?? "Something went wrong. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ---------------------------------------------------------------------------
  // Success state
  // ---------------------------------------------------------------------------

  if (submitted) {
    return (
      <div className="border border-green-300 bg-green-50 rounded-xl p-8 text-center space-y-4">
        <CheckCircle2
          className="mx-auto text-green-500"
          size={48}
          aria-hidden="true"
        />
        <h2 className="text-xl font-bold text-green-800">
          Pre-Registration Received!
        </h2>
        <p className="text-green-700 text-sm">
          We&apos;ve received your pre-registration. Our canteen staff will
          review it and reach out to you soon. Check your email for a
          confirmation message.
        </p>
        <Button
          variant="outline"
          className="mt-2"
          onClick={() => {
            setSubmitted(false);
            setValues(INITIAL_VALUES);
          }}
        >
          Submit another pre-registration
        </Button>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Form
  // ---------------------------------------------------------------------------

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {/* Honeypot — must stay visually hidden, NOT display:none */}
      <div
        style={{ position: "absolute", top: "-9999px", left: "-9999px" }}
        aria-hidden="true"
      >
        <label htmlFor="website">Website</label>
        <input
          id="website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      {serverError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          {serverError}
        </div>
      )}

      {/* Section 1: Branch */}
      <BranchSection
        branches={branches}
        branchesLoading={branchesLoading}
        values={{ branch_id: values.branch_id }}
        setField={setField}
        fieldErrors={fieldErrors}
      />

      {/* Section 2: Enrollment Type */}
      <EnrollmentTypeSection
        values={{ enrollment_type: values.enrollment_type }}
        setField={setField}
        fieldErrors={fieldErrors}
      />

      {/* Section 3: Student Information */}
      <StudentInfoSection
        values={{
          first_name: values.first_name,
          last_name: values.last_name,
          grade_level: values.grade_level,
          section: values.section,
          birthday: values.birthday,
          student_number: values.student_number,
          allergies: values.allergies,
          notes: values.notes,
        }}
        setField={setField}
        fieldErrors={fieldErrors}
      />

      {/* Section 4: Subscription Period (conditional) */}
      <SubscriptionPeriodSection
        values={{
          enrollment_type: values.enrollment_type,
          subscription_start_month: values.subscription_start_month,
          subscription_start_year: values.subscription_start_year,
          subscription_end_month: values.subscription_end_month,
          subscription_end_year: values.subscription_end_year,
        }}
        setField={setField}
        fieldErrors={fieldErrors}
      />

      {/* Section 5: Parent/Guardian Contacts */}
      <ContactsSection
        values={{ contacts: values.contacts }}
        fieldErrors={fieldErrors}
        setContact={setContact}
        addContact={addContact}
        removeContact={removeContact}
      />

      {/* Section 6: Permissions & Acknowledgement */}
      <PermissionsSection
        values={{
          permissions_checked: values.permissions_checked,
          signatory_name: values.signatory_name,
        }}
        setField={setField}
        fieldErrors={fieldErrors}
      />

      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? "Submitting…" : "Submit Pre-Registration"}
      </Button>
    </form>
  );
}
