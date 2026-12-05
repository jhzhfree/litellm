"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Sparkline, Stat } from "@/app/(dashboard)/usage/_components/components/overview/Primitives";
import {
  dailyErrorRates,
  dailyTotals,
  formatCompact,
  formatUsd,
  type SeriesDay,
} from "@/app/(dashboard)/usage/_components/components/overview/overviewData";
import { cn } from "@/lib/cva.config";
import { HOME_USAGE_DAYS, type HomeUsage } from "./useHomeUsage";

type Trend = "good" | "bad" | "neutral";

const percentDelta = (current: number, previous: number): number | null =>
  previous > 0 ? (current - previous) / previous : null;

const pointsDelta = (current: number | null, previous: number | null): number | null =>
  current !== null && previous !== null ? current - previous : null;

const formatPercent = (value: number): string => `${value >= 0 ? "+" : ""}${(value * 100).toFixed(1)}%`;

const DeltaIcon = ({ delta }: { delta: number }) => {
  if (Math.abs(delta) < 0.0005) return <Minus className="size-3" />;
  return delta > 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />;
};

const deltaTone = (delta: number, trend: Trend): string => {
  if (Math.abs(delta) < 0.0005 || trend === "neutral") return "text-muted-foreground";
  return (delta > 0) === (trend === "good") ? "text-success" : "text-destructive";
};

const DeltaBadge = ({ delta, trend }: { delta: number | null; trend: Trend }) => {
  const { t } = useTranslation();
  if (delta === null) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <span className={cn("flex items-center gap-0.5 text-xs font-medium", deltaTone(delta, trend))} aria-label={t("home.page.workbench.vsPrevious", { value: formatPercent(delta) })}>
      <DeltaIcon delta={delta} />
      {formatPercent(delta)}
    </span>
  );
};

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  pending?: boolean;
  delta: number | null;
  trend: Trend;
  color: string;
  dataKey: string;
  series: readonly SeriesDay[];
}

const StatCard = ({ label, value, hint, pending, delta, trend, color, dataKey, series }: StatCardProps) => (
  <div className="flex flex-col gap-1.5 rounded-xl border bg-card px-4 py-3">
    <Stat label={label} value={value} pending={pending} hint={hint} size="lg" />
    <DeltaBadge delta={delta} trend={trend} />
    <Sparkline data={series} dataKey={dataKey} color={color} className="h-8" />
  </div>
);

// Headline KPI row of the workbench: the current HOME_USAGE_DAYS window vs the
// preceding one, with a per-day sparkline for each metric.
export default function WorkbenchStats({ usage }: { usage: HomeUsage }) {
  const { t } = useTranslation();
  const { current, previous, results, budget, loading } = usage;
  const series = dailyTotals(results);
  const spendDelta = percentDelta(current.spend, previous.spend);
  const requestsDelta = percentDelta(current.requests, previous.requests);
  const tokensDelta = percentDelta(current.tokens, previous.tokens);
  const errorDelta = pointsDelta(current.errorRate, previous.errorRate);
  const previousHint = (value: string) => t("home.page.workbench.previousValue", { value });

  return (
    <section aria-label={t("home.page.workbench.aria", { days: HOME_USAGE_DAYS })}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t("home.page.workbench.spend")}
          value={formatUsd(current.spend)}
          hint={budget !== null ? t("home.page.workbench.budgetHint", { value: formatUsd(budget) }) : previousHint(formatUsd(previous.spend))}
          pending={loading}
          delta={spendDelta}
          trend="good"
          color="var(--chart-1)"
          dataKey="spend"
          series={series}
        />
        <StatCard
          label={t("home.page.workbench.requests")}
          value={formatCompact(current.requests)}
          hint={previousHint(formatCompact(previous.requests))}
          pending={loading}
          delta={requestsDelta}
          trend="neutral"
          color="var(--chart-2)"
          dataKey="requests"
          series={series}
        />
        <StatCard
          label={t("home.page.workbench.tokens")}
          value={formatCompact(current.tokens)}
          hint={previousHint(formatCompact(previous.tokens))}
          pending={loading}
          delta={tokensDelta}
          trend="neutral"
          color="var(--chart-3)"
          dataKey="tokens"
          series={series}
        />
        <StatCard
          label={t("home.page.workbench.errorRate")}
          value={current.errorRate === null ? "—" : `${(current.errorRate * 100).toFixed(2)}%`}
          hint={
            current.errorRate === null
              ? undefined
              : previousHint(previous.errorRate === null ? "—" : `${(previous.errorRate * 100).toFixed(2)}%`)
          }
          pending={loading}
          delta={errorDelta}
          trend="good"
          color="var(--chart-5)"
          dataKey="errorRate"
          series={dailyErrorRates(results)}
        />
      </div>
    </section>
  );
}
