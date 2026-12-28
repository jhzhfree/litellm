"use client";

import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface DeprecationBannerProps {
  featureName: string;
}

export const DeprecationBanner: React.FC<DeprecationBannerProps> = ({ featureName }) => {
  const { t } = useTranslation();
  return (
    <Alert className="mb-4">
      <Info />
      <AlertTitle>{t("shell.deprecationBanner.title", { featureName })}</AlertTitle>
      <AlertDescription>
        <Trans
          i18nKey="shell.deprecationBanner.description"
          components={{
            feature: <>{featureName}</>,
          }}
        />
      </AlertDescription>
    </Alert>
  );
};
