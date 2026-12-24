import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { LogsTimeRangePicker, type LogsTimeRange } from "./LogsTableToolbar";
import { formatLogsWindow } from "./useLogFilterLogic";
import i18n from "@/i18n/i18n";

afterEach(() => vi.unstubAllEnvs());

it("uses one fixed Asia/Shanghai wall time for custom inputs and converts it to UTC for the query", () => {
  vi.stubEnv("TZ", "America/Chicago");
  const onQuery = vi.fn();
  const initialRange: LogsTimeRange = {
    startTime: "2026-12-05T02:00",
    endTime: "2026-12-05T03:00",
    interval: { value: 1, unit: "hours" },
    isCustomDate: true,
  };
  function Picker() {
    const [range, setRange] = useState(initialRange);
    return (
      <LogsTimeRangePicker
        value={range}
        onValueChange={(next) => {
          onQuery(formatLogsWindow(next.startTime, next.endTime, true));
          setRange(next);
        }}
      />
    );
  }
  render(<Picker />);
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

  const startLabel = i18n.t("logs.detail.metrics.startTime");
  const endLabel = i18n.t("logs.detail.metrics.endTime");
  expect(screen.getByLabelText(startLabel)).toHaveValue("2026-12-05T02:00");
  expect(screen.getByLabelText(endLabel)).toHaveValue("2026-12-05T03:00");

  fireEvent.change(screen.getByLabelText(startLabel), { target: { value: "2026-03-08T02:30" } });
  expect(onQuery).toHaveBeenLastCalledWith({ start_date: "2026-03-07 18:30:00", end_date: "2026-12-04 19:00:00" });
  expect(screen.getByLabelText(startLabel)).toHaveValue("2026-03-08T02:30");
  expect(onQuery).toHaveBeenCalledTimes(1);
});
