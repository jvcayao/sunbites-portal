import { feedbackSchema } from "./feedback";

function issuesOf(result: { success: boolean; error?: { issues: unknown[] } }) {
  if (result.success) return [];
  return (
    result.error!.issues as Array<{ path: unknown[]; message: string }>
  ).map((issue) => ({ path: issue.path, message: issue.message }));
}

const base = {
  category: "FoodQuality" as const,
  rating: 4,
  message: "The food was great today!",
};

describe("feedbackSchema", () => {
  it("accepts a valid payload", () => {
    expect(feedbackSchema.safeParse(base).success).toBe(true);
  });

  it("requires a category from the enum", () => {
    expect(
      issuesOf(feedbackSchema.safeParse({ ...base, category: "bogus" })),
    ).toEqual([{ path: ["category"], message: "Please select a category" }]);
  });

  it("requires a rating between 1 and 5", () => {
    expect(
      feedbackSchema.safeParse({ ...base, rating: undefined }).error?.issues[0]
        .message,
    ).toBe("Please select a rating");
    expect(feedbackSchema.safeParse({ ...base, rating: 0 }).success).toBe(
      false,
    );
    expect(feedbackSchema.safeParse({ ...base, rating: 6 }).success).toBe(
      false,
    );
  });

  it("requires a message of at least 10 characters", () => {
    expect(
      issuesOf(feedbackSchema.safeParse({ ...base, message: "short" })),
    ).toEqual([
      {
        path: ["message"],
        message: "Message must be at least 10 characters",
      },
    ]);
  });

  it("allows student_id to be omitted", () => {
    expect(feedbackSchema.safeParse(base).success).toBe(true);
  });
});
