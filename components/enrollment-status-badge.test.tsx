import { render, screen } from "@/__tests__/test-utils";
import { EnrollmentStatusBadge } from "./enrollment-status-badge";

import type { StudentSummary } from "@/types/portal";

// Every case of the backend's App\Enums\EnrollmentStatus, with its label().
const backendStatuses: [StudentSummary["enrollment_status"], string][] = [
  ["enrolled", "Enrolled"],
  ["paused", "Paused"],
  ["unenrolled", "Unenrolled"],
  ["banned", "Banned"],
  ["graduated", "Graduated"],
];

describe("EnrollmentStatusBadge", () => {
  it.each(backendStatuses)("shows the label for %s", (status, label) => {
    render(<EnrollmentStatusBadge status={status} />);

    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("shows a neutral badge instead of crashing for a status the frontend doesn't recognize (F-56)", () => {
    render(
      <EnrollmentStatusBadge
        status={"archived" as unknown as StudentSummary["enrollment_status"]}
      />,
    );

    expect(screen.getByText("Unknown")).toBeInTheDocument();
  });
});
