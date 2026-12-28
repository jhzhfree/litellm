"use client";

import type { ReactNode } from "react";
import ThemeToggle from "@/components/ThemeToggle/ThemeToggle";
import LanguageField from "@/components/SidebarAccountMenu/LanguageField";
import { usePathname } from "next/navigation";
import { useTerminology } from "@/contexts/TerminologyContext";
import { getBreadcrumb } from "@/components/LeftNav";
import { CommandPaletteTrigger } from "@/components/CommandPalette/CommandPaletteTrigger";
import WorkerDropdown from "@/components/Navbar/WorkerDropdown/WorkerDropdown";
import { useWorker } from "@/hooks/useWorker";
import { clearTokenCookies } from "@/utils/cookieUtils";
import { clearStoredReturnUrl, getLoginUrl } from "@/utils/returnUrlUtils";

type DashboardHeaderActionsProps = {
  workspace?: "gateway" | "chat";
  deploymentHealth?: ReactNode;
};

export function DashboardHeaderActions({ workspace = "gateway", deploymentHealth }: DashboardHeaderActionsProps) {
  const { isControlPlane, selectedWorker } = useWorker();
  const showWorkerSelector = workspace === "gateway" && isControlPlane && selectedWorker !== null;
  const handleWorkerSwitch = (workerId: string) => {
    clearTokenCookies();
    clearStoredReturnUrl();
    localStorage.removeItem("litellm_selected_worker_id");
    localStorage.removeItem("litellm_worker_url");
    window.location.href = `${getLoginUrl()}?worker=${encodeURIComponent(workerId)}`;
  };

  return (
    <div className="flex shrink-0 items-center justify-end gap-1">
      {workspace === "gateway" && (
        <>
          <CommandPaletteTrigger className="hidden w-56 @min-[640px]:flex @min-[1000px]:w-80" />
          <CommandPaletteTrigger mobile className="size-9 @min-[640px]:hidden" />
        </>
      )}
      {showWorkerSelector && (
        <>
          <div className="@min-[840px]:hidden">
            <WorkerDropdown compact onWorkerSwitch={handleWorkerSwitch} />
          </div>
          <div className="hidden @min-[840px]:block">
            <WorkerDropdown onWorkerSwitch={handleWorkerSwitch} />
          </div>
        </>
      )}
      <LanguageField variant="compact" />
      <ThemeToggle />
      {deploymentHealth}
    </div>
  );
}

export function DashboardHeader({
  title: pageTitle,
  workspace = "gateway",
  navigationTrigger,
  deploymentHealth,
}: {
  title?: string;
  workspace?: "gateway" | "chat";
  navigationTrigger?: ReactNode;
  deploymentHealth?: ReactNode;
}) {
  const term = useTerminology();
  const { title } = getBreadcrumb(usePathname());

  return (
    <header className="@container h-14 shrink-0 border-b border-border bg-background px-3 sm:px-5">
      <div className="flex h-full items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {navigationTrigger}
          <p className="truncate text-sm font-medium">{pageTitle ?? term(title)}</p>
        </div>
        <DashboardHeaderActions workspace={workspace} deploymentHealth={deploymentHealth} />
      </div>
    </header>
  );
}
