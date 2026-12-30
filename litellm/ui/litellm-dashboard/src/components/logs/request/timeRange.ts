import type { TFunction } from "i18next";
import moment from "moment";

import i18n from "@/i18n/i18n";
import { formatDateWithEnglishPattern } from "@/i18n/formats";

import { LOG_TIME_ZONE, logWallToMs, toLogWallTime } from "./RequestLogTimeZone";

// Add this function to format the time range display
export const getTimeRangeDisplay = (
  isCustomDate: boolean,
  startTime: string,
  endTime: string,
  { t = i18n.t, language = i18n.language }: { t?: TFunction; language?: string } = {},
) => {
  if (isCustomDate) {
    const format = (value: string) => {
      const wall = toLogWallTime(value);
      const instant = new Date(logWallToMs(value));
      const rangeDateOptions: Intl.DateTimeFormatOptions = {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: LOG_TIME_ZONE,
      };
      return formatDateWithEnglishPattern(instant, language, moment.utc(wall).format("MMM D, h:mm A"), rangeDateOptions);
    };
    return `${format(startTime)} - ${format(endTime)}`;
  }

  const nowMs = Date.now();
  const startMs = logWallToMs(startTime);
  const diffMinutes = Math.floor((nowMs - startMs) / 60000);

  // Use exact ranges to prevent drift
  if (diffMinutes >= 0 && diffMinutes < 2) return t("logs.request.timeRange.lastMinute");
  if (diffMinutes >= 2 && diffMinutes < 16) return t("logs.request.timeRange.last15Minutes");
  if (diffMinutes >= 16 && diffMinutes < 61) return t("logs.request.timeRange.lastHour");

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours >= 1 && diffHours < 5) return t("logs.request.timeRange.last4Hours");
  if (diffHours >= 5 && diffHours < 25) return t("logs.request.timeRange.last24Hours");
  if (diffHours >= 25 && diffHours < 169) return t("logs.request.timeRange.last7Days");
  const monthDay = (ms: number) =>
    new Date(ms).toLocaleDateString(language, { month: "short", day: "numeric", timeZone: LOG_TIME_ZONE });
  return `${monthDay(startMs)} - ${monthDay(nowMs)}`;
};
