"use client";

/* eslint-disable i18next/no-literal-string -- static Chinese design prototype replica with fixed copy */
import { useState } from "react";

export function Seg({ options }: { options: readonly string[] }) {
  const [selected, setSelected] = useState(0);
  return (
    <div className="seg">
      {options.map((option, index) => (
        <button
          key={option}
          type="button"
          className={index === selected ? "on" : undefined}
          onClick={() => setSelected(index)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

export function ModelsPage({
  active,
  modelSubTab,
  onChangeModelSubTab,
}: {
  active: boolean;
  modelSubTab: "models" | "route";
  onChangeModelSubTab: (tab: "models" | "route") => void;
}) {
  return (
    <div className={active ? "page show" : "page"} id="page-models">
      <div className="pagehead">
        <div>
          <h1>模型与路由</h1>
          <p>统一管理上游模型、凭证、智能路由与健康状态</p>
        </div>
        <button className="btn primary" type="button">
          ＋ 添加模型
        </button>
      </div>
      <div className="tabs">
        <button
          type="button"
          className={modelSubTab === "models" ? "on" : undefined}
          onClick={() => onChangeModelSubTab("models")}
        >
          已部署模型
        </button>
        <button
          type="button"
          className={modelSubTab === "route" ? "on" : undefined}
          onClick={() => onChangeModelSubTab("route")}
        >
          智能路由
        </button>
        <button type="button">上游凭证</button>
        <button type="button">透传端点</button>
        <button type="button">
          健康状态 <span className="tag warn">1</span>
        </button>
      </div>
      <div id="sub-models" style={{ display: modelSubTab === "models" ? "block" : "none" }}>
        <div className="bar">
          <input className="input" style={{ width: "230px" }} placeholder="搜索模型名称…" />
          <select>
            <option>作用范围：当前团队</option>
            <option>全部团队</option>
          </select>
          <div className="sp" style={{ flex: 1 }} />
          <button className="btn" type="button">
            列设置 ▾
          </button>
          <button className="btn" type="button">
            刷新
          </button>
        </div>
        <div className="tablebox">
          <div className="tblscroll">
            <table>
              <thead>
                <tr>
                  <th className="sticky-l">模型信息</th>
                  <th>类型</th>
                  <th>上游凭证</th>
                  <th>默认路由策略</th>
                  <th>近 7 日调用</th>
                  <th>健康状况</th>
                  <th>更新时间</th>
                  <th className="sticky-r">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="sticky-l">
                    <b>deepseek-v4-flash</b>
                    <span className="mono">deepseek-v4-flash</span>
                  </td>
                  <td>
                    <span className="tag info">LLM</span> 文本生成
                  </td>
                  <td>
                    <span className="tag ok">✓ 手动配置</span>
                  </td>
                  <td>
                    <span className="tag muted">默认单模型</span>
                  </td>
                  <td>27 次 · 19.4K</td>
                  <td>
                    <span className="tag ok">● 健康</span>
                  </td>
                  <td>2026-12-09</td>
                  <td className="sticky-r">
                    <button className="btn sm" type="button" onClick={() => onChangeModelSubTab("route")}>
                      配置路由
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
            <span>显示 1–1 条，共 1 条 · 如需调用，请先在「虚拟密钥」中授予该模型权限</span>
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
      </div>
      <div id="sub-route" style={{ display: modelSubTab === "route" ? "block" : "none" }}>
        <div className="alert info">
          路由策略 Tab 化，对标腾讯云 AI 网关：切换策略即切换表单，规则以「条件 → 目标模型」映射表呈现。
        </div>
        <div className="bar">
          <Seg options={["按模型名称", "按权重", "延迟优先", "主备降级", "意图识别"]} />
        </div>
        <div className="card pad">
          <div className="fgroup">
            <div className="gt">路由规则</div>
            <div className="tblscroll">
              <table>
                <thead>
                  <tr>
                    <th>匹配条件（客户端 model 参数）</th>
                    <th>目标模型</th>
                    <th>降级模型</th>
                    <th className="sticky-r">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <input className="input" defaultValue="deepseek-v4-flash" />
                    </td>
                    <td>
                      <select>
                        <option>deepseek-v4-flash</option>
                      </select>
                    </td>
                    <td>
                      <select>
                        <option>deepseek-flash</option>
                      </select>
                    </td>
                    <td className="sticky-r">
                      <button className="btn sm" type="button">
                        删除
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <button className="btn sm" type="button" style={{ marginTop: "10px" }}>
              ＋ 添加规则
            </button>
          </div>
          <div className="alert warn" style={{ margin: 0 }}>
            生效前提示：保存后约 5 秒内推送到所有网关节点；主备降级触发时会在请求日志中记录 fallback 原因。
          </div>
        </div>
      </div>
    </div>
  );
}

export function FinopsPage({ active }: { active: boolean }) {
  return (
    <div className={active ? "page show" : "page"} id="page-finops">
      <div className="pagehead">
        <div>
          <h1>成本与配额</h1>
          <p>FREE 一体化管理预算规则、用量监控与消费明细 · 默认 ¥ 人民币</p>
        </div>
        <button className="btn primary" type="button">
          ＋ 创建预算规则
        </button>
      </div>
      <div className="tabs">
        <button className="on" type="button">
          预算规则
        </button>
        <button type="button">用量监控</button>
        <button type="button">模型单价</button>
      </div>
      <div className="g12">
        <div className="tablebox">
          <div className="tblscroll">
            <table>
              <thead>
                <tr>
                  <th className="sticky-l">预算规则</th>
                  <th>绑定对象</th>
                  <th>已用 / 上限</th>
                  <th>TPM / RPM</th>
                  <th>周期</th>
                  <th className="sticky-r">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="sticky-l">
                    <b>研发中心月度额度</b>
                    <span className="mono">budget-rd-2026</span>
                  </td>
                  <td>团队 · 研发中心</td>
                  <td>
                    <span className="prog">
                      <i className="w" style={{ width: "72%" }} />
                    </span>
                    ¥52 / ¥72
                  </td>
                  <td>100K / 600</td>
                  <td>自然月</td>
                  <td className="sticky-r">
                    <button className="btn sm" type="button">
                      编辑
                    </button>
                  </td>
                </tr>
                <tr>
                  <td className="sticky-l">
                    <b>zhanghe 个人上限</b>
                    <span className="mono">budget-zh-01</span>
                  </td>
                  <td>密钥 · ai-gw-zhanghe</td>
                  <td>
                    <span className="prog">
                      <i style={{ width: "18%" }} />
                    </span>
                    ¥13 / ¥72
                  </td>
                  <td>50K / 300</td>
                  <td>自然月</td>
                  <td className="sticky-r">
                    <button className="btn sm" type="button">
                      编辑
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="tfoot">
            <span>共 2 条规则 · 超额策略：拒绝请求并记录告警</span>
          </div>
        </div>
        <div className="card pad">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <b style={{ fontSize: "13px" }}>用量监控 · 按对象查看</b>
            <select>
              <option>ai-gw-zhanghe</option>
              <option>my-cosuse-key</option>
              <option>研发中心</option>
            </select>
          </div>
          <div className="g2" style={{ gridTemplateColumns: "1fr 1fr", gap: "9px", marginTop: "12px" }}>
            <div className="card pad" style={{ padding: "11px" }}>
              <div className="sub">当前周期用量</div>
              <b style={{ fontSize: "17px" }}>¥13.00</b>
              <div className="sub">上限 ¥72.00</div>
            </div>
            <div className="card pad" style={{ padding: "11px" }}>
              <div className="sub">总 Token</div>
              <b style={{ fontSize: "17px" }}>132.1K</b>
              <div className="sub">缓存 18.4K</div>
            </div>
            <div className="card pad" style={{ padding: "11px" }}>
              <div className="sub">输入 Token</div>
              <b style={{ fontSize: "17px" }}>56.2K</b>
            </div>
            <div className="card pad" style={{ padding: "11px" }}>
              <div className="sub">输出 Token</div>
              <b style={{ fontSize: "17px" }}>75.9K</b>
            </div>
          </div>
          <div className="hint" style={{ marginTop: "10px" }}>
            消费明细（示例）
          </div>
          <div className="tblscroll">
            <table>
              <thead>
                <tr>
                  <th>模型</th>
                  <th>输入</th>
                  <th>输出</th>
                  <th>时间</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>deepseek-v4-flash</td>
                  <td>3,210</td>
                  <td>4,880</td>
                  <td>12-23 10:16</td>
                </tr>
                <tr>
                  <td>deepseek-flash</td>
                  <td>1,120</td>
                  <td>2,240</td>
                  <td>12-22 16:14</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GuardrailsPage({ active }: { active: boolean }) {
  return (
    <div className={active ? "page show" : "page"} id="page-guardrails">
      <div className="pagehead">
        <div>
          <h1>安全护栏</h1>
          <p>内容审核与数据防泄漏 · 支持作用范围、命中统计与测试沙盒</p>
        </div>
        <div className="bar" style={{ margin: 0 }}>
          <button className="btn" type="button">
            测试沙盒
          </button>
          <button className="btn primary" type="button">
            ＋ 添加新护栏 ▾
          </button>
        </div>
      </div>
      <div className="tabs">
        <button className="on" type="button">
          护栏列表 (16)
        </button>
        <button type="button">护栏市场</button>
        <button type="button">命中日志</button>
        <button type="button">已提交的护栏</button>
      </div>
      <div className="bar">
        <input className="input" style={{ width: "240px" }} placeholder="搜索护栏名称或标识…" />
        <select>
          <option>状态：全部</option>
          <option>已启用</option>
          <option>已停用</option>
        </select>
        <select>
          <option>作用范围：全部</option>
          <option>全局</option>
          <option>指定模型</option>
          <option>指定团队</option>
        </select>
      </div>
      <div className="tablebox">
        <div className="tblscroll">
          <table>
            <thead>
              <tr>
                <th className="sticky-l">护栏名称</th>
                <th>状态</th>
                <th>作用范围</th>
                <th>类型 / 提供商</th>
                <th>近 7 日命中</th>
                <th>最近触发</th>
                <th className="sticky-r">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="sticky-l">
                  <b>敏感信息防护 · PII</b>
                  <span className="mono">protected-class-information</span>
                </td>
                <td>
                  <span className="tag ok">● 已启用</span>
                </td>
                <td>全局</td>
                <td>litellm_content_filter</td>
                <td>3 次</td>
                <td>12-23 10:16</td>
                <td className="sticky-r">
                  <button className="btn sm" type="button">
                    测试
                  </button>{" "}
                  <button className="btn sm" type="button">
                    编辑
                  </button>
                </td>
              </tr>
              <tr>
                <td className="sticky-l">
                  <b>凭证与密钥泄露拦截</b>
                  <span className="mono">credentials-api-keys</span>
                </td>
                <td>
                  <span className="tag ok">● 已启用</span>
                </td>
                <td>全局</td>
                <td>litellm_content_filter</td>
                <td>0 次</td>
                <td>—</td>
                <td className="sticky-r">
                  <button className="btn sm" type="button">
                    测试
                  </button>{" "}
                  <button className="btn sm" type="button">
                    编辑
                  </button>
                </td>
              </tr>
              <tr>
                <td className="sticky-l">
                  <b>金融数据合规</b>
                  <span className="mono">financial-pii</span>
                </td>
                <td>
                  <span className="tag ok">● 已启用</span>
                </td>
                <td>研发中心</td>
                <td>litellm_content_filter</td>
                <td>1 次</td>
                <td>12-22 16:14</td>
                <td className="sticky-r">
                  <button className="btn sm" type="button">
                    测试
                  </button>{" "}
                  <button className="btn sm" type="button">
                    编辑
                  </button>
                </td>
              </tr>
              <tr>
                <td className="sticky-l">
                  <b>自定义护栏</b>
                  <span className="mono">自定义护栏 · custom_code</span>
                </td>
                <td>
                  <span className="tag muted">○ 已停用</span>
                </td>
                <td>未绑定</td>
                <td>custom_code</td>
                <td>—</td>
                <td>—</td>
                <td className="sticky-r">
                  <button className="btn sm" type="button">
                    测试
                  </button>{" "}
                  <button className="btn sm" type="button">
                    编辑
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span>显示 4 / 16 条 · 内部标识降为副行，主列展示中文业务名称</span>
          <div className="pg">
            <button className="btn sm" type="button">
              ‹
            </button>
            <button className="btn sm" type="button">
              1
            </button>
            <button className="btn sm" type="button">
              2
            </button>
            <button className="btn sm" type="button">
              ›
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LogsPage({ active, onOpenDetail }: { active: boolean; onOpenDetail: (name: string) => void }) {
  return (
    <div className={active ? "page show" : "page"} id="page-logs">
      <div className="pagehead">
        <div>
          <h1>请求日志</h1>
          <p>追踪网关调用并审计管理操作</p>
        </div>
        <button className="btn" type="button">
          导出 CSV
        </button>
      </div>
      <div className="tabs">
        <button className="on" type="button">
          请求日志
        </button>
        <button type="button">审计日志</button>
        <button type="button">已删除的密钥</button>
        <button type="button">已删除的团队</button>
      </div>
      <div className="bar">
        <input className="input" style={{ width: "240px" }} placeholder="按请求 ID / 会话 ID 搜索…" />
        <select>
          <option>最近 24 小时</option>
          <option>最近 7 天</option>
        </select>
        <button className="btn" type="button">
          筛选器 ▾
        </button>
        <div className="sp" style={{ flex: 1 }} />
        <details className="adv">
          <summary>高级选项：实时追踪 / 隐藏健康检查 / 时区</summary>
          <div className="card pad" style={{ display: "flex", gap: "18px", flexWrap: "wrap", fontSize: "12px" }}>
            <label>
              <input type="checkbox" defaultChecked /> 实时追踪（每 15 秒刷新）
            </label>
            <label>
              <input type="checkbox" /> 隐藏健康检查
            </label>
            <label>
              <input type="checkbox" defaultChecked /> 浏览器本地时间
            </label>
          </div>
        </details>
        <button className="btn" type="button">
          刷新
        </button>
      </div>
      <div className="tablebox">
        <div className="tblscroll">
          <table>
            <thead>
              <tr>
                <th className="sticky-l">时间</th>
                <th>类型</th>
                <th>状态</th>
                <th>模型 / 密钥</th>
                <th>会话 ID</th>
                <th>请求 ID</th>
                <th>费用</th>
                <th>耗时</th>
                <th>TTFT</th>
                <th>团队</th>
                <th className="sticky-r">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="sticky-l">12-23 10:16:50</td>
                <td>
                  <span className="tag info">LLM</span>
                </td>
                <td>
                  <span className="tag ok">成功</span>
                </td>
                <td>
                  deepseek-v4-flash<span className="sub">ai-gw-zhanghe</span>
                </td>
                <td className="mono">532e87bd-35…</td>
                <td className="mono">021797995471…</td>
                <td>¥0.004</td>
                <td>5.28 s</td>
                <td>1.50 s</td>
                <td>研发中心</td>
                <td className="sticky-r">
                  <button className="btn sm" type="button" onClick={() => onOpenDetail("请求日志详情")}>
                    详情
                  </button>
                </td>
              </tr>
              <tr>
                <td className="sticky-l">12-22 16:14:02</td>
                <td>
                  <span className="tag info">LLM</span>
                </td>
                <td>
                  <span className="tag ok">成功</span>
                </td>
                <td>
                  deepseek-flash<span className="sub">my-cosuse-key</span>
                </td>
                <td className="mono">0168b9e0-1e…</td>
                <td className="mono">021797925579…</td>
                <td>¥0.003</td>
                <td>8.35 s</td>
                <td>1.95 s</td>
                <td>—</td>
                <td className="sticky-r">
                  <button className="btn sm" type="button" onClick={() => onOpenDetail("请求日志详情")}>
                    详情
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span>显示 1–2 条，共 2 条 · 费用列已与用量统计对齐</span>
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
    </div>
  );
}
