import { createContext, useContext } from "react";
import moment from "moment";
import type { DateCellTimeZone } from "@/components/shared/table_cells/date_cell";

export const LOG_TIME_ZONE: DateCellTimeZone = "Asia/Shanghai";
export const LOG_TIME_ZONE_WALL_FORMAT = "YYYY-MM-DDTHH:mm";
export const LOG_QUERY_DATE_FORMAT = "YYYY-MM-DD HH:mm:ss";

const LOG_TIME_ZONE_OFFSET_MINUTES = 480;
const HAS_EXPLICIT_ZONE = /(?:Z|[+-]\d{2}:?\d{2})$/i;

export const toLogWallTimeFromMs = (ms: number, format: string = LOG_TIME_ZONE_WALL_FORMAT): string =>
  moment(ms).utcOffset(LOG_TIME_ZONE_OFFSET_MINUTES).format(format);

export const toLogWallTime = (value: string, format: string = LOG_TIME_ZONE_WALL_FORMAT): string => {
  if (!value) return "";
  if (HAS_EXPLICIT_ZONE.test(value)) return toLogWallTimeFromMs(moment(value).valueOf(), format);
  return moment.utc(value.replace(" ", "T")).format(format);
};

export const toLogQueryDate = (value: string): string => toLogWallTime(value, LOG_QUERY_DATE_FORMAT);

export const logWallToMs = (value: string): number => {
  if (HAS_EXPLICIT_ZONE.test(value)) return moment(value).valueOf();
  return moment(`${value.replace(" ", "T")}+08:00`).valueOf();
};

export const RequestLogTimeZone = createContext<DateCellTimeZone>(LOG_TIME_ZONE);
export const useRequestLogTimeZone = () => useContext(RequestLogTimeZone);
