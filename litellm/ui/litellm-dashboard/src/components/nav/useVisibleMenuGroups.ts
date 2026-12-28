"use client";

import { useMemo } from "react";
import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import useIsOrgAdmin from "@/app/(dashboard)/hooks/useIsOrgAdmin";
import { useTeams } from "@/app/(dashboard)/hooks/teams/useTeams";
import { useEnterpriseFeatures } from "@/app/(dashboard)/hooks/enterpriseFeatures/useEnterpriseFeatures";
import { useUISettings } from "@/app/(dashboard)/hooks/uiSettings/useUISettings";
import { isUserTeamAdminForAnyTeam } from "@/utils/roles";
import { getCockpitUrl } from "@/components/networking";
import { menuGroups, visibleMenuGroups, type MenuGroup, type MenuVisibilityContext } from "@/components/nav/MenuConfig";

// Single source of truth for nav visibility. Consumers may override individual
// context fields (undefined overrides are ignored so caller-supplied settings
// win only when actually set).
export function useVisibleMenuGroups(overrides?: Partial<MenuVisibilityContext>): MenuGroup[] {
  const { userId, userRole, isViewOnly } = useAuthorized();
  const isOrgAdmin = useIsOrgAdmin();
  const { data: teams } = useTeams();
  const enterpriseEnabled = useEnterpriseFeatures();
  const { data: settings } = useUISettings();
  const values = settings?.values;
  const isTeamAdmin = useMemo(() => isUserTeamAdminForAnyTeam(teams ?? null, userId ?? ""), [teams, userId]);
  const cockpitUrl = getCockpitUrl();

  return useMemo(() => {
    const context: MenuVisibilityContext = {
      userRole,
      isViewOnly,
      isOrgAdmin,
      isTeamAdmin,
      enabledPagesInternalUsers: values?.enabled_ui_pages_internal_users ?? null,
      enableProjectsUI: Boolean(values?.enable_projects_ui),
      disableAgentsForInternalUsers: Boolean(values?.disable_agents_for_internal_users),
      allowAgentsForTeamAdmins: Boolean(values?.allow_agents_for_team_admins),
      disableVectorStoresForInternalUsers: Boolean(values?.disable_vector_stores_for_internal_users),
      allowVectorStoresForTeamAdmins: Boolean(values?.allow_vector_stores_for_team_admins),
      enterpriseEnabled,
    };
    for (const [key, value] of Object.entries(overrides ?? {})) {
      if (value !== undefined) {
        (context as unknown as Record<string, unknown>)[key] = value;
      }
    }
    return visibleMenuGroups(menuGroups, context, cockpitUrl);
  }, [cockpitUrl, enterpriseEnabled, isOrgAdmin, isTeamAdmin, isViewOnly, overrides, userRole, values]);
}
