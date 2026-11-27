import { render, screen } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import { StudentQrActions } from "./student-qr-actions";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { StudentSummary } from "@/types/portal";

const baseStudent: StudentSummary = {
  id: 1,
  student_number: "2024-001",
  full_name: "Juan Dela Cruz",
  first_name: "Juan",
  last_name: "Dela Cruz",
  grade_level: "Grade 9",
  section: "Sampaguita",
  birthday: "2011-05-15",
  notes: null,
  qr_code: "SB-abc123",
  photo_url: null,
  branch_name: "Antipolo",
  allergies: null,
  wallet_balance: 500,
  credit_balance: 0,
  wallet_alert_threshold: 0,
  enrollment_status: "enrolled",
  student_type: "non_subscription",
  subscription_monthly_status: null,
};

/**
 * Mocks the canvas/Image/anchor machinery `handleDownload` drives, so the
 * real SVG -> canvas -> PNG -> anchor-click pipeline runs deterministically
 * under jsdom (which has no real canvas backend and never loads `Image`).
 * jsdom's own `XMLSerializer` is real and left unmocked.
 */
function mockDownloadPipeline() {
  const getContext = jest
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue({
      fillStyle: "",
      fillRect: jest.fn(),
      drawImage: jest.fn(),
    } as unknown as CanvasRenderingContext2D);
  const toDataURL = jest
    .spyOn(HTMLCanvasElement.prototype, "toDataURL")
    .mockReturnValue("data:image/png;base64,FAKE");

  let lastAnchor: { download: string; href: string } | null = null;
  const click = jest
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(function (this: HTMLAnchorElement) {
      lastAnchor = { download: this.download, href: this.href };
    });

  class MockImage {
    onload: (() => void) | null = null;
    private _src = "";
    set src(value: string) {
      this._src = value;
      this.onload?.();
    }
    get src() {
      return this._src;
    }
  }
  const OriginalImage = global.Image;
  // @ts-expect-error -- test stand-in, narrower than the real Image constructor
  global.Image = MockImage;

  return {
    getContext,
    toDataURL,
    click,
    getLastAnchor: () => lastAnchor,
    restore: () => {
      getContext.mockRestore();
      toDataURL.mockRestore();
      click.mockRestore();
      global.Image = OriginalImage;
    },
  };
}

describe("StudentQrActions", () => {
  it("renders the print card photo when blobUrl is given", () => {
    render(<StudentQrActions student={baseStudent} blobUrl="blob:fake-url" />);

    expect(screen.getByAltText("Juan Dela Cruz")).toHaveAttribute(
      "src",
      "blob:fake-url",
    );
    expectRenderFixture("loaded-with-photo");
  });

  it("renders the colored initial fallback when blobUrl is null", () => {
    render(<StudentQrActions student={baseStudent} blobUrl={null} />);

    expect(screen.queryByAltText("Juan Dela Cruz")).not.toBeInTheDocument();
    expect(screen.getByText("J")).toBeInTheDocument();
    expectRenderFixture("loaded-initial-fallback");
  });

  it("wires the subscription accent color into the print card border", () => {
    render(
      <StudentQrActions
        student={{ ...baseStudent, student_type: "subscription" }}
        blobUrl={null}
      />,
    );

    const card = screen.getByText("Grade 9").closest("div")?.parentElement;
    expect(card?.getAttribute("style")).toContain(
      "border: 1.5px solid rgb(229, 50, 42)",
    );
  });

  it("clicking Print QR calls window.print() exactly once and touches no download machinery", async () => {
    const printSpy = jest.spyOn(window, "print").mockImplementation(() => {});
    const pipeline = mockDownloadPipeline();
    const user = userEvent.setup();
    render(<StudentQrActions student={baseStudent} blobUrl={null} />);

    await user.click(screen.getByRole("button", { name: "Print QR code" }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(pipeline.getContext).not.toHaveBeenCalled();
    expect(pipeline.click).not.toHaveBeenCalled();

    printSpy.mockRestore();
    pipeline.restore();
  });

  it("clicking Download PNG serializes the off-screen QR to a PNG and clicks a synthetic anchor, without calling window.print()", async () => {
    const printSpy = jest.spyOn(window, "print").mockImplementation(() => {});
    const pipeline = mockDownloadPipeline();
    const user = userEvent.setup();
    render(<StudentQrActions student={baseStudent} blobUrl={null} />);

    await user.click(
      screen.getByRole("button", { name: "Download QR code as PNG" }),
    );

    expect(pipeline.getContext).toHaveBeenCalledWith("2d");
    expect(pipeline.toDataURL).toHaveBeenCalledWith("image/png");
    expect(pipeline.click).toHaveBeenCalledTimes(1);
    expect(pipeline.getLastAnchor()).toEqual({
      download: "juan-dela-cruz-qr.png",
      href: "data:image/png;base64,FAKE",
    });
    expect(printSpy).not.toHaveBeenCalled();

    printSpy.mockRestore();
    pipeline.restore();
  });

  it("is not the POS F-19 bug: Print and Download are independent actions with distinct side effects", async () => {
    const printSpy = jest.spyOn(window, "print").mockImplementation(() => {});
    const pipeline = mockDownloadPipeline();
    const user = userEvent.setup();
    render(<StudentQrActions student={baseStudent} blobUrl={null} />);

    await user.click(screen.getByRole("button", { name: "Print QR code" }));
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(pipeline.click).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole("button", { name: "Download QR code as PNG" }),
    );
    // Download does not call window.print() again — it stayed at 1.
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(pipeline.click).toHaveBeenCalledTimes(1);

    printSpy.mockRestore();
    pipeline.restore();
  });

  it("characterizes the qrCode fallback asymmetry when student.qr_code is missing", () => {
    const { container } = render(
      <StudentQrActions
        student={{ ...baseStudent, qr_code: null }}
        blobUrl={null}
      />,
    );

    // Exclude the lucide icon svgs inside the screen-only buttons; only the
    // two QRCode svgs (print card, off-screen download source) lack a class.
    const svgs = Array.from(container.querySelectorAll("svg")).filter(
      (svg) => !svg.classList.contains("lucide"),
    );
    // First svg is the print card's QRCode, second is the off-screen download-source QRCode.
    expect(svgs).toHaveLength(2);
    const printFgPath = svgs[0].querySelectorAll("path")[1].getAttribute("d");
    const downloadFgPath = svgs[1]
      .querySelectorAll("path")[1]
      .getAttribute("d");

    // The print card falls back to the literal string "placeholder" ...
    // ... but the off-screen download-source QR encodes an empty string instead.
    // This is a real asymmetry in the source, not something this test fixes.
    expect(printFgPath).not.toEqual(downloadFgPath);

    expectRenderFixture("qr-code-missing");
  });
});
