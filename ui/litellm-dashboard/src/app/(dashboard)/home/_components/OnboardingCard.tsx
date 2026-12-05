"use client";

import { Circle, CircleCheckBig, ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useKeys } from "@/app/(dashboard)/hooks/keys/useKeys";
import { useAllProxyModels } from "@/app/(dashboard)/hooks/models/useModels";
import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import { Card } from "@/components/ui/card";
import { uiHref } from "@/utils/uiHref";
import { cn } from "@/lib/cva.config";
import type { HomeUsage } from "./useHomeUsage";

// Getting-started checklist whose steps resolve from real deployment state:
// keys that exist, models that are configured, traffic that has flowed.
export default function OnboardingCard({ usage }: { usage: HomeUsage }) {
  const { t } = useTranslation();
  const { accessToken } = useAuthorized();
  const { data: keys } = useKeys(1, 1, {}, { enabled: Boolean(accessToken) });
  const { data: models } = useAllProxyModels();

  const hasKeys = (keys?.total_count ?? 0) > 0;
  const hasModels = (models?.data.length ?? 0) > 0;
  const hasTraffic = usage.current.requests > 0;
  const steps = [
    { key: "createKey", done: hasKeys, href: uiHref("api-keys?create=true") },
    { key: "configureModel", done: hasModels, href: uiHref("models-and-endpoints?tab=add") },
    { key: "sendRequest", done: hasTraffic, href: uiHref("api-reference") },
  ] as const;
  if (steps.every((step) => step.done)) return null;

  return (
    <Card className="gap-0 px-4 py-3.5" data-testid="home-onboarding">
      <h2 className="text-sm font-semibold">{t("home.page.onboarding.title")}</h2>
      <ol className="m-0 grid list-none gap-1.5 p-0 sm:grid-cols-3">
        {steps.map((step) => (
          <li key={step.key}>
            <a
              href={step.href}
              className={cn(
                "group flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-muted/40",
                step.done && "text-muted-foreground",
              )}
            >
              {step.done ? (
                <CircleCheckBig className="size-4 shrink-0 text-success" aria-hidden />
              ) : (
                <Circle className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              )}
              <span className="flex-1 truncate">{t(`home.page.onboarding.${step.key}` as const)}</span>
              <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </a>
          </li>
        ))}
      </ol>
    </Card>
  );
}
