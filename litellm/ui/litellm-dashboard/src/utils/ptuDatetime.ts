import dayjs, { Dayjs } from "dayjs";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);

const WALL_CLOCK_FORMAT = "YYYY-MM-DDTHH:mm:ss";
const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

/**
 * Read the Shanghai wall clock the picker is showing and convert it to an ISO UTC instant.
 */
export const ptuPickerToUtcIso = (value: Dayjs | null | undefined): string | null => {
  if (!value || typeof value.format !== "function") {
    return null;
  }
  // A value that came from storage is already in UTC mode and holds the exact stored
  // instant. Every save re-sends both window fields, so routing it back through a
  // second-granularity wall clock would silently drop any sub-second component of a
  // window that was set out of band, turning an unrelated edit into a quiet rewrite.
  if (typeof value.isUTC === "function" && value.isUTC()) {
    return value.toISOString();
  }
  return dayjs.utc(dayjs.utc(value.format(WALL_CLOCK_FORMAT)).valueOf() - SHANGHAI_OFFSET_MS).toISOString();
};

/**
 * Hand the picker a UTC-mode Dayjs representing the stored instant; the form input renders it
 * as Shanghai wall clock.
 */
export const utcIsoToPickerValue = (iso: string | null | undefined): Dayjs | null => {
  if (!iso) {
    return null;
  }
  const parsed = dayjs.utc(iso);
  return parsed.isValid() ? parsed : null;
};

const DISPLAY_FORMAT = "YYYY-MM-DD HH:mm:ss";

/**
 * Render a stored PTU timestamp in Shanghai time for the read view. The backend serialises as
 * `+00:00` while a just-saved form holds the `.000Z` the picker produced, so both must format
 * identically. An unparseable value is passed through rather than hidden.
 */
export const formatPtuUtcDisplay = (iso: string | null | undefined): string | null => {
  if (!iso) {
    return null;
  }
  const parsed = dayjs.utc(iso);
  if (!parsed.isValid()) {
    return String(iso);
  }
  const shanghai = dayjs.utc(parsed.valueOf() + SHANGHAI_OFFSET_MS);
  return `${shanghai.format(DISPLAY_FORMAT)} CST`;
};
