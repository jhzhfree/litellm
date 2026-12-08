import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DailyActivityAggregatedResponse } from "@/components/UsagePage/dailyActivityApi";
import { EMPTY_DAILY_ACTIVITY_METADATA } from "@/components/UsagePage/dailyActivityApi";
import { all_admin_roles } from "@/utils/roles";
import HomePage from "./HomePage";
import { formatCompact, formatUsd } from "@/app/(dashboard)/usage/_components/components/overview/overviewData";
import i18n from "@/i18n/i18n";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const auth = vi.hoisted(() => ({
  accessToken: "sk-test",
  userRole: "",
  userId: "u1",
  isViewOnly: false,
  isAuthorized: true,
  isLoading: false,
  premiumUser: true,
  token: "test-token",
}));
vi.mock("@/app/(dashboard)/hooks/useAuthorized", () => ({ default: () => auth }));

const network = vi.hoisted(() => ({
  aggregated: vi.fn(),
  userInfo: vi.fn(),
}));
vi.mock("@/components/networking", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/networking")>()),
  dailyActivityAggregatedCall: (...args: unknown[]) => network.aggregated(...args),
  userGetInfoV2: (...args: unknown[]) => network.userInfo(...args),
  getProxyBaseUrl: () => "http://proxy.test",
}));

const keysState = vi.hoisted(() => ({ totalCount: 0 }));

const requestUrl = (input: RequestInfo | URL): string => {
  if (typeof input === "string") return input;
  return input instanceof URL ? input.href : input.url;
};

const fakeFetch = (input: RequestInfo | URL) => {
  const url = requestUrl(input);
  const path = new URL(url, "http://localhost").pathname;
  if (path === "/models") {
    return Promise.resolve(Response.json({ data: [{ id: "claude-sonnet-5-5" }] }));
  }
  if (path === "/key/list") {
    return Promise.resolve(
      Response.json({ keys: [], total_count: keysState.totalCount, current_page: 1, total_pages: 1 }),
    );
  }
  if (path === "/model_group/info") {
    return Promise.resolve(Response.json({ data: [{ model_group: "claude-sonnet-5-5", mode: "chat" }] }));
  }
  if (path === "/sso/get/ui_settings") {
    return Promise.resolve(Response.json({ PROXY_BASE_URL: "http://proxy.test" }));
  }
  return Promise.resolve(Response.json({}));
};

const dayResult = (date: string, model: string, tokens: number, failed = 0) => {
  const metrics = {
    spend: 1,
    prompt_tokens: tokens,
    completion_tokens: 0,
    total_tokens: tokens,
    api_requests: 1,
    successful_requests: 1 - failed,
    failed_requests: failed,
    cache_read_input_tokens: 0,
    cache_creation_input_tokens: 0,
  };
  return {
    date,
    metrics,
    breakdown: {
      models: {},
      model_groups: { [model]: { metrics, metadata: {}, api_key_breakdown: {} } },
      providers: {},
      api_keys: {},
      entities: {},
      mcp_servers: {},
    },
  };
};

const activity: DailyActivityAggregatedResponse = {
  results: [
    dayResult("2026-10-08", "gpt-6.1-sol", 900),
    dayResult("2026-10-09", "claude-haiku-5-5", 100, 1),
  ] as unknown as DailyActivityAggregatedResponse["results"],
  metadata: {
    ...EMPTY_DAILY_ACTIVITY_METADATA,
    total_spend: 501.74,
    total_api_requests: 5118,
    total_successful_requests: 5075,
    total_failed_requests: 43,
    total_tokens: 98_600_000,
  },
};

const renderHome = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <HomePage />
    </QueryClientProvider>,
  );

describe("HomePage", () => {
  beforeEach(() => {
    auth.isViewOnly = false;
    auth.userRole = all_admin_roles[0]!;
    keysState.totalCount = 0;
    network.aggregated.mockReset().mockResolvedValue(activity);
    network.userInfo.mockReset().mockResolvedValue({ user_info: { max_budget: null } });
    vi.stubGlobal("fetch", vi.fn(fakeFetch));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the current-window KPI stats from the daily activity API and links Create New Virtual Key to the key creation flow", async () => {
    renderHome();
    expect(screen.getByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    const stats = screen.getByRole("region", {
      name: i18n.t("home.page.workbench.aria", { days: 7, lng: "en" }),
    });
    expect(await within(stats).findByText(formatUsd(2))).toBeInTheDocument();
    expect(within(stats).getByText(formatCompact(2))).toBeInTheDocument();
    expect(within(stats).getByText(formatCompact(1000))).toBeInTheDocument();
    expect(within(stats).getByText("50.00%")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /create new virtual key/i })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/api-keys\?create=true$/),
    );
    expect(network.aggregated).toHaveBeenCalledWith("user", expect.objectContaining({ accessToken: "sk-test" }));
  });

  it("hides Create New Virtual Key from view-only users", () => {
    auth.isViewOnly = true;
    renderHome();
    expect(screen.queryByRole("button", { name: /create new virtual key/i })).not.toBeInTheDocument();
  });

  it("shows an error with a retry instead of zero totals when the usage request fails", async () => {
    network.aggregated.mockRejectedValueOnce(new Error("boom"));
    renderHome();
    expect(await screen.findByText("Failed to load usage")).toBeInTheDocument();
    expect(screen.queryByText("$0.00")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText(formatUsd(2))).toBeInTheDocument();
    expect(network.aggregated).toHaveBeenCalledTimes(2);
  });

  it("renders quick actions linking every core governance module", async () => {
    renderHome();
    const actions = await screen.findByTestId("home-quick-actions");
    const hrefs = within(actions)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/\/api-keys$/),
        expect.stringMatching(/\/models-and-endpoints$/),
        expect.stringMatching(/\/usage$/),
        expect.stringMatching(/\/logs$/),
        expect.stringMatching(/\/teams$/),
        expect.stringMatching(/\/budgets$/),
      ]),
    );
    expect(hrefs).toHaveLength(6);
  });

  it("shows the onboarding checklist while keys, models or traffic are missing", async () => {
    renderHome();
    const checklist = await screen.findByTestId("home-onboarding");
    const hrefs = within(checklist)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/\/api-keys\?create=true$/),
        expect.stringMatching(/\/models-and-endpoints\?tab=add$/),
        expect.stringMatching(/\/api-reference$/),
      ]),
    );
    expect(within(checklist).getAllByRole("link")).toHaveLength(3);
  });

  it("hides the onboarding checklist once keys, models and traffic all exist", async () => {
    keysState.totalCount = 3;
    renderHome();
    const board = screen.getByTestId("home-leaderboard");
    expect(await within(board).findByText("gpt-6.1-sol")).toBeInTheDocument();
    expect(screen.queryByTestId("home-onboarding")).not.toBeInTheDocument();
  });

  it("ranks model groups by token share on the leaderboard", async () => {
    renderHome();
    const board = screen.getByTestId("home-leaderboard");
    expect(await within(board).findByText("gpt-6.1-sol")).toBeInTheDocument();
    const rows = within(board).getAllByRole("listitem");
    expect(within(rows[0]!).getByRole("link", { name: "gpt-6.1-sol" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/logs\?model_group=gpt-6\.1-sol&range=7d$/),
    );
    expect(within(rows[0]!).getByText("90.0%")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("claude-haiku-5-5")).toBeInTheDocument();
  });
});
