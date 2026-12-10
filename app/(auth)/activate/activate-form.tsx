"use client";

import { SetPasswordForm } from "@/components/set-password-form";

export function ActivateForm() {
  return (
    <SetPasswordForm
      copy={{
        invalidLink: {
          message: "Invalid activation link.",
          href: "/login",
          label: "Back to sign in",
        },
        success: {
          heading: "All set!",
          subtext: "Your password has been set. You can now sign in.",
          body: "Your account is now activated. Welcome to Sunbites!",
        },
        tokenErrorMessage: "This activation link is invalid or has expired.",
        heading: "Set your password",
        subtext: () => "Choose a password to activate your account.",
        submitLabel: "Set Password",
        submitPendingLabel: "Setting password…",
      }}
    />
  );
}
