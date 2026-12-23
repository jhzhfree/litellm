import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, renderWithProviders as render, screen, waitFor, within } from "../../../tests/test-utils";
import { usePathname } from "next/navigation";
import { AuthProvider } from "@/contexts/AuthContext";
import { recordUiEvent } from "@/lib/telemetry/uiEvents";
import Layout from "./layout";

const { replaceMock } = vi.hoisted(() => ({ replaceMock: vi.fn() }));

const CURRENT_USER_PATH = "/management/v1/users/me";
const fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>();
const pathOf = (input: RequestInfo | URL) =>
  new URL(input instanceof Request ? input.url : String(input), "http://localhost").pathname;
let currentUserReply: () => Promise<Response>;

const currentUserRequests = () =>
  fetchMock.mock.calls
    .map(([input]) => input)
    .filter((input): input is Request => input instanceof Request && pathOf(input) === CURRENT_USER_PATH);

let searchParamsValue = new URLSearchParams();

vi.mock("@/lib/telemetry/uiEvents", () => ({
  recordUiEvent: vi.fn(() => Promise.resolve()),
}));

vi.mock("@/app/(dashboard)/telemetry/_components/TelemetryEnvBanner", () => ({ default: () => null }));

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(() => ({ push: vi.fn(), replace: replaceMock })),
  useSearchParams: vi.fn(() => searchParamsValue),
  usePathname: vi.fn(),
}));

vi.mock("@/components/UserBanner", () => ({
  UserBanner: () => null,
}));

vi.mock("@/contexts/ThemeContext", () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useTheme: () => ({ logoUrl: null, logoUrlDark: null }),
}));

vi.mock("@/components/common_components/LoadingScreen", () => ({
  default: () => <div data-testid="loading-screen" />,
}));

type Deferred = { promise: Promise<void>; resolve: () => void };

const createDeferred = (): Deferred => {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

let pendingUiConfig: Deferred;

vi.mock("@/components/networking", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/networking")>();
  return {
    ...actual,
    getUiConfig: vi.fn(() => pendingUiConfig.promise),
    setGlobalLitellmHeaderName: vi.fn(),
  };
});

const dashboard = (children?: React.ReactNode) => (
  <AuthProvider>
    <Layout>{children}</Layout>
  </AuthProvider>
);

describe("(dashboard) Layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    pendingUiConfig = createDeferred();
    searchParamsValue = new URLSearchParams();
    vi.mocked(usePathname).mockReturnValue("/ui/guardrails");
    currentUserReply = async () =>
      Response.json({ user_id: "normal-user", user_role: "internal_user", user_email: null });
    fetchMock.mockReset();
    fetchMock.mockImplementation((input) =>
      pathOf(input) === CURRENT_USER_PATH ? currentUserReply() : Promise.resolve(Response.json({}, { status: 404 })),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the persistent five-region sidebar and switches pages from it", async () => {
    render(dashboard());
    pendingUiConfig.resolve();

    const nav = await screen.findByRole("navigation", { name: "主导航" });
    for (const group of ["总览", "网关运行", "可观测", "治理管控", "平台设置"]) {
      expect(within(nav).getByText(group)).toBeInTheDocument();
    }

    expect(screen.getByText("总览大盘", { selector: "h1" })).toBeInTheDocument();
    fireEvent.click(within(nav).getByRole("link", { name: /虚拟密钥/ }));
    expect(screen.getByText("虚拟密钥", { selector: "h1" })).toBeInTheDocument();
    expect(screen.getByText("AI 安全网关 /", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("虚拟密钥", { selector: "b" })).toBeInTheDocument();
  });

  it("opens the three-step create-key drawer and advances through its steps", async () => {
    render(dashboard());
    pendingUiConfig.resolve();

    const nav = await screen.findByRole("navigation", { name: "主导航" });
    fireEvent.click(within(nav).getByRole("link", { name: /虚拟密钥/ }));
    fireEvent.click(screen.getByRole("button", { name: "＋ 创建新密钥" }));

    expect(screen.getByRole("heading", { name: "创建新密钥" })).toBeInTheDocument();
    expect(screen.getByText("归属与名称")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "下一步" }));
    expect(screen.getByText("权限边界")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "下一步" }));
    expect(screen.getByText("确认并生成")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "创建密钥（仅展示一次）" })).toBeInTheDocument();
  });

  it("toggles the prototype light theme from the topbar", async () => {
    render(dashboard());
    pendingUiConfig.resolve();
    await screen.findByRole("navigation", { name: "主导航" });

    const shell = document.querySelector(".proto");
    expect(shell).not.toBeNull();
    expect(shell).not.toHaveClass("light");
    fireEvent.click(screen.getByTitle("切换深浅色"));
    expect(shell).toHaveClass("light");
  });

  it.each(["/app-groups", "/ui/app-groups/"])(
    "selects Customer Management when opening %s directly",
    async (pathname) => {
      localStorage.setItem("litellm_plugin_mode", "ai-gateway");
      vi.mocked(usePathname).mockReturnValue(pathname);
      render(dashboard());
      pendingUiConfig.resolve();
      await waitFor(() => expect(localStorage.getItem("litellm_plugin_mode")).toBe("customer-portal"));
    },
  );

  it("records one page view per route segment, not per query change", async () => {
    const { rerender } = render(dashboard());
    pendingUiConfig.resolve();
    await screen.findByRole("navigation", { name: "主导航" });
    searchParamsValue = new URLSearchParams("tab=members");
    rerender(dashboard());
    vi.mocked(usePathname).mockReturnValue("/ui/teams/abc-123");
    rerender(dashboard());
    vi.mocked(usePathname).mockReturnValue("/ui/teams/def-456");
    rerender(dashboard());

    await vi.waitFor(() =>
      expect(vi.mocked(recordUiEvent).mock.calls).toEqual([
        [{ page: "guardrails", action: "view" }],
        [{ page: "teams", action: "view" }],
      ]),
    );
  });

  it.each(["", "caching", "api-keys", "playground", "teams", "lens"])(
    "keeps the five-region shell on /ui/%s",
    async (segment) => {
      vi.mocked(usePathname).mockReturnValue(`/ui/${segment}`);
      render(dashboard());
      pendingUiConfig.resolve();
      expect(await screen.findByRole("navigation", { name: "主导航" })).toBeInTheDocument();
      expect(document.querySelector(".proto")).toBeInTheDocument();
    },
  );

  it("does not mount the gateway shell until getUiConfig has resolved", async () => {
    render(dashboard());

    expect(await screen.findByTestId("loading-screen")).toBeInTheDocument();
    expect(document.querySelector(".proto")).toBeNull();

    pendingUiConfig.resolve();

    expect(await screen.findByRole("navigation", { name: "主导航" })).toBeInTheDocument();
    expect(screen.queryByTestId("loading-screen")).not.toBeInTheDocument();
  });

  it("redirects an invitation link to the onboarding route instead of rendering the dashboard shell", async () => {
    searchParamsValue = new URLSearchParams("invitation_id=abc123");

    render(dashboard());
    pendingUiConfig.resolve();

    await waitFor(() =>
      expect(replaceMock).toHaveBeenCalledWith(expect.stringContaining("/onboarding?invitation_id=abc123")),
    );
    expect(document.querySelector(".proto")).toBeNull();
  });

  describe("forced password reset routing", () => {
    const sessionCookie = (claims: Record<string, unknown>) => {
      const encode = (part: Record<string, unknown>) =>
        btoa(JSON.stringify(part)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      const exp = Math.floor(Date.now() / 1000) + 3600;
      return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ ...claims, exp })}.sig`;
    };

    afterEach(() => {
      document.cookie = "token=; Max-Age=0; Path=/";
      document.cookie = "litellm_return_url=; Max-Age=0; Path=/";
    });

    it("routes a session flagged password_reset_required to the change-password page", async () => {
      const flaggedClaims = {
        user_id: "flagged-user",
        key: "sk-session",
        login_method: "username_password",
        password_reset_required: true,
      };
      document.cookie = `token=${sessionCookie(flaggedClaims)}; Path=/`;

      render(dashboard());
      pendingUiConfig.resolve();

      await waitFor(() => expect(replaceMock).toHaveBeenCalledWith(expect.stringContaining("/change-password")));
    });

    it.each(["/ui/change-password", "/ui/change-password/"])(
      "leaves a flagged session already on %s in place so its redirect_to survives",
      async (pathname) => {
        vi.mocked(usePathname).mockReturnValue(pathname);
        const flaggedClaims = {
          user_id: "flagged-user",
          key: "sk-session",
          login_method: "username_password",
          password_reset_required: true,
        };
        document.cookie = `token=${sessionCookie(flaggedClaims)}; Path=/`;

        render(dashboard());
        pendingUiConfig.resolve();

        expect(await screen.findByRole("navigation", { name: "主导航" })).toBeInTheDocument();
        expect(replaceMock).not.toHaveBeenCalled();
      },
    );

    it("does not reroute an unflagged session", async () => {
      document.cookie = `token=${sessionCookie({
        user_id: "normal-user",
        key: "sk-session",
        login_method: "username_password",
      })}; Path=/`;

      render(dashboard());
      pendingUiConfig.resolve();

      expect(await screen.findByRole("navigation", { name: "主导航" })).toBeInTheDocument();
      expect(replaceMock).not.toHaveBeenCalled();
    });

    it("shows the loading screen instead of the shell until the current user resolves", async () => {
      let resolveCurrentUser!: (response: Response) => void;
      currentUserReply = () => new Promise((resolve) => (resolveCurrentUser = resolve));
      document.cookie = `token=${sessionCookie({ user_id: "normal-user", key: "sk-pending-session", user_role: "proxy_admin" })}; Path=/`;

      render(dashboard());
      pendingUiConfig.resolve();

      await waitFor(() =>
        expect(currentUserRequests().map((request) => request.headers.get("Authorization"))).toEqual([
          "Bearer sk-pending-session",
        ]),
      );
      expect(screen.getByTestId("loading-screen")).toBeInTheDocument();
      expect(document.querySelector(".proto")).toBeNull();

      resolveCurrentUser(Response.json({ user_id: "normal-user", user_role: "internal_user", user_email: null }));

      expect(await screen.findByRole("navigation", { name: "主导航" })).toBeInTheDocument();
    });

    it("signs out instead of mounting the shell when the current user cannot be loaded", async () => {
      const originalLocation = window.location;
      const locationReplace = vi.fn();
      Object.defineProperty(window, "location", {
        value: { ...originalLocation, replace: locationReplace },
        writable: true,
      });
      currentUserReply = async () => Response.json({ detail: "rejected" }, { status: 401 });
      document.cookie = `token=${sessionCookie({ user_id: "gone-user", key: "sk-rejected-session" })}; Path=/`;

      try {
        render(dashboard());
        pendingUiConfig.resolve();

        await waitFor(() => expect(locationReplace).toHaveBeenCalledWith(expect.stringContaining("/login")), {
          timeout: 4000,
        });
        expect(document.cookie).not.toContain("token=");
        expect(document.cookie).toContain("litellm_return_url=");
        expect(document.querySelector(".proto")).toBeNull();
        expect(currentUserRequests()).toHaveLength(2);
      } finally {
        Object.defineProperty(window, "location", { value: originalLocation, writable: true });
      }
    });

    it("keeps the session of an invitation link whose current user cannot be loaded", async () => {
      const originalLocation = window.location;
      const locationReplace = vi.fn();
      Object.defineProperty(window, "location", {
        value: { ...originalLocation, replace: locationReplace },
        writable: true,
      });
      searchParamsValue = new URLSearchParams("invitation_id=abc123");
      currentUserReply = async () => Response.json({ detail: "rejected" }, { status: 401 });
      document.cookie = `token=${sessionCookie({ user_id: "invited-user", key: "sk-invited-session" })}; Path=/`;

      try {
        render(dashboard());
        pendingUiConfig.resolve();

        await waitFor(() => expect(currentUserRequests()).toHaveLength(2), { timeout: 4000 });
        await waitFor(() =>
          expect(replaceMock).toHaveBeenCalledWith(expect.stringContaining("/onboarding?invitation_id=abc123")),
        );
        expect(locationReplace).not.toHaveBeenCalled();
        expect(document.cookie).toContain("token=");
      } finally {
        Object.defineProperty(window, "location", { value: originalLocation, writable: true });
      }
    });
  });
});
