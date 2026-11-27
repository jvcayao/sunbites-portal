import { preRegistrationSchema, contactSchema } from "./pre-registration";

const baseContact = {
  full_name: "Maria Santos",
  relationship: "Mother",
  phone: "09171234567",
  address: "123 Main St",
};

const baseData = {
  branch_id: 1,
  first_name: "Juan",
  last_name: "dela Cruz",
  grade_level: "Grade 3",
  birthday: "2015-01-01",
  enrollment_type: "non_subscription" as const,
  signatory_name: "Maria Santos",
  acknowledged_at: "2026-08-15T04:00:00.000Z",
  contacts: [baseContact],
};

function issuesOf(result: ReturnType<typeof preRegistrationSchema.safeParse>) {
  if (result.success) return [];
  return result.error.issues.map((issue) => ({
    path: issue.path,
    message: issue.message,
  }));
}

describe("preRegistrationSchema", () => {
  it("accepts a minimal non-subscription payload with one contact", () => {
    const result = preRegistrationSchema.safeParse(baseData);

    expect(result.success).toBe(true);
  });

  it("requires branch_id to be at least 1", () => {
    expect(
      issuesOf(
        preRegistrationSchema.safeParse({ ...baseData, branch_id: undefined }),
      ),
    ).toEqual([{ path: ["branch_id"], message: "Please select a branch" }]);
    expect(
      issuesOf(preRegistrationSchema.safeParse({ ...baseData, branch_id: 0 })),
    ).toEqual([{ path: ["branch_id"], message: "Please select a branch" }]);
  });

  it("requires first_name, max 100 characters", () => {
    expect(
      issuesOf(
        preRegistrationSchema.safeParse({ ...baseData, first_name: "" }),
      ),
    ).toEqual([{ path: ["first_name"], message: "First name is required" }]);
    expect(
      preRegistrationSchema.safeParse({
        ...baseData,
        first_name: "a".repeat(100),
      }).success,
    ).toBe(true);
    expect(
      issuesOf(
        preRegistrationSchema.safeParse({
          ...baseData,
          first_name: "a".repeat(101),
        }),
      ),
    ).toEqual([
      {
        path: ["first_name"],
        message: "Too big: expected string to have <=100 characters",
      },
    ]);
  });

  it("requires last_name", () => {
    expect(
      issuesOf(preRegistrationSchema.safeParse({ ...baseData, last_name: "" })),
    ).toEqual([{ path: ["last_name"], message: "Last name is required" }]);
  });

  it("requires grade_level", () => {
    expect(
      issuesOf(
        preRegistrationSchema.safeParse({ ...baseData, grade_level: "" }),
      ),
    ).toEqual([{ path: ["grade_level"], message: "Grade level is required" }]);
  });

  it("requires birthday", () => {
    expect(
      issuesOf(preRegistrationSchema.safeParse({ ...baseData, birthday: "" })),
    ).toEqual([{ path: ["birthday"], message: "Birthday is required" }]);
  });

  it("requires signatory_name", () => {
    expect(
      issuesOf(
        preRegistrationSchema.safeParse({ ...baseData, signatory_name: "" }),
      ),
    ).toEqual([
      { path: ["signatory_name"], message: "Signatory name is required" },
    ]);
  });

  it("rejects an enrollment_type outside the enum", () => {
    expect(
      issuesOf(
        preRegistrationSchema.safeParse({
          ...baseData,
          enrollment_type: "bogus",
        }),
      ),
    ).toEqual([
      {
        path: ["enrollment_type"],
        message:
          'Invalid option: expected one of "subscription"|"non_subscription"',
      },
    ]);
  });

  it("accepts student_number, section, allergies and notes as an empty string or omitted", () => {
    expect(
      preRegistrationSchema.safeParse({
        ...baseData,
        student_number: "",
        section: "",
        allergies: "",
        notes: "",
      }).success,
    ).toBe(true);
    expect(preRegistrationSchema.safeParse(baseData).success).toBe(true);
  });

  it("bounds student_number, section and allergies at their max length", () => {
    expect(
      issuesOf(
        preRegistrationSchema.safeParse({
          ...baseData,
          student_number: "a".repeat(51),
        }),
      ),
    ).toEqual([
      {
        path: ["student_number"],
        message: "Too big: expected string to have <=50 characters",
      },
    ]);
    expect(
      issuesOf(
        preRegistrationSchema.safeParse({
          ...baseData,
          section: "a".repeat(101),
        }),
      ),
    ).toEqual([
      {
        path: ["section"],
        message: "Too big: expected string to have <=100 characters",
      },
    ]);
    expect(
      issuesOf(
        preRegistrationSchema.safeParse({
          ...baseData,
          allergies: "a".repeat(1001),
        }),
      ),
    ).toEqual([
      {
        path: ["allergies"],
        message: "Too big: expected string to have <=1000 characters",
      },
    ]);
  });

  it("requires at least 1 contact and allows at most 3", () => {
    expect(
      issuesOf(preRegistrationSchema.safeParse({ ...baseData, contacts: [] })),
    ).toEqual([
      { path: ["contacts"], message: "At least one contact is required" },
    ]);
    expect(
      preRegistrationSchema.safeParse({
        ...baseData,
        contacts: [baseContact, baseContact, baseContact],
      }).success,
    ).toBe(true);
    expect(
      issuesOf(
        preRegistrationSchema.safeParse({
          ...baseData,
          contacts: [baseContact, baseContact, baseContact, baseContact],
        }),
      ),
    ).toEqual([
      {
        path: ["contacts"],
        message: "Too big: expected array to have <=3 items",
      },
    ]);
  });

  describe("subscription fields (superRefine)", () => {
    it("requires no subscription fields at all for non_subscription, even when every one is undefined", () => {
      const result = preRegistrationSchema.safeParse({
        ...baseData,
        enrollment_type: "non_subscription",
        subscription_start_month: undefined,
        subscription_start_year: undefined,
        subscription_end_month: undefined,
        subscription_end_year: undefined,
      });

      expect(result.success).toBe(true);
    });

    it("raises 4 separate issues, one per field, when enrollment_type is subscription and all 4 are missing", () => {
      const issues = issuesOf(
        preRegistrationSchema.safeParse({
          ...baseData,
          enrollment_type: "subscription",
        }),
      );

      expect(issues).toEqual([
        {
          path: ["subscription_start_month"],
          message: "Start month is required for subscription",
        },
        {
          path: ["subscription_start_year"],
          message: "Start year is required for subscription",
        },
        {
          path: ["subscription_end_month"],
          message: "End month is required for subscription",
        },
        {
          path: ["subscription_end_year"],
          message: "End year is required for subscription",
        },
      ]);
    });

    it("raises only the 2 missing issues when start month and year are present but end month and year are not", () => {
      const issues = issuesOf(
        preRegistrationSchema.safeParse({
          ...baseData,
          enrollment_type: "subscription",
          subscription_start_month: "june",
          subscription_start_year: 2026,
        }),
      );

      expect(issues).toEqual([
        {
          path: ["subscription_end_month"],
          message: "End month is required for subscription",
        },
        {
          path: ["subscription_end_year"],
          message: "End year is required for subscription",
        },
      ]);
    });

    it("passes when enrollment_type is subscription and all 4 subscription fields are present", () => {
      const result = preRegistrationSchema.safeParse({
        ...baseData,
        enrollment_type: "subscription",
        subscription_start_month: "june",
        subscription_start_year: 2026,
        subscription_end_month: "march",
        subscription_end_year: 2027,
      });

      expect(result.success).toBe(true);
    });

    it("rejects a subscription month outside the school-month enum", () => {
      expect(
        issuesOf(
          preRegistrationSchema.safeParse({
            ...baseData,
            enrollment_type: "subscription",
            subscription_start_month: "notamonth",
            subscription_start_year: 2026,
            subscription_end_month: "march",
            subscription_end_year: 2027,
          }),
        ),
      ).toEqual([
        {
          path: ["subscription_start_month"],
          message:
            'Invalid option: expected one of "june"|"july"|"august"|"september"|"october"|"november"|"december"|"january"|"february"|"march"',
        },
      ]);
    });
  });
});

describe("contactSchema", () => {
  it("accepts a minimal contact and defaults is_primary to false", () => {
    const result = contactSchema.safeParse(baseContact);

    expect(result).toEqual({
      success: true,
      data: { ...baseContact, is_primary: false },
    });
  });

  it("requires full_name, relationship, phone and address", () => {
    expect(
      contactSchema.safeParse({ ...baseContact, full_name: "" }).success,
    ).toBe(false);
    expect(
      contactSchema.safeParse({ ...baseContact, full_name: "" }).error
        ?.issues[0].message,
    ).toBe("Full name is required");
    expect(
      contactSchema.safeParse({ ...baseContact, relationship: "" }).error
        ?.issues[0].message,
    ).toBe("Relationship is required");
    expect(
      contactSchema.safeParse({ ...baseContact, phone: "" }).error?.issues[0]
        .message,
    ).toBe("Phone number is required");
    expect(
      contactSchema.safeParse({ ...baseContact, address: "" }).error?.issues[0]
        .message,
    ).toBe("Address is required");
  });

  it("bounds full_name at 150, relationship at 100, phone at 30 and address at 255 characters", () => {
    expect(
      contactSchema.safeParse({ ...baseContact, full_name: "a".repeat(150) })
        .success,
    ).toBe(true);
    expect(
      contactSchema.safeParse({ ...baseContact, full_name: "a".repeat(151) })
        .error?.issues[0].message,
    ).toBe("Too big: expected string to have <=150 characters");

    expect(
      contactSchema.safeParse({ ...baseContact, relationship: "a".repeat(100) })
        .success,
    ).toBe(true);
    expect(
      contactSchema.safeParse({ ...baseContact, relationship: "a".repeat(101) })
        .error?.issues[0].message,
    ).toBe("Too big: expected string to have <=100 characters");

    expect(
      contactSchema.safeParse({ ...baseContact, phone: "1".repeat(30) })
        .success,
    ).toBe(true);
    expect(
      contactSchema.safeParse({ ...baseContact, phone: "1".repeat(31) }).error
        ?.issues[0].message,
    ).toBe("Too big: expected string to have <=30 characters");

    expect(
      contactSchema.safeParse({ ...baseContact, address: "a".repeat(255) })
        .success,
    ).toBe(true);
    expect(
      contactSchema.safeParse({ ...baseContact, address: "a".repeat(256) })
        .error?.issues[0].message,
    ).toBe("Too big: expected string to have <=255 characters");
  });

  it("accepts a valid email or an empty string, max 150 characters", () => {
    expect(
      contactSchema.safeParse({ ...baseContact, email: "a@b.com" }).success,
    ).toBe(true);
    expect(contactSchema.safeParse({ ...baseContact, email: "" }).success).toBe(
      true,
    );
    expect(contactSchema.safeParse(baseContact).success).toBe(true);

    const email151 = `${"a".repeat(145)}@b.com`;
    expect(email151).toHaveLength(151);
    expect(
      contactSchema.safeParse({ ...baseContact, email: email151 }).error
        ?.issues[0].message,
    ).toBe("Too big: expected string to have <=150 characters");
  });

  it("rejects a malformed, non-empty email", () => {
    expect(
      contactSchema.safeParse({ ...baseContact, email: "not-an-email" }).error
        ?.issues[0].message,
    ).toBe("Invalid email");
  });
});
