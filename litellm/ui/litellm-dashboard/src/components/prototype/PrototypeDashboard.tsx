"use client";

/* eslint-disable i18next/no-literal-string -- static Chinese design prototype replica with fixed copy */
import { useState } from "react";
import "./prototype.css";
import { PrototypePages } from "./PrototypePages";
import { CreateKeyDrawer, DetailDrawer } from "./PrototypeDrawers";

export type PrototypePage = "overview" | "keys" | "models" | "logs" | "finops" | "guardrails";

const PAGE_NAMES: Record<PrototypePage, string> = {
  overview: "总览大盘",
  keys: "虚拟密钥",
  models: "模型与路由",
  logs: "请求日志",
  finops: "成本与配额",
  guardrails: "安全护栏",
};

const NAV_GROUPS: readonly {
  label: string;
  items: readonly { icon: string; label: string; page?: PrototypePage; badge?: string }[];
}[] = [
  { label: "总览", items: [{ icon: "◈", label: "总览大盘", page: "overview" }] },
  {
    label: "网关运行",
    items: [
      { icon: "⚿", label: "虚拟密钥", page: "keys" },
      { icon: "◇", label: "模型与路由", page: "models" },
      { icon: "▷", label: "调试场" },
      { icon: "⬡", label: "MCP 与技能" },
    ],
  },
  {
    label: "可观测",
    items: [
      { icon: "▤", label: "用量分析" },
      { icon: "☰", label: "请求日志", page: "logs" },
      { icon: "△", label: "告警与护栏监控", badge: "1" },
    ],
  },
  {
    label: "治理管控",
    items: [
      { icon: "¥", label: "成本与配额", page: "finops" },
      { icon: "⛨", label: "安全护栏", page: "guardrails" },
      { icon: "▦", label: "策略与工具策略" },
      { icon: "◎", label: "身份与访问" },
    ],
  },
  {
    label: "平台设置",
    items: [
      { icon: "⚙", label: "基础与主题" },
      { icon: "⇄", label: "路由与日志设置" },
    ],
  },
];

export function PrototypeDashboard() {
  const [activePage, setActivePage] = useState<PrototypePage>("overview");
  const [light, setLight] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerStep, setDrawerStep] = useState(1);
  const [detailName, setDetailName] = useState<string | null>(null);
  const [modelSubTab, setModelSubTab] = useState<"models" | "route">("models");

  const go = (page: PrototypePage) => {
    setActivePage(page);
    window.scrollTo(0, 0);
  };

  return (
    <div className={`proto${light ? " light" : ""}`}>
      <div className="app">
        <aside>
          <div className="logo">
            <span className="mark">盾</span>
            <span>AI 安全网关</span>
          </div>
          <nav className="nav" aria-label="主导航">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <div className="grp">{group.label}</div>
                {group.items.map((item) => (
                  <a
                    key={item.label}
                    href={item.page ? `#${item.page}` : "#"}
                    className={item.page === activePage ? "active" : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      if (item.page) go(item.page);
                    }}
                  >
                    <span className="ic">{item.icon}</span>
                    {item.label}
                    {item.badge && <span className="badge">{item.badge}</span>}
                  </a>
                ))}
              </div>
            ))}
          </nav>
          <div className="acct">
            <div className="avatar">DE</div>
            <div>
              <div className="nm">管理员</div>
              <div className="rl">组织管理员 · 中文 · ¥</div>
            </div>
          </div>
        </aside>

        <div className="main">
          <div className="top">
            <div className="crumb">
              AI 安全网关 / <b>{PAGE_NAMES[activePage]}</b>
            </div>
            <div className="sp" />
            <div className="search">
              搜索密钥、模型或页面… <kbd>Ctrl K</kbd>
            </div>
            <button className="tbtn" type="button" onClick={() => setLight((value) => !value)} title="切换深浅色">
              ◐
            </button>
            <button className="tbtn" type="button" title="部署健康度">
              <span className="dot" /> 1 告警
            </button>
            <button className="tbtn" type="button" title="通知">
              🔔
            </button>
            <button
              className="tbtn"
              type="button"
              title="AI 助手小恒"
              style={{ borderColor: "var(--brand)", color: "var(--brand)" }}
            >
              ✦ 小恒
            </button>
          </div>

          <div className="content">
            <PrototypePages
              activePage={activePage}
              onNavigate={go}
              onOpenDrawer={() => {
                setDrawerStep(1);
                setDrawerOpen(true);
              }}
              onOpenDetail={setDetailName}
              modelSubTab={modelSubTab}
              onChangeModelSubTab={setModelSubTab}
            />
          </div>
        </div>
      </div>

      <CreateKeyDrawer
        open={drawerOpen}
        step={drawerStep}
        onStepChange={setDrawerStep}
        onClose={() => setDrawerOpen(false)}
      />
      <DetailDrawer name={detailName} onClose={() => setDetailName(null)} />
    </div>
  );
}
