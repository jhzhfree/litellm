import { useMemo, useState } from "react";
import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import { useCurrentUser } from "@/app/(dashboard)/hooks/users/useCurrentUser";
import { toDailyData } from "@/components/UsagePage/dailyActivityApi";
import type { DailyData } from "@/components/UsagePage/types";
import { all_admin_roles } from "@/utils/roles";
import { useAggregatedDailyActivity } from "@/app/(dashboard)/usage/_components/hooks/useAggregatedDailyActivity";
import { ENTITY_API } from "@/app/(dashboard)/usage/_components/components/EntityUsage/entityFetchFns";
import type { DailyActivityRequest } from "@/components/UsagePage/dailyActivityApi";

export const HOME_USAGE_DAYS = 7;
const FETCH_DAYS = HOME_USAGE_DAYS * 2;

export interface HomePeriodTotals {
  spend: number;
  requests: number;
  failedRequests: number;
  tokens: number;
  /** failedRequests / requests, null when the period has no requests. */
  errorRate: number | null;
}

export interface HomeUsage {
  /** Daily data covering the current and the previous HOME_USAGE_DAYS windows. */
  results: readonly DailyData[];
  current: HomePeriodTotals;
  previous: HomePeriodTotals;
  loading: boolean;
  failed: boolean;
  budget: number | null;
  retry: () => void;
}

const periodTotals = (results: readonly DailyData[]): HomePeriodTotals => {
  const spend = results.reduce((sum, day) => sum + day.metrics.spend, 0);
  const requests = results.reduce((sum, day) => sum + day.metrics.api_requests, 0);
  const failedRequests = results.reduce((sum, day) => sum + day.metrics.failed_requests, 0);
  const tokens = results.reduce((sum, day) => sum + day.metrics.total_tokens, 0);
  return { spend, requests, failedRequests, tokens, errorRate: requests > 0 ? failedRequests / requests : null };
};

/** Current and previous HOME_USAGE_DAYS windows of the signed-in user's view of usage: deployment-wide for admins, their own otherwise. */
export function useHomeUsage(): HomeUsage {
  const { accessToken, userRole, userId } = useAuthorized();
  const { data: currentUser } = useCurrentUser();
  const isAdmin = all_admin_roles.includes(userRole || "");
  const [attempt, setAttempt] = useState(0);
  const range = useMemo(() => {
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - FETCH_DAYS * 24 * 60 * 60 * 1000);
    return { startTime, endTime };
  }, []);

  const request = useMemo<DailyActivityRequest | null>(
    () =>
      accessToken && (isAdmin || userId)
        ? { accessToken, ...range, entityIds: isAdmin ? null : [userId as string] }
        : null,
    [accessToken, isAdmin, range, userId],
  );
  const { data, loading, failed } = useAggregatedDailyActivity({
    fetch: () => ENTITY_API.user.aggregated(request as DailyActivityRequest),
    enabled: request !== null,
    deps: [accessToken, isAdmin, userId, range.startTime.toISOString(), attempt],
  });

  const results = useMemo(() => toDailyData(data), [data]);
  const { current, previous } = useMemo(() => {
    const sorted = [...results].sort((a, b) => a.date.localeCompare(b.date));
    const split = Math.max(0, sorted.length - HOME_USAGE_DAYS);
    return {
      previous: periodTotals(sorted.slice(0, split)),
      current: periodTotals(sorted.slice(split)),
    };
  }, [results]);

  return {
    results,
    current,
    previous,
    loading,
    failed,
    budget: currentUser?.max_budget ?? null,
    retry: () => setAttempt((n) => n + 1),
  };
}
