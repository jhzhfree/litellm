"use client";

import useProxySettings from "@/app/(dashboard)/hooks/proxySettings/useProxySettings";
import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import { useLogout } from "@/app/(dashboard)/hooks/useLogout";
import { useTerminology } from "@/contexts/TerminologyContext";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sidebar,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarSeparator,
  sidebarMenuButtonVariants,
} from "@/components/shared/Sidebar";
import { ChevronRight, ExternalLink, PanelLeftClose, PanelLeftOpen, ShieldCheck, Activity } from "lucide-react";
import Link from "next/link";
import ViewSwitcher from "@/components/Navbar/ViewSwitcher";
import { AriaSidebarLink } from "@/components/liteadmin/LiteAdmin";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cva.config";
import SidebarAccountMenu from "./SidebarAccountMenu/SidebarAccountMenu";
import SidebarUsageCard from "./SidebarUsageCard";
import { SidebarBrand } from "@/components/shared/SidebarBrand";
import { uiHref } from "@/utils/uiHref";
import { useVisibleMenuGroups } from "@/components/nav/useVisibleMenuGroups";
import {
  findMenuItemKey,
  findParentKey,
  getBreadcrumb,
  groupText,
  labelText,
  menuGroups,
  NAV_REGION_GROUPS,
  routeForPathname,
  routeOf,
  sectionText,
  visibleMenuGroups,
  type MenuGroup,
  type MenuItem,
  type MenuVisibilityContext,
  type NavRegionKey,
} from "@/components/nav/MenuConfig";
import { isAdminRole, isProxyAdminRole } from "@/utils/roles";

export type { MenuItem, MenuGroup, MenuVisibilityContext, NavRegionKey };
export { menuGroups, visibleMenuGroups, getBreadcrumb, groupText, labelText, sectionText, routeOf };

interface SidebarProps {
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  regionKey?: NavRegionKey | null;
  showBrand?: boolean;
  enabledPagesInternalUsers?: string[] | null;
  enableProjectsUI?: boolean;
  disableAgentsForInternalUsers?: boolean;
  allowAgentsForTeamAdmins?: boolean;
  disableVectorStoresForInternalUsers?: boolean;
  allowVectorStoresForTeamAdmins?: boolean;
}

// Keeps parent groups expanded: the active page's parent follows navigation and
// entering the admin region exposes the settings submenus outright, matching how
// flat groups like access control render. Uses the "adjust state during render"
// pattern rather than an effect (avoids a setState-in-effect render cascade).
function useExpandedGroups(currentRoute: string, regionKey: NavRegionKey | null) {
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => {
    const parents = new Set<string>();
    const parent = findParentKey(currentRoute);
    if (parent) parents.add(parent);
    if (regionKey === "admin") parents.add("settings");
    return parents;
  });

  const [prevRoute, setPrevRoute] = useState(currentRoute);
  if (currentRoute !== prevRoute) {
    setPrevRoute(currentRoute);
    const parent = findParentKey(currentRoute);
    if (parent && !openGroups.has(parent)) {
      setOpenGroups((prev) => new Set(prev).add(parent));
    }
  }

  const [prevRegionKey, setPrevRegionKey] = useState<NavRegionKey | null>(regionKey);
  if (regionKey !== prevRegionKey) {
    setPrevRegionKey(regionKey);
    if (regionKey === "admin" && !openGroups.has("settings")) {
      setOpenGroups((prev) => new Set(prev).add("settings"));
    }
  }

  return { openGroups, setOpenGroups };
}

const Sidebar_: React.FC<SidebarProps> = ({
  collapsed = false,
  onToggleCollapsed,
  regionKey = null,
  showBrand = true,
  enabledPagesInternalUsers,
  enableProjectsUI,
  disableAgentsForInternalUsers,
  allowAgentsForTeamAdmins,
  disableVectorStoresForInternalUsers,
  allowVectorStoresForTeamAdmins,
}) => {
  const { t } = useTranslation();
  const { userId, accessToken, userRole, isViewOnly } = useAuthorized();
  const canManageSystems = isProxyAdminRole(userRole) && !isViewOnly;
  const settings = useProxySettings(canManageSystems ? accessToken : null);
  const identityAdminUrl = settings.LITELLM_UI_IDENTITY_ADMIN_URL ?? settings.AI_GATEWAY_UI_IDENTITY_ADMIN_URL;
  const prometheusUrl = settings.LITELLM_UI_PROMETHEUS_URL ?? settings.AI_GATEWAY_UI_PROMETHEUS_URL;
  const term = useTerminology();
  const labelOf = (item: MenuItem) => (typeof item.label === "string" ? term(labelText(item)) : item.label);
  const logout = useLogout(accessToken);

  const currentRoute = routeForPathname(usePathname());
  const selectedKey = currentRoute === "aria" ? null : findMenuItemKey(currentRoute);

  const { openGroups, setOpenGroups } = useExpandedGroups(currentRoute, regionKey);

  const sidebarVisibilityOverrides: Partial<MenuVisibilityContext> = {
    enabledPagesInternalUsers,
    enableProjectsUI,
    disableAgentsForInternalUsers,
    allowAgentsForTeamAdmins,
    disableVectorStoresForInternalUsers,
    allowVectorStoresForTeamAdmins,
  };
  const visibleGroups = useVisibleMenuGroups(sidebarVisibilityOverrides);

  const groupsWithManagementLinks = useMemo(() => {
    if (!canManageSystems) return visibleGroups;
    const managementLinks: MenuItem[] = [
      {
        key: "identity-platform-console",
        page: "identity-platform-console",
        label: "shell.nav.items.identityPlatform",
        icon: <ShieldCheck strokeWidth={1.75} />,
        external_url: identityAdminUrl ?? undefined,
      },
      {
        key: "prometheus-console",
        page: "prometheus-console",
        label: "shell.nav.items.prometheus",
        icon: <Activity strokeWidth={1.75} />,
        external_url: prometheusUrl ?? undefined,
      },
    ].filter((item) => item.external_url);
    return visibleGroups.map((group) =>
      group.groupLabel === "SETTINGS"
        ? {
            ...group,
            items: group.items.map((item) =>
              item.key === "settings" ? { ...item, children: [...(item.children ?? []), ...managementLinks] } : item,
            ),
          }
        : group,
    );
  }, [canManageSystems, identityAdminUrl, prometheusUrl, visibleGroups]);

  const regionGroups: readonly string[] | null =
    regionKey && regionKey !== "home" ? NAV_REGION_GROUPS[regionKey] : null;

  const groupsToRender = useMemo(
    () =>
      regionGroups
        ? groupsWithManagementLinks.filter((group) => regionGroups.includes(group.groupLabel))
        : groupsWithManagementLinks,
    [regionGroups, groupsWithManagementLinks],
  );

  const toggleGroup = (key: string) => {
    if (collapsed) {
      onToggleCollapsed?.();
      setOpenGroups((prev) => new Set(prev).add(key));
      return;
    }
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const renderLeaf = (item: MenuItem, isChild: boolean) => {
    const active = selectedKey === item.key;
    const size = isChild ? "sub" : "default";
    const label = <span className="flex-1 truncate group-data-[collapsed=true]/sidebar:hidden">{labelOf(item)}</span>;

    if (item.external_url) {
      return (
        <a
          key={item.key}
          href={item.external_url}
          target="_blank"
          rel="noopener noreferrer"
          title={collapsed ? term(labelText(item)) : undefined}
          data-active={active || undefined}
          className={cn(sidebarMenuButtonVariants({ isActive: active, size }))}
        >
          {item.icon}
          {label}
          <ExternalLink className="size-3.5 shrink-0 opacity-70 group-data-[collapsed=true]/sidebar:hidden" />
        </a>
      );
    }

    return (
      <Link
        key={item.key}
        href={uiHref(routeOf(item))}
        title={collapsed ? term(labelText(item)) : undefined}
        data-active={active || undefined}
        className={cn(sidebarMenuButtonVariants({ isActive: active, size }))}
      >
        {item.icon}
        {label}
      </Link>
    );
  };

  const renderItem = (item: MenuItem) => {
    const isGroup = !!item.children && item.children.length > 0;
    if (!isGroup) {
      return <SidebarMenuItem key={item.key}>{renderLeaf(item, false)}</SidebarMenuItem>;
    }

    const active = selectedKey === item.key;
    const open = openGroups.has(item.key);
    return (
      <SidebarMenuItem key={item.key}>
        <SidebarMenuButton
          isActive={active}
          aria-expanded={open}
          onClick={() => toggleGroup(item.key)}
          title={collapsed ? term(labelText(item)) : undefined}
        >
          {item.icon}
          <span className="flex-1 truncate group-data-[collapsed=true]/sidebar:hidden">{labelOf(item)}</span>
          <ChevronRight
            className={cn(
              "size-4 shrink-0 transition-transform group-data-[collapsed=true]/sidebar:hidden",
              open && "rotate-90",
            )}
          />
        </SidebarMenuButton>
        {open && (
          <SidebarMenuSub>
            {item.children!.map((child) => (
              <SidebarMenuItem key={child.key}>{renderLeaf(child, true)}</SidebarMenuItem>
            ))}
          </SidebarMenuSub>
        )}
      </SidebarMenuItem>
    );
  };

  const collapsedToggle = onToggleCollapsed && !showBrand && (
    <SidebarHeader className="h-14 border-b border-border">
      <div className="flex items-center justify-end px-3">
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? t("shell.navbar.expandSidebar") : t("shell.navbar.collapseSidebar")}
          className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
      </div>
    </SidebarHeader>
  );

  return (
    <Sidebar collapsed={collapsed}>
      {showBrand ? (
        <SidebarBrand
          accessToken={accessToken}
          homeLabel={t("shell.nav.homeLink")}
          collapsed={collapsed}
          onToggleCollapsed={onToggleCollapsed}
        />
      ) : (
        collapsedToggle
      )}

      <div className="space-y-1 px-3 pt-3 pb-1">
        <ViewSwitcher className="h-9 w-full max-w-none justify-start shadow-none group-data-[collapsed=true]/sidebar:size-9 group-data-[collapsed=true]/sidebar:justify-center group-data-[collapsed=true]/sidebar:p-0 [&_[data-slot=workspace-label]]:flex-1 [&_[data-slot=workspace-label]]:text-left group-data-[collapsed=true]/sidebar:[&_[data-slot=workspace-label]]:hidden" />
        <AriaSidebarLink active={currentRoute === "aria"} />
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <nav className="flex flex-col gap-0.5 px-3 pb-3">
          {groupsToRender.map((group, gi) => (
            <SidebarGroup key={group.groupLabel}>
              {gi > 0 && <SidebarSeparator className="hidden group-data-[collapsed=true]/sidebar:block" />}
              <SidebarGroupLabel>{term(groupText(group.groupLabel))}</SidebarGroupLabel>
              <SidebarMenu>{group.items.map((item) => renderItem(item))}</SidebarMenu>
            </SidebarGroup>
          ))}
        </nav>
      </ScrollArea>

      <SidebarFooter>
        {isAdminRole(userRole) && (
          <SidebarUsageCard
            accessToken={accessToken}
            collapsed={collapsed}
            onExpandRail={() => onToggleCollapsed?.()}
          />
        )}
        <SidebarAccountMenu onLogout={logout} collapsed={collapsed} />
      </SidebarFooter>
    </Sidebar>
  );
};

export default Sidebar_;
