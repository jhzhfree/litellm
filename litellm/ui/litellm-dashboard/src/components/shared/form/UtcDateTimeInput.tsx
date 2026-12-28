"use client";

import * as React from "react";
import dayjs, { type Dayjs } from "dayjs";
import utc from "dayjs/plugin/utc";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cva.config";

dayjs.extend(utc);

const MINUTE_FORMAT = "YYYY-MM-DDTHH:mm";
const SECOND_FORMAT = "YYYY-MM-DDTHH:mm:ss";
const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

export interface UtcDateTimeInputProps
  extends Omit<React.ComponentProps<"input">, "value" | "onChange" | "type" | "step"> {
  value: Dayjs | null | undefined;
  onChange: (value: Dayjs | null) => void;
}

const toInputValue = (value: Dayjs | null | undefined): string => {
  if (!value || typeof value.format !== "function" || !value.isValid()) {
    return "";
  }
  const shanghai = dayjs.utc(value.valueOf() + SHANGHAI_OFFSET_MS);
  return shanghai.second() === 0 && shanghai.millisecond() === 0
    ? shanghai.format(MINUTE_FORMAT)
    : shanghai.format(SECOND_FORMAT);
};

const toUtcValue = (raw: string): Dayjs | null => {
  if (!raw) {
    return null;
  }
  const parsed = dayjs.utc(raw);
  return parsed.isValid() ? dayjs.utc(parsed.valueOf() - SHANGHAI_OFFSET_MS) : null;
};

export const UtcDateTimeInput = React.forwardRef<HTMLInputElement, UtcDateTimeInputProps>(
  ({ value, onChange, className, ...props }, ref) => (
    <Input
      {...props}
      ref={ref}
      type="datetime-local"
      step={1}
      className={cn("w-full", className)}
      value={toInputValue(value)}
      onChange={(event) => onChange(toUtcValue(event.target.value))}
    />
  ),
);
UtcDateTimeInput.displayName = "UtcDateTimeInput";
