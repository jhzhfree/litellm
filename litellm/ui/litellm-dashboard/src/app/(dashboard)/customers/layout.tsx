"use client";

import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { AlertTriangle } from "lucide-react";
import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { $api } from "@/lib/http/api";

export default function CustomersLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { accessToken } = useAuthorized();
  const { data: limits } = $api.useQuery(
    "get",
    "/management/v1/customer_portal/limits",
    {},
    {
      enabled: Boolean(accessToken),
    },
  );

  return (
    <>
      {limits?.limits_apply && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            <Trans
              i18nKey="customerPortal.limits.byline"
              components={{
                enterprise: <span className="font-medium" />,
              }}
            />
          </p>
          {limits.any_limit_reached && (
            <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
              <AlertTriangle />
              <AlertTitle>{t("customerPortal.limits.reachedTitle")}</AlertTitle>
              <AlertDescription>
                <p>{t("customerPortal.limits.reachedDescription")}</p>
                <span className="text-sm font-medium">{t("customerPortal.limits.upgrade")}</span>
              </AlertDescription>
            </Alert>
          )}
        </div>
      )}
      {children}
    </>
  );
}
