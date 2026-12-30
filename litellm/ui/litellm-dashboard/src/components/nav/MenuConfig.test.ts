import { describe, expect, it } from "vitest";
import {
  menuGroups,
  NAV_REGION_GROUPS,
  NAV_REGION_KEYS,
  regionEntryRoute,
  regionForRoute,
  routeForPathname,
  routeOf,
  visibleMenuGroups,
  type MenuVisibilityContext,
  type NavRegionKey,
} from "./MenuConfig";

const REGIONS: readonly NavRegionKey[] = NAV_REGION_KEYS;

const adminContext: MenuVisibilityContext = {
  userRole: "proxy_admin",
  isViewOnly: false,
  isOrgAdmin: false,
  isTeamAdmin: false,
};

const internalContext: MenuVisibilityContext = {
  userRole: "internal",
  isViewOnly: false,
  isOrgAdmin: false,
  isTeamAdmin: false,
};

describe("nav regions", () => {
  it("treats the workbench as overview and every other route as a region", () => {
    expect(regionForRoute(menuGroups, routeForPathname("/ui/"))).toBe("overview");
    expect(regionForRoute(menuGroups, routeForPathname("/ui"))).toBe("overview");
    for (const region of REGIONS) {
      const entry = regionEntryRoute(menuGroups, region);
      expect(entry).not.toBeNull();
      expect(regionForRoute(menuGroups, entry as string)).toBe(region);
    }
  });

  it("assigns every nav group to exactly one region", () => {
    const owned = REGIONS.flatMap((region) => NAV_REGION_GROUPS[region]);
    expect(new Set(owned)).toEqual(new Set(menuGroups.map((group) => group.groupLabel)));
    expect(owned).toHaveLength(new Set(owned).size);
  });

  it("routes each region tab to a navigable leaf, never a collapsible parent", () => {
    const parentRoutes = new Set(
      menuGroups.flatMap((group) => group.items.filter((item) => item.children?.length).map((item) => routeOf(item))),
    );
    for (const region of REGIONS) {
      const entry = regionEntryRoute(menuGroups, region);
      expect(entry).not.toBeNull();
      expect(parentRoutes.has(entry as string)).toBe(false);
    }
  });

  it("puts the core modules in the region an operator expects", () => {
    expect(regionForRoute(menuGroups, "home")).toBe("overview");
    expect(regionForRoute(menuGroups, "models-and-endpoints")).toBe("model-resources");
    expect(regionForRoute(menuGroups, "api-keys")).toBe("access-management");
    expect(regionForRoute(menuGroups, "router-settings")).toBe("traffic-governance");
    expect(regionForRoute(menuGroups, "guardrails")).toBe("security-governance");
    expect(regionForRoute(menuGroups, "budgets")).toBe("cost-operations");
    expect(regionForRoute(menuGroups, "logs")).toBe("audit-observability");
    expect(regionForRoute(menuGroups, "settings")).toBe("system-management");
  });

  it("keeps organization management visible under access management when enterprise features are off", () => {
    const groups = visibleMenuGroups(menuGroups, { ...adminContext, enterpriseEnabled: false });
    const accessItems = groups.find((group) => group.groupLabel === "access-management")?.items ?? [];
    expect(accessItems.some((item) => item.key === "organizations")).toBe(true);
  });

  it("adds the cockpit main-console link only for admins when a cockpit URL is configured", () => {
    const cockpitUrl = "http://127.0.0.1:4002";
    const adminGroups = visibleMenuGroups(menuGroups, adminContext, cockpitUrl);
    const cockpit = adminGroups
      .find((group) => group.groupLabel === "system-management")
      ?.items.find((item) => item.key === "cockpit");
    expect(cockpit?.external_url).toBe(cockpitUrl);
    expect(cockpit?.label).toBe("shell.nav.items.cockpit");

    const internalGroups = visibleMenuGroups(menuGroups, internalContext, cockpitUrl);
    expect(internalGroups.flatMap((group) => group.items).some((item) => item.key === "cockpit")).toBe(false);
    expect(visibleMenuGroups(menuGroups, adminContext, null).flatMap((group) => group.items).some(
      (item) => item.key === "cockpit",
    )).toBe(false);
  });
});
