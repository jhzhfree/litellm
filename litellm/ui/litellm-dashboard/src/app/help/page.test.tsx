import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import i18n from "@/i18n/i18n";
import zh from "@/i18n/locales/zh.json";
import HelpPage from "./page";

beforeAll(() => {
  i18n.addResourceBundle("zh", "translation", zh);
});

beforeEach(async () => {
  await i18n.changeLanguage("zh");
});

describe("offline help center", () => {
  it("renders the Chinese help center with all seven categories and the first article", () => {
    expect(i18n.language).toBe("zh");
    render(<HelpPage />);

    expect(screen.getByRole("heading", { level: 1, name: "AI安全网关 帮助中心" })).toBeInTheDocument();
    expect(screen.getByText("共 14 篇文章")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    const categories = screen.getByRole("complementary", { name: "文档分类" });
    for (const name of ["安装部署", "模型接入", "密钥与预算", "审计日志", "MCP", "设备与授权", "故障排查"]) {
      expect(within(categories).getByRole("button", { name: new RegExp(name) })).toBeInTheDocument();
    }

    expect(screen.getByRole("heading", { level: 2, name: "离线镜像部署与首次启动" })).toBeInTheDocument();
    expect(screen.getByText(/AI_SECURITYGW_MASTER_KEY=sk-ai-gw-change-me/)).toBeInTheDocument();
  });

  it("filters full text case-insensitively across titles, summaries and body code", () => {
    render(<HelpPage />);
    const search = screen.getByRole("textbox", { name: "搜索帮助文档" });

    fireEvent.change(search, { target: { value: "ai_securitygw_guardrail_violation_message_locale" } });
    expect(screen.getByText("共 2 篇文章")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /通过网关调用 MCP 工具与工具策略/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /常见错误码与修复清单/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /离线镜像部署与首次启动/ })).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: "热重载" } });
    expect(screen.getByText("共 1 篇文章")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "本地定价表与热重载" })).toBeInTheDocument();

    fireEvent.change(search, { target: { value: "不存在的关键词" } });
    expect(screen.getByText("共 0 篇文章")).toBeInTheDocument();
    expect(screen.getByText("没有匹配的文章")).toBeInTheDocument();
  });

  it("filters articles by role and supports category navigation", () => {
    render(<HelpPage />);

    fireEvent.click(screen.getByRole("button", { name: "安全管理员" }));
    expect(screen.getByText("共 9 篇文章")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /配置 MCP 服务与可信代理网段/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /添加模型并发起 OpenAI 兼容调用/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "普通用户" }));
    expect(screen.getByText("共 5 篇文章")).toBeInTheDocument();

    const categories = screen.getByRole("complementary", { name: "文档分类" });
    fireEvent.click(within(categories).getByRole("button", { name: /故障排查/ }));
    expect(screen.getByText("共 1 篇文章")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "常见错误码与修复清单" })).toBeInTheDocument();
  });

  it("switches all UI chrome and article content to English via i18n.changeLanguage", async () => {
    render(<HelpPage />);
    expect(screen.getByRole("heading", { level: 2, name: "离线镜像部署与首次启动" })).toBeInTheDocument();

    await act(async () => {
      await i18n.changeLanguage("en");
    });

    expect(screen.getByRole("heading", { level: 1, name: "AI-SecurityGw Help Center" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Offline image deployment and first start" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Search help articles" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Security Admin" })).toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox", { name: "Search help articles" }), {
      target: { value: "trusted proxy ranges" },
    });
    expect(screen.getByText("3 articles")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Host networking, XFF passthrough and Shanghai timezone/ })).toBeInTheDocument();
  });
});
