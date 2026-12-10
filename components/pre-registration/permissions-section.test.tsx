import { renderToStaticMarkup } from "react-dom/server";

import { DO_NOT_FAKE } from "@/__tests__/clock";

import { PermissionsSection } from "./permissions-section";

function renderMarkup() {
  return renderToStaticMarkup(
    <PermissionsSection
      values={{ permissions_checked: false, signatory_name: "" }}
      setField={() => {}}
      fieldErrors={{}}
    />,
  );
}

describe("PermissionsSection — signature date", () => {
  it("renders the same initial markup regardless of the current date, so hydration never mismatches (F-17)", () => {
    // `/pre-register` is prerendered: the server renders this once at build time,
    // then the client re-renders it at some later, different time. If the date
    // text depends on `new Date()` during render, those two renders disagree.
    jest.useFakeTimers({ now: new Date("2026-01-01"), doNotFake: DO_NOT_FAKE });
    const builtAt = renderMarkup();

    jest.setSystemTime(new Date("2026-06-15"));
    const hydratedAt = renderMarkup();

    jest.useRealTimers();

    expect(builtAt).toBe(hydratedAt);
  });
});
