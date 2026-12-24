"use client";

import type { ReactNode } from "react";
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

export function TopNav({
  className,
  actions,
  navigationTrigger,
  showRegionTabs = true,
}: {
  className?: string;
  actions?: ReactNode;
  navigationTrigger?: ReactNode;
  showRegionTabs?: boolean;
}) {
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
    <header
      className={cn(
        "@container flex h-12 shrink-0 items-center gap-4 border-b border-border bg-sidebar px-4",
        className,
      )}
    >
      {navigationTrigger && <div className="flex shrink-0 md:hidden">{navigationTrigger}</div>}
      <Link
        href={uiHref("")}
        aria-label={t("shell.brand.name")}
        className="hidden flex-none items-center gap-2.5 md:flex"
      >
        <BrandMark />
      </Link>
      <div aria-hidden="true" className="hidden h-5 w-px flex-none bg-border md:block" />
      {showRegionTabs && (
        <nav aria-label={t("shell.dashboardShell.navigation")} className="hidden min-w-0 items-center gap-1.5 md:flex">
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
                  "relative rounded-lg px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                  "after:absolute after:inset-x-3 after:-bottom-[7px] after:h-[2px] after:rounded-full after:bg-transparent",
                  active
                    ? "bg-nav-active-bg text-nav-active after:bg-nav-accent"
                    : "text-muted-foreground hover:bg-nav-hover hover:text-nav-active",
                )}
              >
                {term(label)}
              </button>
            );
          })}
        </nav>
      )}
      <div className="ml-auto flex shrink-0 items-center justify-end gap-1">{actions}</div>
    </header>
  );
}

export { NAV_REGION_GROUPS };
