import { describe, expect, it } from "vitest";

import { logWallToMs, toLogQueryDate, toLogWallTime, toLogWallTimeFromMs } from "./RequestLogTimeZone";

const instantMs = Date.UTC(2026, 11, 30, 1, 35, 29);

describe("RequestLogTimeZone", () => {
  it("formats a moment in Asia/Shanghai wall time regardless of the runtime timezone", () => {
    expect(toLogWallTimeFromMs(instantMs, "YYYY-MM-DD HH:mm:ss")).toBe("2026-12-30 09:35:29");
  });

  it("converts zone-aware timestamps to Asia/Shanghai wall time", () => {
    expect(toLogWallTime("2026-12-30T01:35:29Z")).toBe("2026-12-30T09:35");
    expect(toLogQueryDate("2026-12-30T09:35:29+08:00")).toBe("2026-12-30 09:35:29");
  });

  it("keeps naive wall-clock strings unchanged", () => {
    expect(toLogWallTime("2026-12-30T09:35")).toBe("2026-12-30T09:35");
    expect(toLogQueryDate("2026-12-30 09:35:29")).toBe("2026-12-30 09:35:29");
  });

  it("parses naive wall-clock strings as Asia/Shanghai instants", () => {
    expect(logWallToMs("2026-12-30T09:35:29")).toBe(instantMs);
    expect(logWallToMs("2026-12-30 09:35:29")).toBe(instantMs);
  });

  it("preserves an explicit offset when parsing to an instant", () => {
    expect(logWallToMs("2026-12-30T01:35:29Z")).toBe(instantMs);
    expect(logWallToMs("2026-12-30T09:35:29+08:00")).toBe(instantMs);
  });
});
