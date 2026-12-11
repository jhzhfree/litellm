"use client";

import CurrencyField from "@/components/SidebarAccountMenu/CurrencyField";
import LanguageField from "@/components/SidebarAccountMenu/LanguageField";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "react-i18next";

export default function BasicSettingsPage() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle>{t("shell.nav.items.basicSettings")}</CardTitle>
          <CardDescription>{t("basicSettings.page.description")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 px-3">
          <LanguageField />
          <CurrencyField />
        </CardContent>
      </Card>
    </div>
  );
}
