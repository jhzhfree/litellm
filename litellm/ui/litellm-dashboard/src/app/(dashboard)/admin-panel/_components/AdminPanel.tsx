import { PageContent } from "@/components/shared/Page";
import { PageHeader, PageHeaderTitle, PageHeaderDescription } from "@/components/shared/PageHeader";
import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import { LensExclusions } from "@/components/lens/LensExclusions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings } from "lucide-react";
import React from "react";
import { useTranslation } from "react-i18next";
import SCIMConfig from "@/components/SCIM";
import LoggingSettings from "@/components/Settings/AdminSettings/LoggingSettings/LoggingSettings";
import SSOSettings from "@/components/Settings/AdminSettings/SSOSettings/SSOSettings";
import UISettings from "@/components/Settings/AdminSettings/UISettings/UISettings";
import TeamAdminEditableFieldsSettings from "@/components/Settings/AdminSettings/UISettings/TeamAdminEditableFieldsSettings";
import UserBannerSettings from "@/components/Settings/AdminSettings/UserBannerSettings/UserBannerSettings";
import CyberArk from "@/components/Settings/AdminSettings/CyberArk/CyberArk";
import HashicorpVault from "@/components/Settings/AdminSettings/HashicorpVault/HashicorpVault";
import PluginSettings from "@/components/Settings/AdminSettings/PluginSettings/PluginSettings";
import WebSearchInterceptionSettings from "@/components/Settings/AdminSettings/WebSearchInterceptionSettings/WebSearchInterceptionSettings";
import { isProxyAdminRole } from "@/utils/roles";

interface AdminPanelProps {
  proxySettings?: any;
}

const AdminPanel: React.FC<AdminPanelProps> = ({ proxySettings }) => {
  const { t } = useTranslation();
  const { accessToken, userId: userID, userRole, isViewOnly } = useAuthorized();

  const tabItems = [
    {
      key: "sso-settings",
      label: t("adminPanel.page.tabs.ssoSettings"),
      children: <SSOSettings />,
    },
    {
      key: "scim",
      label: "SCIM",
      children: <SCIMConfig accessToken={accessToken} userID={userID} proxySettings={proxySettings} />,
    },
    {
      key: "ui-settings",
      label: t("adminPanel.page.tabs.uiSettings"),
      children: (
        <div className="flex flex-col gap-4">
          <UISettings />
          <TeamAdminEditableFieldsSettings />
          <UserBannerSettings />
        </div>
      ),
    },
    {
      key: "logging-settings",
      label: t("adminPanel.page.tabs.loggingSettings"),
      children: <LoggingSettings />,
    },
    ...(userID && isProxyAdminRole(userRole) && !isViewOnly
      ? [{ key: "lens-settings", label: t("lensPrivacy.settingsTab"), children: <LensExclusions adminId={userID} /> }]
      : []),
    {
      key: "hashicorp-vault",
      label: "Hashicorp Vault",
      children: <HashicorpVault />,
    },
    {
      key: "cyberark",
      label: "CyberArk Conjur",
      children: <CyberArk />,
    },
    {
      key: "plugins",
      label: t("adminPanel.page.tabs.plugins"),
      children: <PluginSettings />,
    },
    {
      key: "web-search-interception",
      label: t("adminPanel.page.tabs.webSearchInterception"),
      children: <WebSearchInterceptionSettings />,
    },
  ];

  return (
    <PageContent>
      <PageHeader>
        <PageHeaderTitle>
          <Settings />
          {t("shell.nav.items.adminSettings")}
        </PageHeaderTitle>
        <PageHeaderDescription>{t("adminPanel.page.subtitle")}</PageHeaderDescription>
      </PageHeader>
      <Tabs defaultValue={tabItems[0].key} className="gap-6">
        <TabsList variant="line" className="h-auto max-w-full justify-start overflow-x-auto">
          {tabItems.map((item) => (
            <TabsTrigger key={item.key} value={item.key} className="flex-none">
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabItems.map((item) => (
          <TabsContent key={item.key} value={item.key}>
            {item.children}
          </TabsContent>
        ))}
      </Tabs>
    </PageContent>
  );
};

export default AdminPanel;
