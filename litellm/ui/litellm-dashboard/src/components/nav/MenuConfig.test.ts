import { describe, expect, it } from "vitest";
import {
  menuGroups,
  NAV_REGION_GROUPS,
  regionEntryRoute,
  regionForRoute,
  routeForPathname,
  routeOf,
  type NavRegionKey,
} from "./MenuConfig";

const REGIONS: readonly Exclude<NavRegionKey, "home">[] = ["runtime", "observability", "governance", "admin"];

describe("nav regions", () => {
  it("treats the workbench as home and every other route as a region", () => {
    expect(regionForRoute(menuGroups, routeForPathname("/ui/"))).toBe("home");
    expect(regionForRoute(menuGroups, routeForPathname("/ui"))).toBe("home");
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
    expect(regionForRoute(menuGroups, "api-keys")).toBe("runtime");
    expect(regionForRoute(menuGroups, "models-and-endpoints")).toBe("runtime");
    expect(regionForRoute(menuGroups, "logs")).toBe("observability");
    expect(regionForRoute(menuGroups, "teams")).toBe("governance");
    expect(regionForRoute(menuGroups, "settings")).toBe("admin");
  });
});
