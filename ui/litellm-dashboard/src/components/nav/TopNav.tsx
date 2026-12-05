"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useTerminology } from "@/contexts/TerminologyContext";
import { useVisibleMenuGroups } from "@/components/nav/useVisibleMenuGroups";
import {
  NAV_REGION_GROUPS,
  regionEntryRoute,
  regionForRoute,
  regionText,
  routeForPathname,
  type NavRegionKey,
} from "@/components/nav/MenuConfig";
import { BrandMark } from "@/components/shared/BrandMark";
import { uiHref } from "@/utils/uiHref";
import { cn } from "@/lib/cva.config";

const REGION_TABS: readonly Exclude<NavRegionKey, "home">[] = ["runtime", "observability", "governance", "admin"];

// Primary bar of the enterprise shell: one tab per role-scoped region. The left
// rail renders only the active region's groups, so a tab click both selects the
// region and jumps to its first page.
export function TopNav({ className }: { className?: string }) {
  const { t } = useTranslation();
  const term = useTerminology();
  const router = useRouter();
  const pathname = usePathname();
  const groups = useVisibleMenuGroups();
  const activeRegion = regionForRoute(groups, routeForPathname(pathname));

  const openRegion = (region: NavRegionKey) => {
    if (region === activeRegion) return;
    const entry = region === "home" ? "" : regionEntryRoute(groups, region);
    if (entry !== null) router.push(uiHref(entry));
  };

  return (
    <header className={cn("flex h-12 shrink-0 items-center gap-4 border-b border-border bg-sidebar px-4", className)}>
      <Link href={uiHref("")} aria-label={t("shell.brand.name")} className="flex flex-none items-center gap-2.5">
        <BrandMark />
      </Link>
      <div aria-hidden="true" className="h-5 w-px flex-none bg-border" />
      <nav aria-label={t("shell.dashboardShell.navigation")} className="flex min-w-0 items-center gap-1.5">
        {(["home", ...REGION_TABS] as readonly NavRegionKey[]).map((region) => {
          const active = region === activeRegion;
          const label = regionText(region);
          return (
            <button
              key={region}
              type="button"
              onClick={() => openRegion(region)}
              aria-current={active ? "page" : undefined}
              title={term(label)}
              className={cn(
                "rounded-md px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
              )}
            >
              {term(label)}
            </button>
          );
        })}
      </nav>
    </header>
  );
}

export { NAV_REGION_GROUPS };
