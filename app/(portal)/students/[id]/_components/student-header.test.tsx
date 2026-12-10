import { fireEvent } from "@testing-library/react";
import { toast } from "sonner";

import { render, screen, waitFor } from "@/__tests__/test-utils";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import { StudentHeader } from "./student-header";

import type { StudentSummary } from "@/types/portal";

// ---------------------------------------------------------------------------
// sonner mock — isolates the upload's success/error toast branches, same
// pattern as login-page.test.tsx and wallet-tab.test.tsx.
// ---------------------------------------------------------------------------

jest.mock("sonner", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

const mockToastError = jest.mocked(toast.error);
const mockToastSuccess = jest.mocked(toast.success);

// ---------------------------------------------------------------------------
// studentsApi mock — the component's job is to call fetchPhoto/uploadPhoto
// correctly and react to their results, not to re-prove the HTTP layer, and a
// manually controlled promise is the only reliable way to test the abort
// guard's race condition deterministically.
// ---------------------------------------------------------------------------

const mockFetchPhoto = jest.fn();
const mockUploadPhoto = jest.fn();

jest.mock("@/lib/api/portal", () => ({
  studentsApi: {
    fetchPhoto: (...args: unknown[]) => mockFetchPhoto(...args),
    uploadPhoto: (...args: unknown[]) => mockUploadPhoto(...args),
  },
}));

// ---------------------------------------------------------------------------
// student-qr-actions mock — owned and tested by a different cluster; this
// file only needs to prove StudentHeader decides correctly whether to render it.
// ---------------------------------------------------------------------------

jest.mock("./student-qr-actions", () => ({
  StudentQrActions: ({ blobUrl }: { blobUrl: string | null }) => (
    <div data-testid="qr-actions" data-blob-url={blobUrl ?? ""} />
  ),
}));

// ---------------------------------------------------------------------------
// avatar mock — isolates StudentHeader's own `displayUrl`/initials logic from
// @base-ui's async image-loading state machine (components/ui/* is
// shadcn/base-ui-generated and out of Track A scope, H20). jsdom's Image never
// fires `load`, so the real AvatarImage can never mount in this environment;
// mocking it lets this file characterize what StudentHeader *passes down*.
// ---------------------------------------------------------------------------

jest.mock("@/components/ui/avatar", () => ({
  Avatar: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="avatar">{children}</div>
  ),
  AvatarImage: ({ src, alt }: { src?: string; alt?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element -- test stand-in for the mocked AvatarImage, not real rendering
    <img data-testid="avatar-image" src={src} alt={alt} />
  ),
  AvatarFallback: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="avatar-fallback">{children}</div>
  ),
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeStudent(overrides: Partial<StudentSummary> = {}): StudentSummary {
  return {
    id: 1,
    student_number: "2024-001",
    full_name: "Juan Dela Cruz",
    first_name: "Juan",
    last_name: "Dela Cruz",
    grade_level: "Grade 3",
    section: null,
    birthday: null,
    notes: null,
    qr_code: "SB-1",
    photo_url: null,
    branch_name: "Main Branch",
    allergies: null,
    wallet_balance: 500,
    credit_balance: 0,
    wallet_alert_threshold: 0,
    enrollment_status: "enrolled",
    student_type: "non_subscription",
    subscription_monthly_status: null,
    ...overrides,
  };
}

/** Builds a promise plus the resolve function, for deterministic race-condition control. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

beforeAll(() => {
  if (!URL.createObjectURL) {
    Object.defineProperty(URL, "createObjectURL", {
      value: jest.fn(),
      writable: true,
    });
  }
  if (!URL.revokeObjectURL) {
    Object.defineProperty(URL, "revokeObjectURL", {
      value: jest.fn(),
      writable: true,
    });
  }
});

beforeEach(() => {
  mockFetchPhoto.mockReset();
  mockUploadPhoto.mockReset();
  mockToastError.mockClear();
  mockToastSuccess.mockClear();
  jest.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

function getFileInput(container: HTMLElement): HTMLInputElement {
  const input = container.querySelector('input[type="file"]');
  if (!input) throw new Error("file input not found");
  return input as HTMLInputElement;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("StudentHeader", () => {
  describe("getInitials", () => {
    it("renders both initials for a two-word name", () => {
      render(
        <StudentHeader
          student={makeStudent({ full_name: "Juan Dela Cruz" })}
          onPhotoUploaded={jest.fn()}
        />,
      );
      expect(screen.getByTestId("avatar-fallback")).toHaveTextContent("JD");
    });

    it("renders a single initial for a one-word name", () => {
      render(
        <StudentHeader
          student={makeStudent({ full_name: "Cher" })}
          onPhotoUploaded={jest.fn()}
        />,
      );
      expect(screen.getByTestId("avatar-fallback")).toHaveTextContent("C");
    });

    it("uses only the first two words' initials for a name with 3+ words", () => {
      render(
        <StudentHeader
          student={makeStudent({ full_name: "Maria Clara Reyes Santos" })}
          onPhotoUploaded={jest.fn()}
        />,
      );
      // .slice(0, 2) takes the first two words only: "Maria" and "Clara".
      expect(screen.getByTestId("avatar-fallback")).toHaveTextContent("MC");
    });

    it("renders the real initials for a name with leading whitespace (F-32)", () => {
      render(
        <StudentHeader
          student={makeStudent({ full_name: "  Maria Clara Reyes" })}
          onPhotoUploaded={jest.fn()}
        />,
      );
      expect(screen.getByTestId("avatar-fallback")).toHaveTextContent("MC");
    });

    it("renders the real initials for a name with extra spaces between words (F-32)", () => {
      render(
        <StudentHeader
          student={makeStudent({ full_name: "Maria  Clara   Reyes" })}
          onPhotoUploaded={jest.fn()}
        />,
      );
      expect(screen.getByTestId("avatar-fallback")).toHaveTextContent("MC");
    });
  });

  describe("photo display", () => {
    it("shows no avatar image and does not call fetchPhoto when photo_url is null", () => {
      render(
        <StudentHeader
          student={makeStudent({ photo_url: null })}
          onPhotoUploaded={jest.fn()}
        />,
      );
      expect(screen.queryByTestId("avatar-image")).not.toBeInTheDocument();
      expect(mockFetchPhoto).not.toHaveBeenCalled();
      expectRenderFixture("no-photo");
    });

    it("never shows a stale blob when photo_url is null, even if blobUrl state held a previous value", async () => {
      mockFetchPhoto.mockResolvedValue("blob:stale-value");
      const { rerender } = render(
        <StudentHeader
          student={makeStudent({
            id: 1,
            photo_url: "https://sunbites.test/1.jpg",
          })}
          onPhotoUploaded={jest.fn()}
        />,
      );
      await waitFor(() =>
        expect(screen.getByTestId("avatar-image")).toHaveAttribute(
          "src",
          "blob:stale-value",
        ),
      );

      // Same student id, but photo_url becomes null — the ternary's second
      // independent safeguard should hide the image even though blobUrl state
      // itself is untouched (the effect's dependency array wouldn't normally
      // clear it on a photo_url transition away from a value).
      rerender(
        <StudentHeader
          student={makeStudent({ id: 1, photo_url: null })}
          onPhotoUploaded={jest.fn()}
        />,
      );
      expect(screen.queryByTestId("avatar-image")).not.toBeInTheDocument();
      expectRenderFixture("photo-url-cleared");
    });

    it("fetches and displays the photo via studentsApi.fetchPhoto when photo_url is present", async () => {
      mockFetchPhoto.mockResolvedValue("blob:fetched-url");

      render(
        <StudentHeader
          student={makeStudent({
            id: 1,
            photo_url: "https://sunbites.test/photos/1.jpg",
          })}
          onPhotoUploaded={jest.fn()}
        />,
      );

      expect(await screen.findByTestId("avatar-image")).toHaveAttribute(
        "src",
        "blob:fetched-url",
      );
      expect(mockFetchPhoto).toHaveBeenCalledWith(1);
      expectRenderFixture("photo-loaded");
    });

    it("revokes the object URL on unmount", async () => {
      mockFetchPhoto.mockResolvedValue("blob:to-revoke");
      const revokeSpy = jest.spyOn(URL, "revokeObjectURL");

      const { unmount } = render(
        <StudentHeader
          student={makeStudent({ photo_url: "https://sunbites.test/1.jpg" })}
          onPhotoUploaded={jest.fn()}
        />,
      );
      await waitFor(() =>
        expect(screen.getByTestId("avatar-image")).toHaveAttribute(
          "src",
          "blob:to-revoke",
        ),
      );

      unmount();

      expect(revokeSpy).toHaveBeenCalledWith("blob:to-revoke");
    });

    it("abort guard: revokes a stale fetch's URL and never sets it into state when the component unmounts before the fetch resolves", async () => {
      const { promise, resolve } = deferred<string | null>();
      mockFetchPhoto.mockReturnValue(promise);
      const revokeSpy = jest.spyOn(URL, "revokeObjectURL");

      const { unmount } = render(
        <StudentHeader
          student={makeStudent({ photo_url: "https://sunbites.test/1.jpg" })}
          onPhotoUploaded={jest.fn()}
        />,
      );

      // Unmount while the fetch is still in flight.
      unmount();

      // Now let the stale fetch resolve. The cleanup already set `aborted = true`,
      // so the component must revoke this URL immediately instead of calling setState
      // on an unmounted component (which would also warn in the console).
      resolve("blob:resolved-after-unmount");
      await waitFor(() =>
        expect(revokeSpy).toHaveBeenCalledWith("blob:resolved-after-unmount"),
      );
    });

    it("abort guard: revokes a stale fetch's URL when the student changes before the fetch resolves, and shows the new student's photo instead", async () => {
      const first = deferred<string | null>();
      mockFetchPhoto.mockReturnValueOnce(first.promise);
      const revokeSpy = jest.spyOn(URL, "revokeObjectURL");

      const { rerender } = render(
        <StudentHeader
          student={makeStudent({
            id: 1,
            photo_url: "https://sunbites.test/1.jpg",
          })}
          onPhotoUploaded={jest.fn()}
        />,
      );

      // Change to a different student (new id and photo_url) before the first fetch resolves.
      mockFetchPhoto.mockResolvedValueOnce("blob:fresh-student-2");
      rerender(
        <StudentHeader
          student={makeStudent({
            id: 2,
            photo_url: "https://sunbites.test/2.jpg",
          })}
          onPhotoUploaded={jest.fn()}
        />,
      );

      // Let the first (now-stale) fetch resolve.
      first.resolve("blob:stale-student-1");

      await waitFor(() =>
        expect(screen.getByTestId("avatar-image")).toHaveAttribute(
          "src",
          "blob:fresh-student-2",
        ),
      );
      expect(revokeSpy).toHaveBeenCalledWith("blob:stale-student-1");
    });
  });

  describe("info", () => {
    it("renders the student's name, grade/branch, enrollment status and subscription badge", () => {
      render(
        <StudentHeader
          student={makeStudent({
            full_name: "Juan Dela Cruz",
            grade_level: "Grade 3",
            branch_name: "Main Branch",
            enrollment_status: "enrolled",
            student_type: "subscription",
          })}
          onPhotoUploaded={jest.fn()}
        />,
      );

      expect(screen.getByText("Juan Dela Cruz")).toBeInTheDocument();
      expect(screen.getByText("Grade 3 · Main Branch")).toBeInTheDocument();
      expect(screen.getByText("Enrolled")).toBeInTheDocument();
      expect(screen.getByText("Subscription")).toBeInTheDocument();
    });

    it("shows the Non-Subscription badge for a non-subscription student", () => {
      render(
        <StudentHeader
          student={makeStudent({ student_type: "non_subscription" })}
          onPhotoUploaded={jest.fn()}
        />,
      );
      expect(screen.getByText("Non-Subscription")).toBeInTheDocument();
    });
  });

  describe("QR actions", () => {
    it("renders StudentQrActions when the student has a qr_code", async () => {
      render(
        <StudentHeader
          student={makeStudent({ qr_code: "SB-123" })}
          onPhotoUploaded={jest.fn()}
        />,
      );
      expect(screen.getByTestId("qr-actions")).toBeInTheDocument();
    });

    it("does not render StudentQrActions when the student has no qr_code", async () => {
      render(
        <StudentHeader
          student={makeStudent({ qr_code: null })}
          onPhotoUploaded={jest.fn()}
        />,
      );
      expect(screen.queryByTestId("qr-actions")).not.toBeInTheDocument();
    });
  });

  describe("file upload", () => {
    function makeFile(name: string, sizeBytes: number, type = "image/png") {
      const file = new File(["x"], name, { type });
      Object.defineProperty(file, "size", { value: sizeBytes });
      return file;
    }

    it("rejects a file over 5 MB without calling uploadPhoto", async () => {
      const onPhotoUploaded = jest.fn();
      const { container } = render(
        <StudentHeader
          student={makeStudent()}
          onPhotoUploaded={onPhotoUploaded}
        />,
      );
      const input = getFileInput(container);
      const bigFile = makeFile("big.png", 5 * 1024 * 1024 + 1);

      fireEvent.change(input, { target: { files: [bigFile] } });

      await waitFor(() =>
        expect(mockToastError).toHaveBeenCalledWith(
          "Photo must be under 5 MB.",
        ),
      );
      expect(mockUploadPhoto).not.toHaveBeenCalled();
      expect(onPhotoUploaded).not.toHaveBeenCalled();
    });

    it("uploads a valid file, shows a success toast and calls onPhotoUploaded", async () => {
      mockUploadPhoto.mockResolvedValue({ photo_url: "/photos/1.jpg" });
      const onPhotoUploaded = jest.fn();
      const { container } = render(
        <StudentHeader
          student={makeStudent()}
          onPhotoUploaded={onPhotoUploaded}
        />,
      );
      const input = getFileInput(container);
      const file = makeFile("photo.png", 1024);

      fireEvent.change(input, { target: { files: [file] } });

      await waitFor(() =>
        expect(mockToastSuccess).toHaveBeenCalledWith("Photo updated."),
      );
      expect(mockUploadPhoto).toHaveBeenCalledWith(1, file);
      expect(onPhotoUploaded).toHaveBeenCalledTimes(1);
      expect(input.value).toBe("");
    });

    it("shows an error toast and does not call onPhotoUploaded when the upload fails", async () => {
      mockUploadPhoto.mockRejectedValue(new Error("network error"));
      const onPhotoUploaded = jest.fn();
      const { container } = render(
        <StudentHeader
          student={makeStudent()}
          onPhotoUploaded={onPhotoUploaded}
        />,
      );
      const input = getFileInput(container);
      const file = makeFile("photo.png", 1024);

      fireEvent.change(input, { target: { files: [file] } });

      await waitFor(() =>
        expect(mockToastError).toHaveBeenCalledWith(
          "Photo upload failed. Please try again.",
        ),
      );
      expect(onPhotoUploaded).not.toHaveBeenCalled();
      expect(input.value).toBe("");
    });

    it("does nothing when the file input changes with no file selected", () => {
      const onPhotoUploaded = jest.fn();
      const { container } = render(
        <StudentHeader
          student={makeStudent()}
          onPhotoUploaded={onPhotoUploaded}
        />,
      );
      const input = getFileInput(container);

      fireEvent.change(input, { target: { files: [] } });

      expect(mockUploadPhoto).not.toHaveBeenCalled();
      expect(mockToastError).not.toHaveBeenCalled();
    });
  });
});
