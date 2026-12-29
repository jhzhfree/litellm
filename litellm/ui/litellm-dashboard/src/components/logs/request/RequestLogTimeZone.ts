import { createContext, useContext } from "react";
import moment from "moment";
import type { DateCellTimeZone } from "@/components/shared/table_cells/date_cell";

export const LOG_TIME_ZONE: DateCellTimeZone = "Asia/Shanghai";
export const LOG_TIME_ZONE_WALL_FORMAT = "YYYY-MM-DDTHH:mm";
export const LOG_QUERY_DATE_FORMAT = "YYYY-MM-DD HH:mm:ss";

const HAS_EXPLICIT_ZONE = /(?:Z|[+-]\d{2}:?\d{2})$/i;

const normalizeWall = (value: string): string => value.replace(" ", "T").replace(HAS_EXPLICIT_ZONE, "");

export const toLogWallTime = (value: string, format: string = LOG_TIME_ZONE_WALL_FORMAT): string => {
  if (!value) return "";
  return moment(normalizeWall(value)).format(format);
};

export const toLogQueryDate = (value: string): string => toLogWallTime(value, LOG_QUERY_DATE_FORMAT);

export const RequestLogTimeZone = createContext<DateCellTimeZone>(LOG_TIME_ZONE);
export const useRequestLogTimeZone = () => useContext(RequestLogTimeZone);
