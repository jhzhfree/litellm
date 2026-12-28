import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { menuGroups, NAV_REGION_KEYS, regionEntryRoute, regionText, type NavRegionKey } from "./MenuConfig";
import { TopNav } from "./TopNav";
import i18n from "@/i18n/i18n";
import { uiHref } from "@/utils/uiHref";

const nav = vi.hoisted(() => ({ pathname: "/ui/logs", push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push }),
}));
vi.mock("@/components/nav/useVisibleMenuGroups", () => ({ useVisibleMenuGroups: () => menuGroups }));
vi.mock("@/contexts/ThemeContext", () => ({ useTheme: () => ({ logoUrl: null, logoUrlDark: null }) }));

const REGIONS: readonly NavRegionKey[] = NAV_REGION_KEYS;

const regionTab = (region: NavRegionKey) => screen.getByRole("button", { name: regionText(region) });

describe("TopNav", () => {
  it("renders one tab per region and marks the current region", () => {
    render(<TopNav />);
    for (const region of REGIONS) expect(regionTab(region)).toBeInTheDocument();
    expect(regionTab("audit-observability")).toHaveAttribute("aria-current", "page");
    expect(regionTab("overview")).not.toHaveAttribute("aria-current");
  });

  it("jumps to the first page of the region that was picked", async () => {
    nav.push.mockClear();
    render(<TopNav />);
    await userEvent.click(regionTab("access-management"));
    expect(nav.push).toHaveBeenCalledWith(uiHref(regionEntryRoute(menuGroups, "access-management") as string));
  });

  it("keeps the current page when the active region is picked again", async () => {
    nav.push.mockClear();
    render(<TopNav />);
    await userEvent.click(regionTab("audit-observability"));
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("renders the mobile navigation trigger and global actions in the top bar", async () => {
    const onNavigate = vi.fn();
    render(
      <TopNav
        navigationTrigger={<button onClick={onNavigate}>Open navigation</button>}
        actions={<button>Global actions</button>}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Global actions" })).toBeInTheDocument();
  });

  it("shows the brand in the top bar without region tabs when they are hidden", () => {
    render(<TopNav showRegionTabs={false} />);
    expect(screen.getByRole("link", { name: i18n.t("shell.brand.name") })).toBeInTheDocument();
    for (const region of REGIONS) {
      expect(screen.queryByRole("button", { name: regionText(region) })).not.toBeInTheDocument();
    }
  });
});
