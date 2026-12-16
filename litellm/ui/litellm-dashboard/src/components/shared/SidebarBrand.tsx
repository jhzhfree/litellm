"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen } from "@/components/nav/NavIcons";
import { Button } from "@/components/ui/button";
import { SidebarHeader } from "@/components/shared/Sidebar";
import { BrandMark } from "@/components/shared/BrandMark";
import { productNames } from "@/i18n/untranslated/productNames";
import { uiHref } from "@/utils/uiHref";

export function SidebarBrand({
  homeHref = uiHref(""),
  homeLabel,
  collapsed = false,
  onToggleCollapsed,
  onHomeClick,
}: {
  accessToken?: string | null;
  homeHref?: string;
  homeLabel?: string;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  onHomeClick?: () => void;
}) {
  const { t } = useTranslation();
  const brandName = t("shell.brand.name", { defaultValue: productNames.liteLLM });
  const linkLabel = homeLabel ?? brandName;
  return (
    <SidebarHeader className="h-14 border-b border-border group-data-[collapsed=true]/sidebar:h-auto group-data-[collapsed=true]/sidebar:py-2">
      <div className="flex items-center justify-between gap-2 group-data-[collapsed=true]/sidebar:flex-col group-data-[collapsed=true]/sidebar:gap-1">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href={homeHref}
            onClick={onHomeClick}
            className="flex min-w-0 items-center gap-2.5"
            aria-label={brandName}
          >
            <BrandMark collapsed={collapsed} />
          </Link>
        </div>
        {onToggleCollapsed && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? t("shell.navbar.expandSidebar") : t("shell.navbar.collapseSidebar")}
            className="flex-none text-muted-foreground group-data-[collapsed=true]/sidebar:size-9"
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
        )}
      </div>
    </SidebarHeader>
  );
}
