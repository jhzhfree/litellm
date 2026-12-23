"use client";

import React, { Suspense, useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import Navbar from "@/components/navbar";
import LoadingScreen from "@/components/common_components/LoadingScreen";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrentUser } from "@/app/(dashboard)/hooks/currentUser/useCurrentUser";
import { redirectToLogin } from "@/app/(dashboard)/hooks/redirectToLogin";
import { clearTokenCookies } from "@/utils/cookieUtils";
import { decodeToken } from "@/utils/jwtUtils";
import { useCurrencySync } from "@/lib/useCurrency";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createDeploymentHealthHandle,
  DeploymentHealthBanner,
  DeploymentHealthIcon,
  DeploymentHealthLink,
} from "@/components/DeploymentHealth/DeploymentHealth";
import { DeploymentHealthPanel } from "@/components/DeploymentHealth/DeploymentHealthPanel";
import { UserBanner } from "@/components/UserBanner";
import { routeSegmentForPathname, uiHref } from "@/utils/uiHref";
import { PluginModeProvider, usePluginMode } from "@/contexts/PluginModeContext";
import { createApiClient } from "@/lib/http/client";
import { getProxyBaseUrl } from "@/components/networking";
import { recordUiEvent } from "@/lib/telemetry/uiEvents";
import { GatewayLensNavigationProvider } from "@/components/lens/GatewayLensNavigation";
import { PrototypeDashboard } from "@/components/prototype/PrototypeDashboard";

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

function DashboardShell() {
  const { accessToken } = useAuth();
  const { mode, setMode } = usePluginMode();
  const pathname = usePathname();
  const routeSegment = routeSegmentForPathname(pathname);
  const isPortalRoute = CUSTOMER_PORTAL_SEGMENTS.has(routeSegment);
  useEffect(() => {
    if (isPortalRoute && mode !== "customer-portal") setMode("customer-portal");
    if (!isPortalRoute && mode === "customer-portal") setMode("ai-gateway");
  }, [isPortalRoute, mode, setMode]);
  useEffect(() => {
    void recordUiEvent({ page: routeSegment || "home", action: "view" });
  }, [routeSegment]);
  const [deploymentHealthHandle] = useState(createDeploymentHealthHandle);

  const isGateway = mode === "ai-gateway" || mode === "customer-portal";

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

  return <PrototypeDashboard />;
}

function LayoutContent() {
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
        <DashboardShell key={displayCurrency} />
      </GatewayLensNavigationProvider>
    </ThemeProvider>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <PluginModeProviderWithAuth>
        <LayoutContent />
      </PluginModeProviderWithAuth>
    </Suspense>
  );
}
