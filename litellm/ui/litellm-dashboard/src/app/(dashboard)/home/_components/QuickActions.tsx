"use client";

import { Activity, ArrowUpRight, BarChart3, KeyRound, Network, Users, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Card } from "@/components/ui/card";
import { uiHref } from "@/utils/uiHref";

const QUICK_ACTIONS = [
  { key: "virtualKeys", route: "api-keys", icon: <KeyRound className="size-5" strokeWidth={1.75} /> },
  { key: "models", route: "models-and-endpoints", icon: <Network className="size-5" strokeWidth={1.75} /> },
  { key: "usage", route: "usage", icon: <BarChart3 className="size-5" strokeWidth={1.75} /> },
  { key: "logs", route: "logs", icon: <Activity className="size-5" strokeWidth={1.75} /> },
  { key: "teams", route: "teams", icon: <Users className="size-5" strokeWidth={1.75} /> },
  { key: "budgets", route: "budgets", icon: <Wallet className="size-5" strokeWidth={1.75} /> },
] as const;

// Workbench shortcuts to the core governance modules. The routes mirror the
// primary nav so every destination stays reachable from the home page.
export default function QuickActions({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="home-quick-actions" data-testid="home-quick-actions" className={className}>
      <h2 id="home-quick-actions" className="text-lg font-semibold">
        {t("home.page.quickActions.title")}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {QUICK_ACTIONS.map((action) => (
          <a key={action.key} href={uiHref(action.route)} className="group">
            <Card className="h-full flex-row items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40">
              <span className="flex size-10 flex-none items-center justify-center rounded-md bg-muted">
                {action.icon}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-sm font-semibold">
                  {t(`home.page.quickActions.${action.key}.label` as const)}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {t(`home.page.quickActions.${action.key}.description` as const)}
                </span>
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Card>
          </a>
        ))}
      </div>
    </section>
  );
}
