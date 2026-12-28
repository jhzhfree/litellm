import { canViewProjectsPage, projectReaderRoles } from "@/app/(dashboard)/hooks/projects/projectAccess";
import { ENTERPRISE_NAV_KEYS } from "@/config/enterpriseFeatures";
import type { ParseKeys } from "i18next";
import React from "react";
import { Trans } from "react-i18next";
import {
  Activity,
  Aperture,
  BarChart3,
  Bell,
  Blocks,
  Bot,
  BookOpen,
  Building2,
  Boxes,
  Database,
  FileText,
  FlaskConical,
  Folder,
  HeartPulse,
  House,
  KeyRound,
  Dashboard,
  LayoutGrid,
  Network,
  Palette,
  PiggyBank,
  PlayCircle,
  Route,
  ScrollText,
  Search,
  Server,
  SettingsIcon,
  Shield,
  ShieldCheck,
  Tags,
  Terminal,
  Trophy,
  User,
  Users,
  Wallet,
  Wrench,
  Workflow,
} from "@/components/nav/NavIcons";
import BetaBadge from "@/components/BetaBadge";
import i18n from "@/i18n/i18n";
import { routeSegmentForPathname } from "@/utils/uiHref";
import { rolesWithCapability } from "@/utils/capabilities";
import {
  all_admin_roles,
  formatUserRole,
  internalUserRoles,
  isAdminRole,
  rolesAllowedToViewWriteScopedPages,
  rolesWithWriteAccess,
  proxyAdminTierRoles,
} from "@/utils/roles";

const ICON = { strokeWidth: 1.75 } as const;

export interface MenuItem {
  key: string;
  page: string;
  route?: string;
  label: string | React.ReactNode;
  roles?: string[];
  children?: MenuItem[];
  icon?: React.ReactNode;
  external_url?: string;
}

export interface MenuGroup {
  groupLabel: string;
  items: MenuItem[];
  roles?: string[];
}

export interface MenuVisibilityContext {
  userRole: string;
  isViewOnly: boolean;
  isOrgAdmin: boolean;
  isTeamAdmin: boolean;
  enabledPagesInternalUsers?: string[] | null;
  enableProjectsUI?: boolean;
  disableAgentsForInternalUsers?: boolean;
  allowAgentsForTeamAdmins?: boolean;
  disableVectorStoresForInternalUsers?: boolean;
  allowVectorStoresForTeamAdmins?: boolean;
  enterpriseEnabled?: boolean;
}

const adminPageVisibility = (item: MenuItem, context: MenuVisibilityContext, isAdmin: boolean): boolean | null => {
  if (item.key !== "organizations" && item.key !== "users") return null;
  const hasRoleAccess = !item.roles || item.roles.includes(context.userRole) || context.isOrgAdmin;
  if (!hasRoleAccess) return false;
  if (!isAdmin && context.enabledPagesInternalUsers != null) {
    return context.enabledPagesInternalUsers.includes(item.page);
  }
  return true;
};

const projectPageIsVisible = (item: MenuItem, context: MenuVisibilityContext): boolean => {
  if (item.key !== "projects") return true;
  if (!context.enableProjectsUI) return false;
  return canViewProjectsPage({
    userRole: context.userRole,
    isOrgAdmin: context.isOrgAdmin,
    isTeamAdmin: context.isTeamAdmin,
  });
};

const pageIsDisabledForInternalUsers = (
  item: MenuItem,
  pageKey: "agents" | "vector-stores",
  isAdmin: boolean,
  context: MenuVisibilityContext,
): boolean => {
  const isDisabled =
    pageKey === "agents" ? context.disableAgentsForInternalUsers : context.disableVectorStoresForInternalUsers;
  const allowedForTeamAdmins =
    pageKey === "agents" ? context.allowAgentsForTeamAdmins : context.allowVectorStoresForTeamAdmins;
  if (item.key !== pageKey || isAdmin || !isDisabled) return false;
  return !(allowedForTeamAdmins && context.isTeamAdmin);
};

const pageIsEnabledForInternalUser = (item: MenuItem, context: MenuVisibilityContext): boolean => {
  const enabledPages = context.enabledPagesInternalUsers;
  if (enabledPages == null) return true;
  if (item.children?.some((child) => enabledPages.includes(child.page))) return true;
  return enabledPages.includes(item.page);
};

const menuItemIsVisible = (item: MenuItem, context: MenuVisibilityContext, isAdmin: boolean): boolean => {
  if (item.children && item.children.length === 0) return false;
  if (item.key === "llm-playground" && context.isViewOnly) return false;
  const adminVisibility = adminPageVisibility(item, context, isAdmin);
  if (adminVisibility !== null) return adminVisibility;
  if (!projectPageIsVisible(item, context)) return false;
  if (pageIsDisabledForInternalUsers(item, "agents", isAdmin, context)) return false;
  if (pageIsDisabledForInternalUsers(item, "vector-stores", isAdmin, context)) return false;
  if (item.roles && !item.roles.includes(context.userRole)) return false;
  if (!isAdmin && context.enabledPagesInternalUsers != null) return pageIsEnabledForInternalUser(item, context);
  return true;
};

export const visibleMenuGroups = (
  groups: readonly MenuGroup[],
  context: MenuVisibilityContext,
  cockpitUrl: string | null = null,
): MenuGroup[] => {
  const isAdmin = isAdminRole(context.userRole);
  const filterItems = (items: MenuItem[]): MenuItem[] =>
    items
      .map((item) => ({ ...item, children: item.children ? filterItems(item.children) : undefined }))
      .filter((item) => context.enterpriseEnabled || !ENTERPRISE_NAV_KEYS.has(item.key))
      .filter((item) => menuItemIsVisible(item, context, isAdmin));

  const visible = groups
    .filter((group) => !group.roles || group.roles.includes(context.userRole))
    .map((group) => ({ groupLabel: group.groupLabel, items: filterItems(group.items) }))
    .filter((group) => group.items.length > 0);

  if (!cockpitUrl || !isAdmin) return visible;
  return visible.map((group) =>
    group.groupLabel === "system-management"
      ? {
          ...group,
          items: [
            ...group.items,
            {
              key: "cockpit",
              page: "cockpit",
              label: "shell.nav.items.cockpit",
              icon: <Dashboard {...ICON} />,
              external_url: cockpitUrl,
              roles: all_admin_roles,
            },
          ],
        }
      : group,
  );
};

export const menuGroups: MenuGroup[] = [
  {
    groupLabel: "overview",
    items: [
      { key: "home", page: "home", label: "shell.nav.items.home", icon: <House {...ICON} /> },
      {
        key: "new_usage",
        page: "new_usage",
        route: "usage",
        icon: <BarChart3 {...ICON} />,
        roles: [...all_admin_roles, ...internalUserRoles],
        label: "shell.nav.items.usage",
      },
      {
        key: "alerts",
        page: "alerts",
        label: "shell.nav.items.alerts",
        icon: <Bell {...ICON} />,
        roles: rolesWithCapability("viewGlobalSpend"),
      },
      {
        key: "model-insights",
        page: "model-insights",
        icon: <Trophy {...ICON} />,
        roles: all_admin_roles,
        label: (
          <span className="flex items-center gap-2">
            <Trans i18nKey="shell.nav.items.modelLeaderboard" /> <BetaBadge />
          </span>
        ),
      },
    ],
  },
  {
    groupLabel: "model-resources",
    items: [
      {
        key: "models",
        page: "models",
        route: "models-and-endpoints",
        label: "shell.nav.items.modelsAndEndpoints",
        icon: <Network {...ICON} />,
        roles: rolesAllowedToViewWriteScopedPages,
      },
      {
        key: "llm-playground",
        page: "llm-playground",
        route: "playground",
        label: "shell.nav.items.playground",
        icon: <PlayCircle {...ICON} />,
        roles: rolesWithWriteAccess,
      },
      {
        key: "model-hub-table",
        page: "model-hub-table",
        label: "shell.nav.items.aiHub",
        icon: <LayoutGrid {...ICON} />,
      },
      {
        key: "mcp-servers",
        page: "mcp-servers",
        label: "shell.nav.items.mcpServers",
        icon: <Server {...ICON} />,
      },
      {
        key: "skills",
        page: "skills",
        label: "shell.nav.items.skills",
        icon: <Blocks {...ICON} />,
        roles: [...all_admin_roles, ...internalUserRoles, formatUserRole("org_admin")],
      },
      {
        key: "caching",
        page: "caching",
        label: "shell.nav.items.responseCache",
        icon: <Database {...ICON} />,
        roles: all_admin_roles,
      },
      {
        key: "tools",
        page: "tools",
        label: "shell.nav.items.tools",
        icon: <Wrench {...ICON} />,
        children: [
          {
            key: "search-tools",
            page: "search-tools",
            label: "shell.nav.items.searchTools",
            icon: <Search {...ICON} />,
          },
          {
            key: "vector-stores",
            page: "vector-stores",
            label: "shell.nav.items.vectorStores",
            icon: <Database {...ICON} />,
          },
        ],
      },
      {
        key: "experimental",
        page: "experimental",
        label: "shell.nav.items.experimental",
        icon: <FlaskConical {...ICON} />,
        children: [
          {
            key: "prompts",
            page: "prompts",
            label: "shell.nav.items.prompts",
            icon: <FileText {...ICON} />,
            roles: rolesWithCapability("viewPrompts"),
          },
          {
            key: "transform-request",
            page: "transform-request",
            label: "shell.nav.items.apiPlayground",
            icon: <Terminal {...ICON} />,
            roles: [...all_admin_roles, ...internalUserRoles],
          },
          {
            key: "tag-management",
            page: "tag-management",
            label: "shell.nav.items.tagManagement",
            icon: <Tags {...ICON} />,
            roles: all_admin_roles,
          },
        ],
      },
      {
        key: "learning-resources",
        page: "learning-resources",
        label: "shell.nav.items.learningResources",
        icon: <BookOpen {...ICON} />,
        external_url: "/docs",
      },
    ],
  },
  {
    groupLabel: "access-management",
    items: [
      { key: "api-keys", page: "api-keys", label: "shell.nav.items.virtualKeys", icon: <KeyRound {...ICON} /> },
      { key: "teams", page: "teams", label: "shell.nav.items.teams", icon: <Users {...ICON} /> },
      {
        key: "projects",
        page: "projects",
        label: (
          <span className="flex items-center gap-2">
            <Trans i18nKey="shell.nav.items.projects" /> <BetaBadge />
          </span>
        ),
        icon: <Folder {...ICON} />,
        roles: [...projectReaderRoles],
      },
      {
        key: "agentic",
        page: "agentic",
        label: "shell.nav.items.agentic",
        icon: <Bot {...ICON} />,
        children: [
          {
            key: "agents",
            page: "agents",
            label: "shell.nav.items.agents",
            icon: <Bot {...ICON} />,
            roles: rolesAllowedToViewWriteScopedPages,
          },
          {
            key: "workflows",
            page: "workflows",
            label: "shell.nav.items.workflowRuns",
            icon: <Workflow {...ICON} />,
            roles: rolesWithCapability("viewWorkflowRuns"),
          },
          {
            key: "memory",
            page: "memory",
            label: "shell.nav.items.memory",
            icon: <Database {...ICON} />,
            roles: rolesWithCapability("viewMemory"),
          },
        ],
      },
      {
        key: "users",
        page: "users",
        label: "shell.nav.items.internalUsers",
        icon: <User {...ICON} />,
        roles: all_admin_roles,
      },
      {
        key: "organizations",
        page: "organizations",
        label: "shell.nav.items.organizations",
        icon: <Building2 {...ICON} />,
        roles: all_admin_roles,
      },
      {
        key: "access-groups",
        page: "access-groups",
        label: "shell.nav.items.accessGroups",
        icon: <Boxes {...ICON} />,
        roles: all_admin_roles,
      },
    ],
  },
  {
    groupLabel: "traffic-governance",
    items: [
      {
        key: "policies",
        page: "policies",
        label: "shell.nav.items.policies",
        icon: <ScrollText {...ICON} />,
        roles: rolesWithCapability("viewPolicies"),
      },
      {
        key: "router-settings",
        page: "router-settings",
        label: "shell.nav.items.routerSettings",
        icon: <Route {...ICON} />,
        roles: all_admin_roles,
      },
      {
        key: "cost-optimization",
        page: "cost-optimization",
        icon: <PiggyBank {...ICON} />,
        roles: [...all_admin_roles, ...internalUserRoles],
        label: "shell.nav.items.costOptimization",
      },
    ],
  },
  {
    groupLabel: "security-governance",
    items: [
      { key: "guardrails", page: "guardrails", label: "shell.nav.items.guardrails", icon: <Shield {...ICON} /> },
      {
        key: "guardrails-monitor",
        page: "guardrails-monitor",
        label: "shell.nav.items.guardrailsMonitor",
        icon: <HeartPulse {...ICON} />,
        roles: rolesWithCapability("viewGuardrailUsage"),
      },
      {
        key: "tool-policies",
        page: "tool-policies",
        label: "shell.nav.items.toolPolicies",
        icon: <ShieldCheck {...ICON} />,
        roles: rolesWithCapability("viewToolPolicies"),
      },
    ],
  },
  {
    groupLabel: "cost-operations",
    items: [
      {
        key: "budgets",
        page: "budgets",
        label: "shell.nav.items.budgets",
        icon: <Wallet {...ICON} />,
        roles: all_admin_roles,
      },
      {
        key: "cost-tracking",
        page: "cost-tracking",
        label: "shell.nav.items.costTracking",
        icon: <BarChart3 {...ICON} />,
        roles: all_admin_roles,
      },
    ],
  },
  {
    groupLabel: "audit-observability",
    items: [
      { key: "logs", page: "logs", label: "shell.nav.items.logs", icon: <Activity {...ICON} /> },
      {
        key: "lens",
        page: "lens",
        label: (
          <span className="flex items-center gap-2">
            <Trans i18nKey="shell.nav.items.lens" /> <BetaBadge />
          </span>
        ),
        icon: <Aperture {...ICON} />,
      },
      {
        key: "logging-and-alerts",
        page: "logging-and-alerts",
        label: "shell.nav.items.loggingAndAlerts",
        icon: <Bell {...ICON} />,
        roles: all_admin_roles,
      },
    ],
  },
  {
    groupLabel: "system-management",
    roles: all_admin_roles,
    items: [
      {
        key: "settings",
        page: "settings",
        label: "shell.nav.items.settings",
        icon: <SettingsIcon {...ICON} />,
        roles: all_admin_roles,
        children: [
          {
            key: "basic-settings",
            page: "basic-settings",
            label: "shell.nav.items.basicSettings",
            icon: <SettingsIcon {...ICON} />,
            roles: all_admin_roles,
          },
          {
            key: "admin-panel",
            page: "admin-panel",
            label: "shell.nav.items.adminSettings",
            icon: <SettingsIcon {...ICON} />,
            roles: all_admin_roles,
          },
          {
            key: "ui-theme",
            page: "ui-theme",
            label: "shell.nav.items.uiTheme",
            icon: <Palette {...ICON} />,
            roles: all_admin_roles,
          },
          {
            key: "telemetry",
            page: "telemetry",
            label: "shell.nav.items.telemetry",
            icon: <Activity {...ICON} />,
            roles: proxyAdminTierRoles,
          },
        ],
      },
    ],
  },
];

export type NavRegionKey =
  | "overview"
  | "model-resources"
  | "access-management"
  | "traffic-governance"
  | "security-governance"
  | "cost-operations"
  | "audit-observability"
  | "system-management";

export const NAV_REGION_KEYS: readonly NavRegionKey[] = [
  "overview",
  "model-resources",
  "access-management",
  "traffic-governance",
  "security-governance",
  "cost-operations",
  "audit-observability",
  "system-management",
];

export const NAV_REGION_GROUPS: Readonly<Record<NavRegionKey, readonly string[]>> = {
  overview: ["overview"],
  "model-resources": ["model-resources"],
  "access-management": ["access-management"],
  "traffic-governance": ["traffic-governance"],
  "security-governance": ["security-governance"],
  "cost-operations": ["cost-operations"],
  "audit-observability": ["audit-observability"],
  "system-management": ["system-management"],
};

const REGION_LABEL_KEYS: Readonly<Record<NavRegionKey, ParseKeys>> = {
  overview: "shell.nav.regions.overview",
  "model-resources": "shell.nav.regions.modelResources",
  "access-management": "shell.nav.regions.accessManagement",
  "traffic-governance": "shell.nav.regions.trafficGovernance",
  "security-governance": "shell.nav.regions.securityGovernance",
  "cost-operations": "shell.nav.regions.costOperations",
  "audit-observability": "shell.nav.regions.auditObservability",
  "system-management": "shell.nav.regions.systemManagement",
};

export const regionText = (region: NavRegionKey): string => i18n.t(REGION_LABEL_KEYS[region]);

const REGION_BY_GROUP: ReadonlyMap<string, NavRegionKey> = new Map(
  Object.entries(NAV_REGION_GROUPS).flatMap(([region, labels]) =>
    labels.map((label) => [label, region as NavRegionKey]),
  ),
);

const HOME_ROUTE = "home";

export const routeOf = (item: MenuItem): string => item.route ?? item.page;

export const routeForPathname = (pathname: string): string => routeSegmentForPathname(pathname) || HOME_ROUTE;

export const findParentKey = (route: string): string | null => {
  for (const group of menuGroups) {
    for (const item of group.items) {
      if (item.children?.some((c) => routeOf(c) === route)) return item.key;
    }
  }
  return null;
};

export const findMenuItemKey = (route: string): string => {
  for (const group of menuGroups) {
    for (const item of group.items) {
      if (routeOf(item) === route) return item.key;
      const child = item.children?.find((c) => routeOf(c) === route);
      if (child) return child.key;
    }
  }
  return HOME_ROUTE;
};

export const groupContainsRoute = (group: MenuGroup, route: string): boolean =>
  group.items.some((item) => routeOf(item) === route || item.children?.some((c) => routeOf(c) === route));

export const groupLabelForRoute = (groups: readonly MenuGroup[], route: string): string | null =>
  groups.find((group) => groupContainsRoute(group, route))?.groupLabel ?? null;

export const regionForRoute = (groups: readonly MenuGroup[], route: string): NavRegionKey => {
  const label = groupLabelForRoute(groups, route);
  return (label && REGION_BY_GROUP.get(label)) || "overview";
};

// First page of a region: the entry its top tab navigates to. A parent item
// (settings) is not itself a page, so its first child's route is used instead.
export const regionEntryRoute = (groups: readonly MenuGroup[], region: NavRegionKey): string | null => {
  if (region === "overview") return groups.some((g) => g.groupLabel === "overview") ? HOME_ROUTE : null;
  const regionGroups = NAV_REGION_GROUPS[region];
  const group = groups.find((candidate) => regionGroups.includes(candidate.groupLabel));
  const entry = group?.items[0];
  if (!entry) return null;
  return routeOf(entry.children?.length ? entry.children[0] : entry);
};

const GROUP_LABELS: Record<string, ParseKeys> = {
  overview: "shell.nav.groups.overview",
  "model-resources": "shell.nav.groups.modelResources",
  "access-management": "shell.nav.groups.accessManagement",
  "traffic-governance": "shell.nav.groups.trafficGovernance",
  "security-governance": "shell.nav.groups.securityGovernance",
  "cost-operations": "shell.nav.groups.costOperations",
  "audit-observability": "shell.nav.groups.auditObservability",
  "system-management": "shell.nav.groups.systemManagement",
};

export const groupText = (groupLabel: string): string =>
  Object.hasOwn(GROUP_LABELS, groupLabel) ? i18n.t(GROUP_LABELS[groupLabel]) : groupLabel;

const SECTION_DISPLAY: Record<string, ParseKeys> = {
  overview: "shell.nav.sections.overview",
  "model-resources": "shell.nav.sections.modelResources",
  "access-management": "shell.nav.sections.accessManagement",
  "traffic-governance": "shell.nav.sections.trafficGovernance",
  "security-governance": "shell.nav.sections.securityGovernance",
  "cost-operations": "shell.nav.sections.costOperations",
  "audit-observability": "shell.nav.sections.auditObservability",
  "system-management": "shell.nav.sections.systemManagement",
};

export const sectionText = (groupLabel: string): string =>
  Object.hasOwn(SECTION_DISPLAY, groupLabel) ? i18n.t(SECTION_DISPLAY[groupLabel]) : groupLabel;

const prettify = (key: string): string =>
  key
    .split(/[-_]/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

export const labelText = (item: MenuItem): string =>
  typeof item.label === "string" ? i18n.t(item.label as ParseKeys) : prettify(item.key);

// Breadcrumb ("Section" / "Page") for the top bar, derived from the same nav config.
export const getBreadcrumb = (pathname: string): { section: string | null; title: string } => {
  const route = routeForPathname(pathname);
  if (route === "aria") return { section: null, title: "原生agent" };
  for (const group of menuGroups) {
    for (const item of group.items) {
      const section = sectionText(group.groupLabel);
      if (routeOf(item) === route) return { section, title: labelText(item) };
      const child = item.children?.find((c) => routeOf(c) === route);
      if (child) return { section, title: labelText(child) };
    }
  }
  return { section: null, title: prettify(route) };
};

export { HOME_ROUTE };
