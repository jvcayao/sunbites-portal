"use client";

import { SetPasswordForm } from "@/components/set-password-form";

export function ResetPasswordForm() {
  return (
    <SetPasswordForm
      copy={{
        invalidLink: {
          message: "Invalid reset link.",
          href: "/forgot-password",
          label: "Request a new reset link",
        },
        success: {
          heading: "Password updated!",
          subtext: "Your password has been reset successfully.",
          body: "You can now sign in with your new password.",
        },
        tokenErrorMessage: "This reset link is invalid or has expired.",
        tokenErrorLink: {
          href: "/forgot-password",
          label: "Request a new link.",
        },
        heading: "Reset your password",
        subtext: (email) => (
          <>
            Enter a new password for{" "}
            <span className="font-medium text-foreground">{email}</span>.
          </>
        ),
        submitLabel: "Reset Password",
        submitPendingLabel: "Saving…",
      }}
    />
  );
}
