import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { menuGroups, regionEntryRoute, type NavRegionKey } from "./MenuConfig";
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

const REGIONS: readonly Exclude<NavRegionKey, "home">[] = ["runtime", "observability", "governance", "admin"];

const regionTab = (region: NavRegionKey) => screen.getByRole("button", { name: i18n.t(`shell.nav.regions.${region}`) });

describe("TopNav", () => {
  it("renders one tab per region plus the workbench and marks the current region", () => {
    render(<TopNav />);
    expect(regionTab("home")).toBeInTheDocument();
    for (const region of REGIONS) expect(regionTab(region)).toBeInTheDocument();
    expect(regionTab("observability")).toHaveAttribute("aria-current", "page");
    expect(regionTab("runtime")).not.toHaveAttribute("aria-current");
  });

  it("jumps to the first page of the region that was picked", async () => {
    nav.push.mockClear();
    render(<TopNav />);
    await userEvent.click(regionTab("governance"));
    expect(nav.push).toHaveBeenCalledWith(uiHref(regionEntryRoute(menuGroups, "governance") as string));
  });

  it("keeps the current page when the active region is picked again", async () => {
    nav.push.mockClear();
    render(<TopNav />);
    await userEvent.click(regionTab("observability"));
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
    expect(screen.queryByRole("button", { name: i18n.t("shell.nav.regions.home") })).not.toBeInTheDocument();
    for (const region of REGIONS) {
      expect(screen.queryByRole("button", { name: i18n.t(`shell.nav.regions.${region}`) })).not.toBeInTheDocument();
    }
  });
});
