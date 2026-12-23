"use client";

/* eslint-disable i18next/no-literal-string -- static Chinese design prototype replica with fixed copy */
import type { PrototypePage } from "./PrototypeDashboard";
import { Seg, ModelsPage, FinopsPage, GuardrailsPage, LogsPage } from "./PrototypeOperationsPages";

type Props = {
  activePage: PrototypePage;
  onNavigate: (page: PrototypePage) => void;
  onOpenDrawer: () => void;
  onOpenDetail: (name: string) => void;
  modelSubTab: "models" | "route";
  onChangeModelSubTab: (tab: "models" | "route") => void;
};

function OverviewPage({ active, onNavigate }: { active: boolean; onNavigate: (page: PrototypePage) => void }) {
  return (
    <div className={active ? "page show" : "page"} id="page-overview">
      <div className="pagehead">
        <div>
          <h1>总览大盘</h1>
          <p>网关运行状态、成本与调用质量 · 所有指标统一取数口径</p>
        </div>
        <div className="bar" style={{ margin: 0 }}>
          <Seg options={["近 7 天", "近 24 小时", "近 30 天"]} />
          <button className="btn" type="button">
            2026-12-17 ~ 12-23 ▾
          </button>
        </div>
      </div>
      <div className="kpis">
        <div className="card kpi">
          <div className="lbl">
            总支出 <span className="tag muted">¥</span>
          </div>
          <div className="val">¥0.07</div>
          <div className="sub">
            上期 ¥0.03 · <em className="bad">+133%</em> · 按 1 USD=7.2 CNY 折算
          </div>
          <svg viewBox="0 0 120 40">
            <polyline
              fill="none"
              stroke="var(--info)"
              strokeWidth="2"
              points="0,32 20,30 40,12 60,28 80,26 100,10 120,22"
            />
          </svg>
        </div>
        <div className="card kpi">
          <div className="lbl">总请求数</div>
          <div className="val">27</div>
          <div className="sub">
            23 成功 · <em className="bad">4 失败</em> · 成功率 85.2% ·{" "}
            <em onClick={() => onNavigate("logs")}>查看失败日志</em>
          </div>
          <svg viewBox="0 0 120 40">
            <polyline
              fill="none"
              stroke="var(--brand)"
              strokeWidth="2"
              points="0,34 20,26 40,8 60,22 80,26 100,30 120,32"
            />
          </svg>
        </div>
        <div className="card kpi">
          <div className="lbl">总 Token 数</div>
          <div className="val">19.4 万</div>
          <div className="sub">
            输入 8.3 万 · 输出 11.1 万 · 缓存命中 <em>2.1 万</em>
          </div>
          <svg viewBox="0 0 120 40">
            <polyline
              fill="none"
              stroke="var(--warn)"
              strokeWidth="2"
              points="0,30 20,22 40,6 60,18 80,24 100,20 120,26"
            />
          </svg>
        </div>
        <div className="card kpi">
          <div className="lbl">平均延迟 / TTFT</div>
          <div className="val">4.4 秒</div>
          <div className="sub">
            首包 TTFT 1.7 秒 · P95 <em>8.4 秒</em>
          </div>
          <svg viewBox="0 0 120 40">
            <polyline
              fill="none"
              stroke="var(--purple)"
              strokeWidth="2"
              points="0,24 20,20 40,28 60,14 80,22 100,26 120,18"
            />
          </svg>
        </div>
      </div>
      <div className="g12">
        <div className="card chart">
          <h3>调用量与错误趋势</h3>
          <div className="hint">按天聚合 · 青绿=成功请求 · 红色=失败请求 · 点击柱体下钻日志</div>
          <svg viewBox="0 0 640 190" style={{ width: "100%", height: "175px" }}>
            <line x1="34" y1="160" x2="630" y2="160" stroke="var(--line2)" />
            <line x1="34" y1="110" x2="630" y2="110" stroke="var(--line2)" strokeDasharray="3 4" />
            <line x1="34" y1="60" x2="630" y2="60" stroke="var(--line2)" strokeDasharray="3 4" />
            <text x="4" y="164" fill="var(--t3)" fontSize="10">
              0
            </text>
            <text x="0" y="114" fill="var(--t3)" fontSize="10">
              10
            </text>
            <text x="0" y="64" fill="var(--t3)" fontSize="10">
              20
            </text>
            <g fill="var(--brand)">
              <rect x="60" y="140" width="26" height="20" rx="3" />
              <rect x="140" y="64" width="26" height="96" rx="3" />
              <rect x="220" y="122" width="26" height="38" rx="3" />
              <rect x="300" y="130" width="26" height="30" rx="3" />
              <rect x="380" y="146" width="26" height="14" rx="3" />
              <rect x="460" y="138" width="26" height="22" rx="3" />
              <rect x="540" y="150" width="26" height="10" rx="3" />
            </g>
            <g fill="var(--danger)">
              <rect x="140" y="54" width="26" height="10" rx="2" />
              <rect x="220" y="114" width="26" height="8" rx="2" />
              <rect x="460" y="130" width="26" height="8" rx="2" />
            </g>
            <g fill="var(--t3)" fontSize="10">
              <text x="62" y="178">
                12/17
              </text>
              <text x="142" y="178">
                12/18
              </text>
              <text x="222" y="178">
                12/19
              </text>
              <text x="302" y="178">
                12/20
              </text>
              <text x="382" y="178">
                12/21
              </text>
              <text x="462" y="178">
                12/22
              </text>
              <text x="542" y="178">
                12/23
              </text>
            </g>
          </svg>
        </div>
        <div className="card rank">
          <h3 style={{ margin: 0, fontSize: "13px" }}>模型 Token 占比</h3>
          <div className="hint">近 7 天 · 与用量分析一致</div>
          <div className="row">
            <span>1</span>
            <div>
              <b>deepseek-v4-flash</b>
              <span className="sub">按 deepseek · 134.5K Token</span>
              <div className="rbar">
                <i style={{ width: "92.8%" }} />
              </div>
            </div>
            <b>92.8%</b>
            <span style={{ color: "var(--brand)", textAlign: "right" }}>↑ 9.8</span>
          </div>
          <div className="row">
            <span>2</span>
            <div>
              <b>deepseek-flash</b>
              <span className="sub">按 deepseek · 10.5K Token</span>
              <div className="rbar">
                <i style={{ width: "7.2%", background: "var(--info)" }} />
              </div>
            </div>
            <b>7.2%</b>
            <span style={{ color: "var(--danger)", textAlign: "right" }}>↓ 9.8</span>
          </div>
        </div>
      </div>
      <div className="card" style={{ marginTop: "14px" }}>
        <div
          className="pad"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "10px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <b style={{ fontSize: "13px" }}>成本与用量归属</b>
            <div className="hint" style={{ margin: 0 }}>
              按「模型 / 团队 / 虚拟密钥」三视角切换，直接定位异常消耗方
            </div>
          </div>
          <Seg options={["按模型", "按团队", "按虚拟密钥"]} />
        </div>
        <div className="tblscroll">
          <table>
            <thead>
              <tr>
                <th className="sticky-l">归属对象</th>
                <th>请求数</th>
                <th>输入 Token</th>
                <th>输出 Token</th>
                <th>缓存 Token</th>
                <th>支出 (¥)</th>
                <th>成功率</th>
                <th className="sticky-r">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="sticky-l">
                  <b>deepseek-v4-flash</b>
                  <span className="sub">deepseek</span>
                </td>
                <td>21</td>
                <td>68,200</td>
                <td>66,300</td>
                <td>18,400</td>
                <td>¥0.05</td>
                <td>
                  <span className="tag ok">90.5%</span>
                </td>
                <td className="sticky-r">
                  <button className="btn sm" type="button" onClick={() => onNavigate("logs")}>
                    查看日志
                  </button>
                </td>
              </tr>
              <tr>
                <td className="sticky-l">
                  <b>deepseek-flash</b>
                  <span className="sub">deepseek</span>
                </td>
                <td>6</td>
                <td>15,100</td>
                <td>44,700</td>
                <td>2,700</td>
                <td>¥0.02</td>
                <td>
                  <span className="tag bad">66.7%</span>
                </td>
                <td className="sticky-r">
                  <button className="btn sm" type="button" onClick={() => onNavigate("logs")}>
                    查看日志
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function KeysPage({
  active,
  onOpenDrawer,
  onOpenDetail,
}: {
  active: boolean;
  onOpenDrawer: () => void;
  onOpenDetail: (name: string) => void;
}) {
  return (
    <div className={active ? "page show" : "page"} id="page-keys">
      <div className="pagehead">
        <div>
          <h1>虚拟密钥</h1>
          <p>用于向网关认证请求的密钥 · 默认最小权限，支持配额与到期治理</p>
        </div>
        <button className="btn primary" type="button" onClick={onOpenDrawer}>
          ＋ 创建新密钥
        </button>
      </div>
      <div className="bar">
        <input className="input" style={{ width: "250px" }} placeholder="按别名或 Key ID 搜索…" />
        <select>
          <option>归属范围：全部</option>
          <option>我自己</option>
          <option>服务账号</option>
          <option>Agent</option>
        </select>
        <select>
          <option>状态：全部</option>
          <option>活跃</option>
          <option>已禁用</option>
          <option>已过期</option>
        </select>
        <button className="btn" type="button">
          高级筛选 ▾
        </button>
        <div className="sp" style={{ flex: 1 }} />
        <button className="btn" type="button">
          列设置 ▾
        </button>
        <button className="btn" type="button">
          刷新
        </button>
      </div>
      <details className="adv" id="advkeys" style={{ margin: "-6px 0 12px" }}>
        <summary>按团队 / 绑定预算 / 到期时间筛选</summary>
        <div className="card pad" style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <select>
            <option>团队：全部</option>
            <option>研发中心</option>
          </select>
          <select>
            <option>预算：全部</option>
            <option>未绑定预算</option>
          </select>
          <select>
            <option>到期：全部</option>
            <option>7 天内到期</option>
          </select>
        </div>
      </details>
      <div className="tablebox">
        <div className="tblscroll">
          <table>
            <thead>
              <tr>
                <th className="sticky-l">密钥名称</th>
                <th>归属 / 团队</th>
                <th>模型范围</th>
                <th>近 7 日用量</th>
                <th>预算进度</th>
                <th>到期时间</th>
                <th>状态</th>
                <th className="sticky-r">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="sticky-l">
                  <b>my-cosuse-key</b>
                  <span className="mono">sk-...28Og</span>
                </td>
                <td>
                  我自己<span className="sub">无团队</span>
                </td>
                <td>
                  <span className="tag ok">限定模型</span> deepseek-v4-flash
                </td>
                <td>
                  12.4K Token<span className="sub">9 次请求</span>
                </td>
                <td>
                  <span className="prog">
                    <i style={{ width: "18%" }} />
                  </span>
                  18%
                </td>
                <td>2027-01-22</td>
                <td>
                  <span className="tag ok">● 活跃</span>
                </td>
                <td className="sticky-r">
                  <button className="btn sm" type="button" onClick={() => onOpenDetail("my-cosuse-key")}>
                    详情
                  </button>{" "}
                  <button className="btn sm" type="button">
                    ⋯
                  </button>
                </td>
              </tr>
              <tr>
                <td className="sticky-l">
                  <b>ai-gw-zhanghe</b>
                  <span className="mono">sk-...Xf4Q</span>
                </td>
                <td>
                  12866197@qq.com<span className="sub">研发中心</span>
                </td>
                <td>
                  <span className="tag warn">全部模型</span>
                </td>
                <td>
                  132.1K Token<span className="sub">17 次请求</span>
                </td>
                <td>
                  <span className="prog">
                    <i className="w" style={{ width: "72%" }} />
                  </span>
                  72%
                </td>
                <td>2027-03-23</td>
                <td>
                  <span className="tag ok">● 活跃</span>
                </td>
                <td className="sticky-r">
                  <button className="btn sm" type="button" onClick={() => onOpenDetail("ai-gw-zhanghe")}>
                    详情
                  </button>{" "}
                  <button className="btn sm" type="button">
                    ⋯
                  </button>
                </td>
              </tr>
              <tr>
                <td className="sticky-l">
                  <b>ai-gw</b>
                  <span className="mono">sk-...tk8A</span>
                </td>
                <td>
                  系统<span className="sub">默认代理管理</span>
                </td>
                <td>
                  <span className="tag ok">限定模型</span> deepseek-v4-flash
                </td>
                <td>
                  0 Token<span className="sub">1 次请求</span>
                </td>
                <td>
                  <span className="tag muted">未设预算</span>
                </td>
                <td>
                  <span className="tag warn">永不过期</span>
                </td>
                <td>
                  <span className="tag ok">● 活跃</span>
                </td>
                <td className="sticky-r">
                  <button className="btn sm" type="button" onClick={() => onOpenDetail("ai-gw")}>
                    详情
                  </button>{" "}
                  <button className="btn sm" type="button">
                    ⋯
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span>显示 1–3 条，共 3 条 · 首列与操作列已固定，横向滚动不丢失上下文</span>
          <div className="pg">
            <button className="btn sm" type="button">
              ‹
            </button>
            <button className="btn sm" type="button">
              1
            </button>
            <button className="btn sm" type="button">
              ›
            </button>
          </div>
        </div>
      </div>
      <div className="alert info" style={{ marginTop: "12px" }}>
        改造提示：原有「ai-gw」无预算且永不过期、归属「全部模型」的密钥存在风险敞口，建议通过「详情 →
        收窄权限」引导治理。
      </div>
    </div>
  );
}

export function PrototypePages({
  activePage,
  onNavigate,
  onOpenDrawer,
  onOpenDetail,
  modelSubTab,
  onChangeModelSubTab,
}: Props) {
  return (
    <>
      <OverviewPage active={activePage === "overview"} onNavigate={onNavigate} />
      <KeysPage active={activePage === "keys"} onOpenDrawer={onOpenDrawer} onOpenDetail={onOpenDetail} />
      <ModelsPage
        active={activePage === "models"}
        modelSubTab={modelSubTab}
        onChangeModelSubTab={onChangeModelSubTab}
      />
      <FinopsPage active={activePage === "finops"} />
      <GuardrailsPage active={activePage === "guardrails"} />
      <LogsPage active={activePage === "logs"} onOpenDetail={onOpenDetail} />
    </>
  );
}
