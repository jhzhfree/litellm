import { createContext, useContext } from "react";
import moment from "moment";
import type { DateCellTimeZone } from "@/components/shared/table_cells/date_cell";

export const LOG_TIME_ZONE: DateCellTimeZone = "Asia/Shanghai";
export const LOG_TIME_ZONE_OFFSET_MINUTES = 480;
export const LOG_TIME_ZONE_WALL_FORMAT = "YYYY-MM-DDTHH:mm";
export const LOG_QUERY_DATE_FORMAT = "YYYY-MM-DD HH:mm:ss";

const HAS_EXPLICIT_ZONE = /(?:Z|[+-]\d{2}:?\d{2})$/i;
const WALL_FORMATS = [LOG_TIME_ZONE_WALL_FORMAT, "YYYY-MM-DDTHH:mm:ss"];

const normalizeWall = (value: string): string => value.replace(" ", "T");

export const toLogWallTime = (value: string, format: string = LOG_TIME_ZONE_WALL_FORMAT): string => {
  if (!value) return "";
  return HAS_EXPLICIT_ZONE.test(value)
    ? moment(value).utcOffset(LOG_TIME_ZONE_OFFSET_MINUTES).format(format)
    : moment.utc(normalizeWall(value), WALL_FORMATS, true).format(format);
};

export const toUtcQueryDate = (value: string): string => {
  if (!value) return "";
  return HAS_EXPLICIT_ZONE.test(value)
    ? moment(value).utc().format(LOG_QUERY_DATE_FORMAT)
    : moment
        .utc(normalizeWall(value), WALL_FORMATS, true)
        .subtract(LOG_TIME_ZONE_OFFSET_MINUTES, "minutes")
        .format(LOG_QUERY_DATE_FORMAT);
};

export const RequestLogTimeZone = createContext<DateCellTimeZone>(LOG_TIME_ZONE);
export const useRequestLogTimeZone = () => useContext(RequestLogTimeZone);
