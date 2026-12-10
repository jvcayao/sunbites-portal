import { passwordSchema, profileSchema } from "./profile";

function issuesOf(result: { success: boolean; error?: { issues: unknown[] } }) {
  if (result.success) return [];
  return (
    result.error!.issues as Array<{ path: unknown[]; message: string }>
  ).map((issue) => ({ path: issue.path, message: issue.message }));
}

describe("profileSchema", () => {
  const base = { first_name: "Maria", last_name: "Santos" };

  it("accepts a minimal valid payload", () => {
    expect(profileSchema.safeParse(base).success).toBe(true);
  });

  it("requires first_name and last_name", () => {
    expect(
      issuesOf(profileSchema.safeParse({ ...base, first_name: "" })),
    ).toEqual([{ path: ["first_name"], message: "First name is required" }]);
    expect(
      issuesOf(profileSchema.safeParse({ ...base, last_name: "" })),
    ).toEqual([{ path: ["last_name"], message: "Last name is required" }]);
  });

  it("allows phone and address to be omitted", () => {
    expect(profileSchema.safeParse(base).success).toBe(true);
  });
});

describe("passwordSchema", () => {
  const base = {
    current_password: "oldpass1",
    password: "Newpassword1!",
    password_confirmation: "Newpassword1!",
  };

  it("accepts a valid payload", () => {
    expect(passwordSchema.safeParse(base).success).toBe(true);
  });

  it("requires a non-empty current_password", () => {
    expect(
      issuesOf(passwordSchema.safeParse({ ...base, current_password: "" })),
    ).toEqual([
      {
        path: ["current_password"],
        message: "Current password is required",
      },
    ]);
  });

  it("requires the new password to be at least 8 characters", () => {
    expect(
      issuesOf(
        passwordSchema.safeParse({
          ...base,
          password: "Sh1!rt",
          password_confirmation: "Sh1!rt",
        }),
      ),
    ).toEqual([
      {
        path: ["password"],
        message: "New password must be at least 8 characters",
      },
    ]);
  });

  it("requires the new password to contain a lowercase letter", () => {
    expect(
      issuesOf(
        passwordSchema.safeParse({
          ...base,
          password: "NEWPASSWORD1!",
          password_confirmation: "NEWPASSWORD1!",
        }),
      ),
    ).toEqual([
      {
        path: ["password"],
        message: "New password must contain a lowercase letter",
      },
    ]);
  });

  it("requires the new password to contain an uppercase letter", () => {
    expect(
      issuesOf(
        passwordSchema.safeParse({
          ...base,
          password: "newpassword1!",
          password_confirmation: "newpassword1!",
        }),
      ),
    ).toEqual([
      {
        path: ["password"],
        message: "New password must contain an uppercase letter",
      },
    ]);
  });

  it("requires the new password to contain a number", () => {
    expect(
      issuesOf(
        passwordSchema.safeParse({
          ...base,
          password: "Newpasswordx!",
          password_confirmation: "Newpasswordx!",
        }),
      ),
    ).toEqual([
      {
        path: ["password"],
        message: "New password must contain a number",
      },
    ]);
  });

  it("requires the new password to contain a symbol", () => {
    expect(
      issuesOf(
        passwordSchema.safeParse({
          ...base,
          password: "Newpassword1",
          password_confirmation: "Newpassword1",
        }),
      ),
    ).toEqual([
      {
        path: ["password"],
        message: "New password must contain a symbol",
      },
    ]);
  });

  it("rejects mismatched passwords", () => {
    expect(
      issuesOf(
        passwordSchema.safeParse({
          ...base,
          password_confirmation: "different1",
        }),
      ),
    ).toEqual([
      {
        path: ["password_confirmation"],
        message: "Passwords do not match",
      },
    ]);
  });
});
