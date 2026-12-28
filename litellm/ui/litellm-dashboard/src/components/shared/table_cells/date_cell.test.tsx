import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { I18nextProvider } from "react-i18next";

import i18n from "@/i18n/i18n";
import zh from "@/i18n/locales/zh-CN.json";
import { DateCell, formatCellDate, formatFullTimestamp } from "./date_cell";

beforeEach(async () => {
  await i18n.changeLanguage("en");
});

const fixedIso = "2026-07-07T01:50:13Z";

describe("formatCellDate", () => {
  it("formats datetime precision as 'MMM D, HH:mm:ss' without a year in Shanghai time", () => {
    expect(formatCellDate(new Date("2026-07-07T01:50:13Z"), "datetime", "Asia/Shanghai", "en")).toBe("Jul 7, 09:50:13");
  });

  it("zero-pads hours, minutes and seconds", () => {
    expect(formatCellDate(new Date("2026-01-01T17:02:03Z"), "datetime", "Asia/Shanghai", "en")).toBe("Jan 2, 01:02:03");
  });

  it("formats date precision as 'MMM D, YYYY' with no time", () => {
    expect(formatCellDate(new Date("2026-12-31T15:59:59Z"), "date", "Asia/Shanghai", "en")).toBe("Dec 31, 2026");
  });
});

describe("formatFullTimestamp", () => {
  it("includes year, 24h time and the Shanghai timezone by default", () => {
    expect(formatFullTimestamp(new Date("2026-07-07T01:50:13Z"), undefined, "en")).toBe(
      "Jul 7, 2026, 09:50:13 (Asia/Shanghai)",
    );
  });
});

describe("DateCell", () => {
  it("uses Chinese date order and a 24-hour clock in the cell and its tooltip", async () => {
    const locale = i18n.cloneInstance({ forkResourceStore: true });
    locale.addResourceBundle("zh-CN", "translation", zh);
    await locale.changeLanguage("zh-CN");
    const value = "2026-11-27T03:23:23Z";
    render(
      <I18nextProvider i18n={locale}>
        <DateCell value={value} timeZone="UTC" />
        <DateCell value={value} timeZone="UTC" precision="date" />
      </I18nextProvider>,
    );

    const timestamp = screen.getByText("11月27日 03:23:23 UTC");
    expect(screen.getByText("2026年11月27日 UTC")).toBeInTheDocument();
    await userEvent.hover(timestamp);
    expect(await screen.findByText("2026年11月27日 03:23:23 (UTC)")).toBeInTheDocument();
  });

  it("renders the datetime format by default in Shanghai time", () => {
    render(<DateCell value={fixedIso} />);
    expect(screen.getByText("Jul 7, 09:50:13")).toBeInTheDocument();
  });

  it("renders date-only when precision is 'date'", () => {
    render(<DateCell value={fixedIso} precision="date" />);
    expect(screen.getByText("Jul 7, 2026")).toBeInTheDocument();
  });

  it("renders '-' for null and undefined", () => {
    const { rerender } = render(<DateCell value={null} />);
    expect(screen.getByText("-")).toBeInTheDocument();
    rerender(<DateCell value={undefined} />);
    expect(screen.getByText("-")).toBeInTheDocument();
  });

  it("renders the custom fallback for empty values", () => {
    render(<DateCell value="" fallback="Never" />);
    expect(screen.getByText("Never")).toBeInTheDocument();
  });

  it("renders the fallback instead of 'Invalid Date' for unparseable input", () => {
    render(<DateCell value="not-a-date" fallback="Unknown" />);
    expect(screen.getByText("Unknown")).toBeInTheDocument();
    expect(screen.queryByText(/Invalid/)).not.toBeInTheDocument();
  });
});

describe("DateCell with timeZone UTC", () => {
  const originalTimezone: string | undefined = process.env.TZ;

  afterEach(() => {
    if (originalTimezone === undefined) {
      delete process.env.TZ;
      return;
    }
    process.env.TZ = originalTimezone;
  });

  it("prints the UTC clock time and labels it UTC for a viewer in another zone", async () => {
    process.env.TZ = "America/Los_Angeles";
    const user = userEvent.setup();
    render(<DateCell value="2026-11-01T00:00:00Z" timeZone="UTC" />);

    const cell = screen.getByText("Nov 1, 00:00:00 UTC");
    await user.hover(cell);
    expect(await screen.findByText("Nov 1, 2026, 00:00:00 (UTC)")).toBeInTheDocument();
  });

  it("labels date precision with UTC too", () => {
    process.env.TZ = "Asia/Tokyo";
    expect(formatCellDate(new Date("2026-10-31T20:00:00Z"), "date", "UTC")).toBe("Oct 31, 2026 UTC");
  });

  it("uses Shanghai time by default regardless of the browser timezone", () => {
    process.env.TZ = "America/Los_Angeles";
    expect(formatCellDate(new Date("2026-11-01T00:00:00Z"), "datetime", undefined, "en")).toBe("Nov 1, 08:00:00");
  });
});

describe("DateCell with timeZone Asia/Shanghai", () => {
  const originalTimezone: string | undefined = process.env.TZ;

  afterEach(() => {
    if (originalTimezone === undefined) {
      delete process.env.TZ;
      return;
    }
    process.env.TZ = originalTimezone;
  });

  it("formats the instant in the fixed zone regardless of browser timezone", () => {
    process.env.TZ = "America/Los_Angeles";
    expect(formatCellDate(new Date("2026-11-01T00:00:00Z"), "datetime", "Asia/Shanghai", "en")).toBe(
      "Nov 1, 08:00:00",
    );
    expect(formatFullTimestamp(new Date("2026-11-01T00:00:00Z"), "Asia/Shanghai", "en")).toBe(
      "Nov 1, 2026, 08:00:00 (Asia/Shanghai)",
    );
  });
});
