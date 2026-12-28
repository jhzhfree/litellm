"use client";

import React, { Suspense, useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { DashboardHeaderActions } from "@/components/DashboardHeader";
import Navbar from "@/components/navbar";
import LoadingScreen from "@/components/common_components/LoadingScreen";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { useLogout } from "@/app/(dashboard)/hooks/useLogout";
import { useCurrentUser } from "@/app/(dashboard)/hooks/currentUser/useCurrentUser";
import { redirectToLogin } from "@/app/(dashboard)/hooks/redirectToLogin";
import { clearTokenCookies } from "@/utils/cookieUtils";
import { decodeToken } from "@/utils/jwtUtils";
import { useCurrencySync } from "@/lib/useCurrency";
import SidebarProvider from "@/app/(dashboard)/components/SidebarProvider";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createDeploymentHealthHandle,
  DeploymentHealthBanner,
  DeploymentHealthIcon,
  DeploymentHealthLink,
} from "@/components/DeploymentHealth/DeploymentHealth";
import { DeploymentHealthPanel } from "@/components/DeploymentHealth/DeploymentHealthPanel";
import { UserBanner } from "@/components/UserBanner";
import { LiteAdminFrame } from "@/components/liteadmin/LiteAdmin";
import { routeSegmentForPathname, uiHref } from "@/utils/uiHref";
import { PluginModeProvider, usePluginMode } from "@/contexts/PluginModeContext";
import { createApiClient } from "@/lib/http/client";
import { getProxyBaseUrl } from "@/components/networking";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { useMediaQuery } from "usehooks-ts";
import { CommandPaletteProvider } from "@/components/CommandPalette/CommandPaletteProvider";
import { recordUiEvent } from "@/lib/telemetry/uiEvents";
import TelemetryEnvBanner from "@/app/(dashboard)/telemetry/_components/TelemetryEnvBanner";
import { BottomToolbar } from "@/components/shared/BottomToolbar";
import { TopNav } from "@/components/nav/TopNav";
import { useVisibleMenuGroups } from "@/components/nav/useVisibleMenuGroups";
import { regionForRoute } from "@/components/nav/MenuConfig";
import SidebarAccountMenu from "@/components/SidebarAccountMenu/SidebarAccountMenu";
import { GatewayLensNavigationProvider } from "@/components/lens/GatewayLensNavigation";
import { WrappedProvider } from "@/components/Wrapped/Wrapped";

const pluginApiClient = createApiClient({ getBaseUrl: () => getProxyBaseUrl() ?? "" });

// Wrapper so PluginModeProvider receives the live accessToken from auth context,
// which means plugin data refreshes on login/logout without stale cookie reads.
function PluginModeProviderWithAuth({ children }: { children: React.ReactNode }) {
  const { accessToken } = useAuth();
  return <PluginModeProvider accessToken={accessToken}>{children}</PluginModeProvider>;
}

export function AgentControlPlaneView() {
  const { t } = useTranslation();
  const { activePlugin } = usePluginMode();
  const activePluginName = activePlugin?.name;
  const agentPlatformUrl = activePlugin?.url ?? "";
  const { accessToken } = useAuth();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [auth, setAuth] = useState<{ plugin: string; claim: string } | null>(null);

  // Fetch a short-lived identity claim scoped to the *active* plugin. The claim
  // is encrypted under that plugin's own per-plugin key, so it must be requested
  // per plugin and re-fetched when the user switches plugins.
  useEffect(() => {
    if (!accessToken || !activePluginName) return;
    let cancelled = false;
    pluginApiClient
      .get("/api/plugins/auth-token", { accessToken, query: { plugin_name: activePluginName } })
      .then((data: { session_claim?: string }) => {
        if (!cancelled && data?.session_claim) setAuth({ plugin: activePluginName, claim: data.session_claim });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [accessToken, activePluginName]);

  // Deliver the claim to the iframe via postMessage, but only while it was issued
  // for the plugin currently mounted — never replay one plugin's claim to another.
  // targetOrigin is the configured plugin URL — no other origin receives it.
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe || !auth || auth.plugin !== activePluginName || !agentPlatformUrl) return;
    const send = () => {
      iframe.contentWindow?.postMessage({ type: "litellm-auth", session_claim: auth.claim }, agentPlatformUrl);
    };
    // Cover both orderings: the iframe may have already fired `load` before the
    // claim arrived (send now), or it may load/reload later (send on the event).
    send();
    iframe.addEventListener("load", send);
    return () => iframe.removeEventListener("load", send);
  }, [auth, activePluginName, agentPlatformUrl]);

  if (!agentPlatformUrl) {
    return (
      <div className="flex flex-1 items-center justify-center text-muted-foreground">
        <div className="text-center">
          <p className="text-lg font-medium mb-2">{t("shell.agentControlPlane.plugin")}</p>
          <p className="text-sm">{t("shell.agentControlPlane.configure")}</p>
        </div>
      </div>
    );
  }

  // Embed the plugin at its root; the plugin renders its own full UI (incl. nav) inside.
  return (
    <iframe
      ref={iframeRef}
      src={`${agentPlatformUrl.replace(/\/$/, "")}/`}
      style={{
        width: "100%",
        height: "100%",
        border: "none",
        flex: 1,
        minHeight: "calc(100vh - 56px)",
      }}
      title={activePlugin?.display_name ?? t("shell.agentControlPlane.plugin")}
      allow="clipboard-write"
    />
  );
}

const CUSTOMER_PORTAL_SEGMENTS = new Set(["customers", "apps", "app-groups"]);

function DashboardShell({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const { accessToken } = useAuth();
  const { mode, setMode } = usePluginMode();
  const pathname = usePathname();
  const routeSegment = routeSegmentForPathname(pathname);
  const activeRegion = regionForRoute(useVisibleMenuGroups(), routeSegment);
  const logout = useLogout(accessToken);
  const isPortalRoute = CUSTOMER_PORTAL_SEGMENTS.has(routeSegment);
  useEffect(() => {
    if (isPortalRoute && mode !== "customer-portal") setMode("customer-portal");
    if (!isPortalRoute && mode === "customer-portal") setMode("ai-gateway");
  }, [isPortalRoute, mode, setMode]);
  useEffect(() => {
    void recordUiEvent({ page: routeSegment || "home", action: "view" });
  }, [routeSegment]);
  const searchParams = useSearchParams();
  const navigationKey = `${pathname}?${searchParams.toString()}`;
  const isDesktop = useMediaQuery("(min-width: 768px)", { initializeWithValue: false });
  const [mobileNavigationKey, setMobileNavigationKey] = useState<string | null>(null);
  const [mobileNavigationHandle] = useState(() => DialogPrimitive.createHandle());
  const [deploymentHealthHandle] = useState(createDeploymentHealthHandle);
  if (mobileNavigationKey !== null && (isDesktop || mobileNavigationKey !== navigationKey)) {
    setMobileNavigationKey(null);
  }
  const mobileNavigationOpen = !isDesktop && mobileNavigationKey === navigationKey;
  // A manual toggle holds only for the route it was made on.
  const [sidebarOverride, setSidebarOverride] = useState<{ segment: string; collapsed: boolean } | null>(null);
  const sidebarCollapsed = sidebarOverride?.segment === routeSegment ? sidebarOverride.collapsed : false;
  const toggleSidebar = () => setSidebarOverride({ segment: routeSegment, collapsed: !sidebarCollapsed });

  const isGateway = mode === "ai-gateway" || mode === "customer-portal";

  const mobileNavigationTrigger = (
    <SheetTrigger
      handle={mobileNavigationHandle}
      render={
        <Button
          variant="ghost"
          size="icon"
          className="size-11 md:hidden"
          aria-label={t("shell.dashboardShell.openNavigation")}
        />
      }
    >
      <Menu />
    </SheetTrigger>
  );
  const topBarActions = (
    <>
      <DashboardHeaderActions
        accessToken={accessToken}
        deploymentHealth={<DeploymentHealthIcon handle={deploymentHealthHandle} />}
        deploymentHealthLink={<DeploymentHealthLink handle={deploymentHealthHandle} />}
      />
      <SidebarAccountMenu onLogout={logout} variant="topbar" />
    </>
  );

  // Non-gateway (agent control plane) mode keeps the original full-width Navbar,
  // which carries the account menu; the redesigned sidebar + header shell is
  // scoped to the ai-gateway dashboard. Chat and the public model hub are
  // separate routes that likewise keep the old Navbar.
  if (!isGateway) {
    return (
      <div className="flex h-screen flex-col overflow-hidden bg-background">
        <Navbar
          accessToken={accessToken}
          isPublicPage={false}
          deploymentHealth={<DeploymentHealthIcon handle={deploymentHealthHandle} />}
          deploymentHealthLink={<DeploymentHealthLink handle={deploymentHealthHandle} />}
        />
        <DeploymentHealthBanner handle={deploymentHealthHandle} />
        <DeploymentHealthPanel handle={deploymentHealthHandle} />
        <UserBanner accessToken={accessToken} />
        <main className="flex min-h-0 flex-1 overflow-hidden">
          <AgentControlPlaneView />
        </main>
      </div>
    );
  }

  // Standard app shell: the viewport is fixed height and never scrolls, with
  // the rail owning its own scroll so the page can't be dragged past the nav.
  return (
    <LiteAdminFrame hideAriaLauncher={routeSegment === "aria"}>
      <CommandPaletteProvider>
        <div className="flex h-screen flex-col overflow-hidden bg-background max-md:h-dvh">
          <TopNav navigationTrigger={mobileNavigationTrigger} actions={topBarActions} />
          <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
            <div className="hidden h-full md:flex">
              <SidebarProvider
                sidebarCollapsed={sidebarCollapsed}
                onToggleCollapsed={toggleSidebar}
                regionKey={activeRegion}
                showBrand={false}
              />
            </div>
            <Sheet
              handle={mobileNavigationHandle}
              open={mobileNavigationOpen}
              onOpenChange={(open) => setMobileNavigationKey(open ? navigationKey : null)}
            >
              <SheetContent
                side="left"
                showCloseButton={false}
                className="gap-0 p-0 data-[side=left]:w-[min(280px,calc(100vw-3rem))] [&_[data-slot=sidebar]]:w-full"
                onClickCapture={(event) => {
                  if (event.target instanceof Element && event.target.closest("a[href]")) setMobileNavigationKey(null);
                }}
              >
                <SheetTitle className="sr-only">{t("shell.dashboardShell.navigation")}</SheetTitle>
                <SidebarProvider
                  sidebarCollapsed={false}
                  onToggleCollapsed={() => setMobileNavigationKey(null)}
                  regionKey={activeRegion}
                />
              </SheetContent>
            </Sheet>
            <WrappedProvider accessToken={mode === "ai-gateway" ? accessToken : null}>
              <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                <DeploymentHealthBanner handle={deploymentHealthHandle} />
                <DeploymentHealthPanel handle={deploymentHealthHandle} />
                <UserBanner accessToken={accessToken} />
                <main
                  className={
                    routeSegment === "aria"
                      ? "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
                      : "min-h-0 min-w-0 flex-1 overflow-y-auto"
                  }
                >
                  {routeSegment === "aria" ? (
                    <>
                      <TelemetryEnvBanner />
                      {children}
                    </>
                  ) : (
                    <div className="flex min-h-full flex-col gap-6 p-4 sm:p-6">
                      <TelemetryEnvBanner embedded />
                      {children}
                    </div>
                  )}
                </main>
                <BottomToolbar />
              </div>
            </WrappedProvider>
          </div>
        </div>
      </CommandPaletteProvider>
    </LiteAdminFrame>
  );
}

function LayoutContent({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  useCurrencySync();
  const { accessToken, token, authLoading, passwordResetRequired } = useAuth();
  const session = decodeToken(token);
  const { isLoading: currentUserLoading, isError: currentUserFailed } = useCurrentUser(
    session?.key ?? null,
    session?.auth_header_name,
  );
  const isInvitationFlow = Boolean(searchParams.get("invitation_id"));
  const identityPending = currentUserLoading || currentUserFailed;

  // Legacy invitation links point at /ui/?invitation_id=; the onboarding form now lives at its own
  // /onboarding route. Redirect once ui-config has loaded so uiHref resolves the SERVER_ROOT_PATH base.
  useEffect(() => {
    if (!authLoading && isInvitationFlow) {
      router.replace(`${uiHref("onboarding")}?${searchParams.toString()}`);
    }
  }, [authLoading, isInvitationFlow, router, searchParams]);

  // A session flagged for a forced password reset can only reach the change-password
  // endpoint server-side; keep the UI on the matching page.
  useEffect(() => {
    if (!authLoading && passwordResetRequired && !pathname?.endsWith("/change-password")) {
      router.replace(uiHref("change-password"));
    }
  }, [authLoading, passwordResetRequired, pathname, router]);

  useEffect(() => {
    if (!currentUserFailed || isInvitationFlow) return;
    clearTokenCookies();
    redirectToLogin();
  }, [currentUserFailed, isInvitationFlow]);

  const displayCurrency = useCurrencySync();

  if (authLoading || identityPending || isInvitationFlow) {
    return <LoadingScreen />;
  }

  return (
    <ThemeProvider accessToken={accessToken}>
      <GatewayLensNavigationProvider>
        <DashboardShell key={displayCurrency}>{children}</DashboardShell>
      </GatewayLensNavigationProvider>
    </ThemeProvider>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <PluginModeProviderWithAuth>
        <LayoutContent>{children}</LayoutContent>
      </PluginModeProviderWithAuth>
    </Suspense>
  );
}
