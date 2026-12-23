"use client";

/* eslint-disable i18next/no-literal-string -- static Chinese design prototype replica with fixed copy */
import { useState } from "react";

const OWNERS = ["我自己", "服务账号", "其他用户", "Agent"] as const;
const OWNER_HINTS = ["仅当前账号使用", "用于系统与后台集成", "代理指定成员", "智能体运行身份（新）"] as const;

type CreateKeyDrawerProps = {
  open: boolean;
  step: number;
  onStepChange: (step: number) => void;
  onClose: () => void;
};

export function CreateKeyDrawer({ open, step, onStepChange, onClose }: CreateKeyDrawerProps) {
  const [owner, setOwner] = useState<string>("我自己");

  const stepChange = (delta: number) => onStepChange(Math.min(3, Math.max(1, step + delta)));
  const stepClass = (index: number) => {
    if (index === step) return "step on";
    if (index < step) return "step done";
    return "step";
  };

  return (
    <>
      <div className={`mask${open ? " show" : ""}`} onClick={onClose} />
      <div className={`drawer${open ? " show" : ""}`}>
        <div className="dhead">
          <h2>创建新密钥</h2>
          <button className="btn sm" type="button" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="dbody">
          <div className="steps">
            <div className={stepClass(1)} id="st1">
              <span className="no">1</span>归属与名称
            </div>
            <div className={stepClass(2)} id="st2">
              <span className="no">2</span>权限边界
            </div>
            <div className={stepClass(3)} id="st3">
              <span className="no">3</span>确认并生成
            </div>
          </div>
          <div id="step-1" style={{ display: step === 1 ? "block" : "none" }}>
            <div className="fgroup">
              <div className="gt">密钥归属</div>
              <div className="cards3">
                {OWNERS.map((item, index) => (
                  <div key={item} className={`opt${owner === item ? " on" : ""}`} onClick={() => setOwner(item)}>
                    <b>{item}</b>
                    <span>{OWNER_HINTS[index]}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="fgroup">
              <div className="gt">基本信息</div>
              <div className="field">
                <label>密钥名称 *</label>
                <input className="input" placeholder="例如：研发中心-生产环境-DeepSeek" />
                <div className="help">便于在用量与日志中识别调用方，建议包含环境信息</div>
              </div>
              <div className="row2">
                <div className="field">
                  <label>组织</label>
                  <select>
                    <option>默认组织</option>
                  </select>
                </div>
                <div className="field">
                  <label>团队</label>
                  <select>
                    <option>不绑定团队（个人）</option>
                    <option>研发中心</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>项目（可选）</label>
                <select>
                  <option>不指定</option>
                </select>
              </div>
            </div>
            <div className="alert info">
              默认最小权限：第 2 步需显式选择模型范围、预算上限与到期时间，避免创建&quot;全权限永不过期&quot;密钥。
            </div>
          </div>
          <div id="step-2" style={{ display: step === 2 ? "block" : "none" }}>
            <div className="fgroup">
              <div className="gt">模型访问范围 *</div>
              <div className="field">
                <label>允许访问的模型</label>
                <select>
                  <option>仅 deepseek-v4-flash（推荐）</option>
                  <option>仅 deepseek-flash</option>
                  <option>按模型组选择…</option>
                  <option>允许访问所有模型（高风险）</option>
                </select>
                <div className="help">留空不再等价于&quot;所有模型&quot;，必须显式授权</div>
              </div>
            </div>
            <div className="fgroup">
              <div className="gt">配额与风控边界</div>
              <div className="row2">
                <div className="field">
                  <label>预算上限 (¥) *</label>
                  <input className="input" defaultValue="50" placeholder="必填，例如 50" />
                  <div className="help">达到上限后拒绝请求并触发告警</div>
                </div>
                <div className="field">
                  <label>到期时间 *</label>
                  <select>
                    <option>30 天后（推荐）</option>
                    <option>90 天后</option>
                    <option>1 年后</option>
                    <option>永不过期（高风险）</option>
                  </select>
                </div>
              </div>
              <div className="row2">
                <div className="field">
                  <label>每分钟请求数 RPM</label>
                  <input className="input" defaultValue="60" />
                </div>
                <div className="field">
                  <label>每分钟 Token TPM</label>
                  <input className="input" defaultValue="100000" />
                </div>
              </div>
              <div className="field">
                <label>IP 白名单（可选）</label>
                <input className="input" placeholder="例如 192.168.24.0/24，留空不限制" />
              </div>
            </div>
            <div className="alert warn">
              安全提示：若选择「所有模型」或「永不过期」，需在下一步二次确认。当前系统已存在 1
              个无预算、永不过期的密钥（ai-gw），建议收窄。
            </div>
          </div>
          <div id="step-3" style={{ display: step === 3 ? "block" : "none" }}>
            <div className="fgroup">
              <div className="gt">配置摘要</div>
              <div className="card pad" style={{ fontSize: "12px", lineHeight: 2 }}>
                <div>
                  归属：<b>{owner} · 个人（不绑定团队）</b>
                </div>
                <div>
                  名称：<b>研发中心-生产环境-DeepSeek</b>
                </div>
                <div>
                  模型范围：<b>仅 deepseek-v4-flash</b>
                </div>
                <div>
                  预算 / 到期：<b>¥50 / 30 天后</b> · RPM 60 · TPM 100,000
                </div>
                <div>
                  状态：<span className="tag ok">最小权限合规</span>
                </div>
              </div>
            </div>
            <div className="fgroup">
              <div className="gt">生成后调用示例</div>
              <div className="pre">{`curl http://192.168.24.200:4000/v1/chat/completions \\\n  -H "Authorization: Bearer <YOUR_VIRTUAL_KEY>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"model":"deepseek-v4-flash","messages":[{"role":"user","content":"你好"}]}'`}</div>
              <div className="help" style={{ marginTop: "8px" }}>
                密钥仅在生成时完整展示一次，支持一键复制与 cURL / Python / Node.js 示例切换。
              </div>
            </div>
          </div>
        </div>
        <div className="dfoot">
          <button className="btn" type="button" onClick={onClose}>
            取消
          </button>
          <button
            className="btn"
            id="prevBtn"
            type="button"
            style={{ display: step > 1 ? "inline-flex" : "none" }}
            onClick={() => stepChange(-1)}
          >
            上一步
          </button>
          <button className="btn primary" id="nextBtn" type="button" onClick={() => stepChange(1)}>
            {step === 3 ? "创建密钥（仅展示一次）" : "下一步"}
          </button>
        </div>
      </div>
    </>
  );
}

export function DetailDrawer({ name, onClose }: { name: string | null; onClose: () => void }) {
  const open = name !== null;
  return (
    <div className={`drawer${open ? " show" : ""}`} style={{ width: "min(480px,94vw)" }}>
      <div className="dhead">
        <h2>{name === "请求日志详情" ? "详情" : `密钥详情 · ${name ?? ""}`}</h2>
        <button className="btn sm" type="button" onClick={onClose}>
          ✕
        </button>
      </div>
      <div className="dbody">
        <div className="fgroup">
          <div className="gt">基本信息</div>
          <div className="card pad" style={{ fontSize: "12px", lineHeight: 2 }}>
            <div>
              密钥名称：<b>{name ?? ""}</b> <span className="tag ok">● 活跃</span>
            </div>
            <div>
              脱敏 Key：<span className="mono">sk-...XXXX</span>
            </div>
            <div>归属：我自己 / 研发中心</div>
            <div>模型范围：deepseek-v4-flash</div>
            <div>预算上限：¥50 · 已用 ¥13（26%）</div>
            <div>到期时间：2027-03-23</div>
            <div>限流：RPM 60 / TPM 100,000</div>
          </div>
        </div>
        <div className="fgroup">
          <div className="gt">治理建议</div>
          <div className="alert warn" style={{ margin: 0 }}>
            绑定预算与到期时间后风险敞口可控；定期轮换密钥可在下方一键操作。
          </div>
        </div>
      </div>
      <div className="dfoot">
        <button className="btn" type="button" onClick={onClose}>
          关闭
        </button>
        <button className="btn primary" type="button">
          收窄权限
        </button>
      </div>
    </div>
  );
}
