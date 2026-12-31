import React from "react";
import { Trans } from "react-i18next";
import { totalUnits, type UsageUnits } from "./usageUnits";

export function UnpricedNote({ unpriced }: { unpriced: UsageUnits }) {
  const total = totalUnits(unpriced);
  if (total === 0) return null;
  return (
    <p className="text-xs text-warning">
      <Trans
        i18nKey="guardrailsMonitor.unpricedNote.message"
        count={total}
        values={{ value: total.toLocaleString() }}
      />
    </p>
  );
}
