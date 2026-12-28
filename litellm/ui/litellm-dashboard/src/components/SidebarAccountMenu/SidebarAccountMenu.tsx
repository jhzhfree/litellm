import useAuthorized from "@/app/(dashboard)/hooks/useAuthorized";
import { useEnterpriseFeatures } from "@/app/(dashboard)/hooks/enterpriseFeatures/useEnterpriseFeatures";
import { useHealthReadinessDetails } from "@/app/(dashboard)/hooks/healthReadiness/useHealthReadinessDetails";
import { useDisableBlogPosts } from "@/app/(dashboard)/hooks/useDisableBlogPosts";
import { useDisableBouncingIcon } from "@/app/(dashboard)/hooks/useDisableBouncingIcon";
import { useDisableShowNewBadge } from "@/app/(dashboard)/hooks/useDisableShowNewBadge";
import { useDisableShowPrompts } from "@/app/(dashboard)/hooks/useDisableShowPrompts";
import { emitLocalStorageChange, removeLocalStorageItem, setLocalStorageItem } from "@/utils/localStorageUtils";
import { navAccountDisplayName } from "@/components/Navbar/navDisplayName";
import CopyButton from "@/components/shared/CopyButton";
import { LensPrivacyPreference } from "@/components/lens/LensPrivacyPreference";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cva.config";
import { uiHref } from "@/utils/uiHref";
import { ChevronsUpDown, Crown, IdCard, KeyRound, LogOut, Mail, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import React from "react";
import { useTranslation } from "react-i18next";
import { productNames } from "@/i18n/untranslated/productNames";

function hueFromString(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = seed.charCodeAt(i) + ((h << 5) - h);
  }
  return Math.abs(h) % 360;
}

function initialsFromIdentity(email: string | null, userId: string | null): string {
  const local = email?.split("@")[0]?.trim();
  if (local) {
    const parts = local
      .replace(/[^a-zA-Z0-9]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]!.charAt(0)}${parts[1]!.charAt(0)}`.toUpperCase();
    }
    if (parts.length === 1) {
      const p = parts[0]!;
      return p.length >= 2 ? p.slice(0, 2).toUpperCase() : `${p.charAt(0)}`.toUpperCase();
    }
  }
  if (userId && userId.length >= 2) {
    return userId.slice(0, 2).toUpperCase();
  }
  if (userId && userId.length === 1) {
    return `${userId.toUpperCase()}•`;
  }
  return "?";
}

const InfoRow: React.FC<{ icon: React.ReactNode; label: string; children: React.ReactNode }> = ({
  icon,
  label,
  children,
}) => (
  <div className="flex min-h-[34px] items-center justify-between gap-3">
    <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
      {icon}
      {label}
    </span>
    {children}
  </div>
);

const MonoValue: React.FC<{ value: string | null; copyLabel: string }> = ({ value, copyLabel }) => (
  <span className="flex min-w-0 items-center gap-1">
    <span className="max-w-[150px] truncate font-mono text-[13px] font-medium text-foreground" title={value || "-"}>
      {value || "-"}
    </span>
    <CopyButton value={value} label={copyLabel} />
  </span>
);

const AccountInfoRows: React.FC<{
  version?: string;
  premiumUser: boolean;
  userRole: string | null | undefined;
  userEmail: string | null;
  userId: string | null;
}> = ({ version, premiumUser, userRole, userEmail, userId }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col px-3 py-2">
      <InfoRow icon={<Crown className="size-[17px]" />} label={t("shell.sidebarAccountMenu.version")}>
        <span className="flex items-center gap-1.5">
          {premiumUser ? (
            <Badge variant="outline" className="gap-1 border-warning/30 bg-warning/10 text-warning">
              <Crown />
              {t("shell.sidebarAccountMenu.premium")}
            </Badge>
          ) : (
            <Badge variant="secondary" className="gap-1" title={t("shell.sidebarAccountMenu.upgradeHint")}>
              <Crown />
              {t("shell.sidebarAccountMenu.standard")}
            </Badge>
          )}
          {version && <span className="font-mono text-xs text-muted-foreground">v{version}</span>}
        </span>
      </InfoRow>
      <InfoRow icon={<ShieldCheck className="size-[17px]" />} label={t("shell.sidebarAccountMenu.role")}>
        <Badge variant="secondary">{userRole}</Badge>
      </InfoRow>
      <InfoRow icon={<Mail className="size-[17px]" />} label={t("shell.sidebarAccountMenu.email")}>
        <MonoValue value={userEmail} copyLabel={t("shell.sidebarAccountMenu.copyEmail")} />
      </InfoRow>
      <InfoRow icon={<IdCard className="size-[17px]" />} label={t("shell.sidebarAccountMenu.userId")}>
        <MonoValue value={userId} copyLabel={t("shell.sidebarAccountMenu.copyUserId")} />
      </InfoRow>
    </div>
  );
};

const triggerClassName = (collapsed: boolean, isTopbar: boolean): string => {
  const base = "flex items-center rounded-lg border border-transparent transition-colors";
  if (isTopbar) return `${base} gap-2 px-2 py-1 text-left hover:bg-nav-hover`;
  if (collapsed) return `${base} w-full justify-center px-0 py-1 hover:bg-sidebar-accent`;
  return `${base} w-full gap-2.5 px-2 py-1.5 text-left hover:bg-sidebar-accent`;
};

const AccountTrigger: React.FC<{
  displayName: string;
  initials: string;
  hue: number;
  userRole: string | null | undefined;
  triggerLabel: string;
  collapsed: boolean;
  isTopbar: boolean;
}> = ({ displayName, initials, hue, userRole, triggerLabel, collapsed, isTopbar }) => (
  <PopoverTrigger
    className={triggerClassName(collapsed, isTopbar)}
    aria-label={triggerLabel}
    title={collapsed && !isTopbar ? displayName : undefined}
  >
    <Avatar className={cn("shadow-inner ring-1 ring-black/5", isTopbar ? "size-7" : "size-[30px]")} aria-hidden>
      <AvatarFallback className="font-semibold text-white" style={{ backgroundColor: `hsl(${hue} 46% 38%)` }}>
        {initials}
      </AvatarFallback>
    </Avatar>
    {(!collapsed || isTopbar) && (
      <>
        <span className="min-w-0 flex-1 leading-tight">
          <span
            className={cn(
              "block truncate font-medium",
              isTopbar ? "text-sm text-foreground" : "text-[13px] text-sidebar-foreground",
            )}
          >
            {displayName}
          </span>
          {userRole && !isTopbar && <span className="block truncate text-[11px] text-muted-foreground">{userRole}</span>}
        </span>
        <ChevronsUpDown size={16} strokeWidth={1.75} className="shrink-0 text-muted-foreground" aria-hidden />
      </>
    )}
  </PopoverTrigger>
);

const useAccountIdentity = () => {
  const { userId, userEmail, userAlias, userRoleLabel: userRole, premiumUser, accessToken } = useAuthorized();
  const { t } = useTranslation();
  const seed = userEmail || userId || "user";
  const initials = initialsFromIdentity(userEmail?.trim() || userAlias, userId);
  const hue = hueFromString(seed);
  const displayName = navAccountDisplayName(userEmail, userId, userAlias);
  const triggerLabel = t("shell.sidebarAccountMenu.triggerLabel", {
    role: userRole ?? t("shell.sidebarAccountMenu.unknownRole"),
    identity: displayName,
  });
  return { userId, userEmail, userAlias, userRole, premiumUser, accessToken, initials, hue, displayName, triggerLabel };
};

const TopbarAccountMenu: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
  const { t } = useTranslation();
  const router = useRouter();
  const identity = useAccountIdentity();
  const [open, setOpen] = React.useState(false);
  const [infoOpen, setInfoOpen] = React.useState(false);
  const { data: healthData } = useHealthReadinessDetails(identity.accessToken);
  const menuItemClass =
    "h-9 w-full justify-start gap-2.5 rounded-md px-2.5 text-sm font-medium text-foreground";

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <AccountTrigger
          displayName={identity.displayName}
          initials={identity.initials}
          hue={identity.hue}
          userRole={identity.userRole}
          triggerLabel={identity.triggerLabel}
          collapsed={false}
          isTopbar
        />
        <PopoverContent
          side="bottom"
          align="end"
          sideOffset={8}
          className="w-[180px] gap-0 p-1"
          data-testid="sidebar-account-menu-panel"
        >
          <Button
            variant="ghost"
            className={menuItemClass}
            data-testid="account-menu-basic-info"
            onClick={() => {
              setOpen(false);
              setInfoOpen(true);
            }}
          >
            <IdCard className="size-4 text-muted-foreground" />
            {t("shell.sidebarAccountMenu.topbarMenu.basicInfo")}
          </Button>
          <Button
            variant="ghost"
            className={menuItemClass}
            data-testid="account-menu-change-password"
            onClick={() => {
              setOpen(false);
              router.push(uiHref("change-password"));
            }}
          >
            <KeyRound className="size-4 text-muted-foreground" />
            {t("shell.sidebarAccountMenu.topbarMenu.changePassword")}
          </Button>
          <Separator className="my-1" />
          <Button
            variant="ghost"
            className={menuItemClass}
            data-testid="account-menu-logout"
            onClick={onLogout}
          >
            <LogOut className="size-4 text-muted-foreground" />
            {t("shell.sidebarAccountMenu.topbarMenu.logout")}
          </Button>
        </PopoverContent>
      </Popover>

      <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
        <DialogContent className="sm:max-w-[360px]">
          <DialogHeader>
            <DialogTitle>{t("shell.sidebarAccountMenu.topbarMenu.basicInfo")}</DialogTitle>
          </DialogHeader>
          <AccountInfoRows
            version={healthData?.litellm_version}
            premiumUser={identity.premiumUser}
            userRole={identity.userRole}
            userEmail={identity.userEmail}
            userId={identity.userId}
          />
        </DialogContent>
      </Dialog>
    </>
  );
};

const SidebarPanelMenu: React.FC<{ onLogout: () => void; collapsed: boolean }> = ({ onLogout, collapsed }) => {
  const { t } = useTranslation();
  const router = useRouter();
  const identity = useAccountIdentity();
  const [open, setOpen] = React.useState(false);
  const { data: healthData } = useHealthReadinessDetails(identity.accessToken);
  const enterpriseEnabled = useEnterpriseFeatures();
  const disableShowPrompts = useDisableShowPrompts();
  const disableBlogPosts = useDisableBlogPosts();
  const disableBouncingIcon = useDisableBouncingIcon();
  const disableShowNewBadge = useDisableShowNewBadge();
  const lensPrivacyUserId = open && identity.accessToken ? identity.userId : null;
  const { loginMethod } = useAuthorized();

  const setFlag = (key: string, checked: boolean) => {
    if (checked) {
      setLocalStorageItem(key, "true");
    } else {
      removeLocalStorageItem(key);
    }
    emitLocalStorageChange(key);
  };

  const toggles: {
    key: string;
    label: string;
    ariaLabel: string;
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
  }[] = enterpriseEnabled
    ? [
        {
          key: "disableShowNewBadge",
          label: t("shell.sidebarAccountMenu.toggles.newBadge.label"),
          ariaLabel: t("shell.sidebarAccountMenu.toggles.newBadge.ariaLabel"),
          checked: disableShowNewBadge,
          onCheckedChange: (checked: boolean) => setFlag("disableShowNewBadge", checked),
        },
        {
          key: "disableShowPrompts",
          label: t("shell.sidebarAccountMenu.toggles.prompts.label"),
          ariaLabel: t("shell.sidebarAccountMenu.toggles.prompts.ariaLabel"),
          checked: disableShowPrompts,
          onCheckedChange: (checked: boolean) => setFlag("disableShowPrompts", checked),
        },
        {
          key: "disableBlogPosts",
          label: t("shell.sidebarAccountMenu.toggles.blogPosts.label"),
          ariaLabel: t("shell.sidebarAccountMenu.toggles.blogPosts.ariaLabel"),
          checked: disableBlogPosts,
          onCheckedChange: (checked: boolean) => setFlag("disableBlogPosts", checked),
        },
        {
          key: "disableBouncingIcon",
          label: t("shell.sidebarAccountMenu.toggles.bouncingIcon.label"),
          ariaLabel: t("shell.sidebarAccountMenu.toggles.bouncingIcon.ariaLabel"),
          checked: disableBouncingIcon,
          onCheckedChange: (checked: boolean) => setFlag("disableBouncingIcon", checked),
        },
      ]
    : [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <AccountTrigger
        displayName={identity.displayName}
        initials={identity.initials}
        hue={identity.hue}
        userRole={identity.userRole}
        triggerLabel={identity.triggerLabel}
        collapsed={collapsed}
        isTopbar={false}
      />

      <PopoverContent
        side="top"
        align="start"
        sideOffset={8}
        className="w-[268px] gap-0 overflow-hidden p-0"
        data-testid="sidebar-account-menu-panel"
      >
        <div className="flex items-center gap-2 border-b border-border px-3 py-3">
          <span className="text-[15px] font-bold tracking-tight text-foreground">
            {productNames.aiSecurityGateway}
          </span>
          {enterpriseEnabled && !disableBouncingIcon && (
            <span
              className="animate-bounce text-lg leading-none"
              style={{ animationDuration: "2s" }}
              title={t("shell.sidebarAccountMenu.thanks")}
              aria-hidden
            >
              🌴
            </span>
          )}
          <span className="flex-1" />
        </div>

        <AccountInfoRows
          version={healthData?.litellm_version}
          premiumUser={identity.premiumUser}
          userRole={identity.userRole}
          userEmail={identity.userEmail}
          userId={identity.userId}
        />

        <Separator />

        <div className="py-1">
          {lensPrivacyUserId && <LensPrivacyPreference key={lensPrivacyUserId} userId={lensPrivacyUserId} />}
          {toggles.map((toggle) => (
            <div key={toggle.key} className="flex h-[38px] items-center justify-between gap-3 px-3">
              <span className="text-[13px] text-foreground">{toggle.label}</span>
              <Switch
                size="sm"
                checked={toggle.checked}
                onCheckedChange={toggle.onCheckedChange}
                aria-label={toggle.ariaLabel}
              />
            </div>
          ))}
        </div>

        <Separator />

        {loginMethod === "username_password" && (
          <Button
            variant="ghost"
            onClick={() => {
              setOpen(false);
              router.push(uiHref("change-password"));
            }}
            className="h-[42px] w-full justify-start gap-2.5 rounded-none px-3 text-sm font-medium text-foreground"
          >
            <KeyRound className="size-[19px] text-muted-foreground" />
            {t("shell.sidebarAccountMenu.changePassword")}
          </Button>
        )}

        <Button
          variant="ghost"
          onClick={onLogout}
          className="h-[42px] w-full justify-start gap-2.5 rounded-none px-3 text-sm font-medium text-foreground"
        >
          <LogOut className="size-[19px] text-muted-foreground" />
          {t("shell.sidebarAccountMenu.logout")}
        </Button>
      </PopoverContent>
    </Popover>
  );
};

interface SidebarAccountMenuProps {
  onLogout: () => void;
  collapsed?: boolean;
  variant?: "sidebar" | "topbar";
}

const SidebarAccountMenu: React.FC<SidebarAccountMenuProps> = ({ onLogout, collapsed = false, variant = "sidebar" }) =>
  variant === "topbar" ? (
    <TopbarAccountMenu onLogout={onLogout} />
  ) : (
    <SidebarPanelMenu onLogout={onLogout} collapsed={collapsed} />
  );

export default SidebarAccountMenu;
