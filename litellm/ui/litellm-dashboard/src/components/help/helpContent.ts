/**
 * Offline help center content bundled with the UI image.
 *
 * Everything shown on /help lives in this module and the locale bundles: no
 * runtime fetch, no external documentation links. Keep both languages aligned
 * so switching the UI language switches the entire reading experience.
 */

export type HelpLanguage = "zh" | "en";
export type HelpRole = "ops" | "security" | "user";
export type HelpRoleFilter = "all" | HelpRole;

export type HelpCategoryId =
  | "deployment"
  | "models"
  | "keys-budgets"
  | "audit-logs"
  | "mcp"
  | "devices-auth"
  | "troubleshooting";

export type LocalizedText = Record<HelpLanguage, string>;

export interface HelpSection {
  title: LocalizedText;
  body: LocalizedText;
  code?: LocalizedText;
  bullets?: readonly LocalizedText[];
}

export interface HelpArticle {
  id: string;
  category: HelpCategoryId;
  roles: readonly HelpRole[];
  title: LocalizedText;
  summary: LocalizedText;
  tags: readonly LocalizedText[];
  sections: readonly HelpSection[];
}

export interface HelpCategory {
  id: HelpCategoryId;
  title: LocalizedText;
  summary: LocalizedText;
}

export const HELP_CATEGORIES: readonly HelpCategory[] = [
  {
    id: "deployment",
    title: { zh: "安装部署", en: "Installation & Deployment" },
    summary: { zh: "离线镜像启动、网络与时区口径", en: "Offline images, networking and timezone" },
  },
  {
    id: "models",
    title: { zh: "模型接入", en: "Model Integration" },
    summary: { zh: "模型配置、调用与本地定价表", en: "Model setup, calls and local pricing" },
  },
  {
    id: "keys-budgets",
    title: { zh: "密钥与预算", en: "Keys & Budgets" },
    summary: { zh: "虚拟密钥、额度与限额策略", en: "Virtual keys, budgets and limits" },
  },
  {
    id: "audit-logs",
    title: { zh: "审计日志", en: "Audit Logs" },
    summary: { zh: "内容审计、查询与指标监控", en: "Content audit, queries and metrics" },
  },
  {
    id: "mcp",
    title: { zh: "MCP", en: "MCP" },
    summary: { zh: "MCP 服务配置与工具调用", en: "MCP server setup and tool calls" },
  },
  {
    id: "devices-auth",
    title: { zh: "设备与授权", en: "Devices & Authorization" },
    summary: { zh: "账号权限、身份平台与客户端接入", en: "Accounts, identity and client access" },
  },
  {
    id: "troubleshooting",
    title: { zh: "故障排查", en: "Troubleshooting" },
    summary: { zh: "健康检查、错误码与修复清单", en: "Health checks, error codes and fixes" },
  },
];

export const HELP_ARTICLES: readonly HelpArticle[] = [
  // ── 安装部署 ────────────────────────────────────────────────────────────
  {
    id: "deploy-quickstart",
    category: "deployment",
    roles: ["ops"],
    title: { zh: "离线镜像部署与首次启动", en: "Offline image deployment and first start" },
    summary: {
      zh: "使用固定产品标签镜像启动 core、ui、db、monitor，并完成主配置与管理员口令初始化。",
      en: "Start core, ui, db and monitor with fixed product-tag images and initialize admin credentials.",
    },
    tags: [
      { zh: "docker compose", en: "docker compose" },
      { zh: "AI_SECURITYGW_MASTER_KEY", en: "AI_SECURITYGW_MASTER_KEY" },
      { zh: "proxy_config.yaml", en: "proxy_config.yaml" },
    ],
    sections: [
      {
        title: { zh: "1. 准备环境变量", en: "1. Prepare environment variables" },
        body: {
          zh: "复制 deploy/env.example 为 deploy/.env，修改 AI_SECURITYGW_MASTER_KEY、UI_USERNAME 与 UI_PASSWORD。镜像使用固定产品标签（例如 ai-gw/python:2、ai-gw/ui:2），不打时间戳标签，保证离线可复现。",
          en: "Copy deploy/env.example to deploy/.env and set AI_SECURITYGW_MASTER_KEY, UI_USERNAME and UI_PASSWORD. Images use fixed product tags (for example ai-gw/python:2 and ai-gw/ui:2), never timestamp tags, so offline rollouts stay reproducible.",
        },
        code: {
          zh: `cp deploy/env.example deploy/.env
# 编辑 deploy/.env，至少修改以下三项
AI_SECURITYGW_MASTER_KEY=sk-ai-gw-change-me
UI_USERNAME=admin
UI_PASSWORD=<强口令>
bash deploy/prepare.sh
docker compose -f deploy/docker-compose.prod.yml up -d`,
          en: `cp deploy/env.example deploy/.env
# Edit deploy/.env and change at least these three values
AI_SECURITYGW_MASTER_KEY=sk-ai-gw-change-me
UI_USERNAME=admin
UI_PASSWORD=<strong-password>
bash deploy/prepare.sh
docker compose -f deploy/docker-compose.prod.yml up -d`,
        },
      },
      {
        title: { zh: "2. 核对主配置挂载", en: "2. Verify the main config mount" },
        body: {
          zh: "core 容器以 /app/proxy_config.yaml 启动，外置挂载优先于镜像内置版本。修改后执行 docker restart ai-securitygw-core 生效；挂载文件必须是普通文件，缺失时被 Docker 创建为目录会导致启动失败。",
          en: "The core container starts with /app/proxy_config.yaml; the external mount takes precedence over the image default. Run docker restart ai-securitygw-core after edits. Mounted paths must be files: a missing file becomes a Docker directory and prevents startup.",
        },
        code: {
          zh: `ls -l deploy/{proxy_config.yaml,.env,model_prices_and_context_window.json,policy_templates.json}
docker compose -f deploy/docker-compose.prod.yml ps
curl -fsS http://127.0.0.1:4011/health/liveliness`,
          en: `ls -l deploy/{proxy_config.yaml,.env,model_prices_and_context_window.json,policy_templates.json}
docker compose -f deploy/docker-compose.prod.yml ps
curl -fsS http://127.0.0.1:4011/health/liveliness`,
        },
      },
    ],
  },
  {
    id: "deploy-network-timezone",
    category: "deployment",
    roles: ["ops", "security"],
    title: { zh: "host 网络、XFF 透传与上海时区", en: "Host networking, XFF passthrough and Shanghai timezone" },
    summary: {
      zh: "通过 nginx $remote_addr 写入 X-Forwarded-For，配合 use_x_forwarded_for 与 mcp_trusted_proxy_ranges 还原真实客户端 IP；统一 Asia/Shanghai（CST）。",
      en: "Pass the real client IP with nginx $remote_addr, use_x_forwarded_for and mcp_trusted_proxy_ranges; standardize on Asia/Shanghai (CST).",
    },
    tags: [
      { zh: "use_x_forwarded_for", en: "use_x_forwarded_for" },
      { zh: "mcp_trusted_proxy_ranges", en: "mcp_trusted_proxy_ranges" },
      { zh: "Asia/Shanghai", en: "Asia/Shanghai" },
    ],
    sections: [
      {
        title: { zh: "1. 配置 proxy_config.yaml", en: "1. Configure proxy_config.yaml" },
        body: {
          zh: "使用 host 网络或 Docker 端口映射时，core 看到的直连对端是宿主机或 nginx 网桥地址。nginx 使用 $remote_addr（而非 $proxy_add_x_forwarded_for）覆盖 XFF，避免外部伪造头被累积透传；core 仅信任 mcp_trusted_proxy_ranges 内的代理并读取其中写入的客户端 IP。",
          en: "With host networking or Docker port publishing, core sees the host or nginx bridge address as its direct peer. nginx sets X-Forwarded-For from $remote_addr (not $proxy_add_x_forwarded_for) so client-supplied headers cannot accumulate. core trusts only proxies listed in mcp_trusted_proxy_ranges.",
        },
        code: {
          zh: `# deploy/nginx.split.conf
proxy_set_header X-Forwarded-For $remote_addr;
proxy_set_header X-Real-IP $remote_addr;

# deploy/proxy_config.yaml
general_settings:
  use_x_forwarded_for: true
  mcp_trusted_proxy_ranges: ["172.19.0.1/32", "127.0.0.1/32"]

litellm_settings:
  timezone: Asia/Shanghai
  success_callback: ["prometheus"]`,
          en: `# deploy/nginx.split.conf
proxy_set_header X-Forwarded-For $remote_addr;
proxy_set_header X-Real-IP $remote_addr;

# deploy/proxy_config.yaml
general_settings:
  use_x_forwarded_for: true
  mcp_trusted_proxy_ranges: ["172.19.0.1/32", "127.0.0.1/32"]

litellm_settings:
  timezone: Asia/Shanghai
  success_callback: ["prometheus"]`,
        },
      },
      {
        title: { zh: "2. 时区与容器约定", en: "2. Timezone and container conventions" },
        body: {
          zh: "所有容器统一 TZ=Asia/Shanghai（CST，UTC+8），主配置 litellm_settings.timezone 同步设置为 Asia/Shanghai，日志与用量统计即按同一时区展示。调整 mcp_trusted_proxy_ranges 后需重启 core。",
          en: "Set TZ=Asia/Shanghai (CST, UTC+8) on every container and keep litellm_settings.timezone at Asia/Shanghai so logs and usage agree. Restart core after changing mcp_trusted_proxy_ranges.",
        },
        bullets: [
          {
            zh: "若审计日志里的客户端 IP 仍是 172.19.0.1 或 127.0.0.1，先检查 nginx 的 XFF 覆盖与 mcp_trusted_proxy_ranges 网段是否匹配。",
            en: "If audit logs still show 172.19.0.1 or 127.0.0.1, check the nginx XFF override and whether mcp_trusted_proxy_ranges matches the proxy peer.",
          },
          {
            zh: "不要直接信任来自公网的 X-Forwarded-For，只允许受控 nginx 网桥或本机网段进入信任列表。",
            en: "Never trust X-Forwarded-For from the public internet; allow only the controlled nginx bridge or loopback range.",
          },
        ],
      },
    ],
  },

  // ── 模型接入 ────────────────────────────────────────────────────────────
  {
    id: "models-add",
    category: "models",
    roles: ["ops", "user"],
    title: { zh: "添加模型并发起 OpenAI 兼容调用", en: "Add a model and send an OpenAI-compatible call" },
    summary: {
      zh: "镜像默认不内置任何模型，可通过 UI「模型与端点」动态添加，或在 proxy_config.yaml 的 model_list 中声明。",
      en: "The image ships with no built-in models. Add them from the UI's Model Management page or declare them in model_list inside proxy_config.yaml.",
    },
    tags: [
      { zh: "model_list", en: "model_list" },
      { zh: "store_model_in_db", en: "store_model_in_db" },
      { zh: "/v1/chat/completions", en: "/v1/chat/completions" },
    ],
    sections: [
      {
        title: { zh: "1. 配置模型", en: "1. Configure models" },
        body: {
          zh: "general_settings.store_model_in_db: true 允许在 UI 中直接添加模型并写入数据库。若采用文件方式，在 model_list 中声明 model_name（对外别名）与 litellm_params（上游模型与密钥，使用 os.environ/ 引用环境变量），随后重启 core。",
          en: "general_settings.store_model_in_db: true lets you add models in the UI and persist them in the database. For file-based setup, declare model_name (public alias) and litellm_params (upstream model and key via os.environ/) under model_list, then restart core.",
        },
        code: {
          zh: `general_settings:
  store_model_in_db: true

model_list:
  - model_name: deepseek-chat
    litellm_params:
      model: deepseek/deepseek-chat
      api_key: os.environ/DEEPSEEK_API_KEY`,
          en: `general_settings:
  store_model_in_db: true

model_list:
  - model_name: deepseek-chat
    litellm_params:
      model: deepseek/deepseek-chat
      api_key: os.environ/DEEPSEEK_API_KEY`,
        },
      },
      {
        title: { zh: "2. 验证调用", en: "2. Verify the call" },
        body: {
          zh: "使用 AI_SECURITYGW_MASTER_KEY 做冒烟测试；业务调用请改用 UI 签发的虚拟密钥。返回 404 且提示模型不存在时，核对 model_name 拼写与配置是否已重载。",
          en: "Smoke-test with AI_SECURITYGW_MASTER_KEY; use a virtual key issued from the UI for workload traffic. A 404 model-not-found usually means a misspelled model_name or a config that has not been reloaded.",
        },
        code: {
          zh: `curl -sS http://127.0.0.1:4011/v1/chat/completions \\
  -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"deepseek-chat","messages":[{"role":"user","content":"你好"}]}'`,
          en: `curl -sS http://127.0.0.1:4011/v1/chat/completions \\
  -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"deepseek-chat","messages":[{"role":"user","content":"Hello"}]}'`,
        },
      },
    ],
  },
  {
    id: "models-pricing",
    category: "models",
    roles: ["ops"],
    title: { zh: "本地定价表与热重载", en: "Local pricing table and hot reload" },
    summary: {
      zh: "通过 AI_SECURITYGW_MODEL_COST_MAP_PATH 挂载本地定价 JSON，不访问外网，支持 POST /reload/model_cost_map 热重载。",
      en: "Mount the local pricing JSON via AI_SECURITYGW_MODEL_COST_MAP_PATH without outbound access, and hot-reload with POST /reload/model_cost_map.",
    },
    tags: [
      { zh: "AI_SECURITYGW_MODEL_COST_MAP_PATH", en: "AI_SECURITYGW_MODEL_COST_MAP_PATH" },
      { zh: "reload/model_cost_map", en: "reload/model_cost_map" },
    ],
    sections: [
      {
        title: { zh: "1. 本地定价来源", en: "1. Local pricing source" },
        body: {
          zh: "默认只读本地挂载文件 deploy/model_prices_and_context_window.json，不拉取远程定价。需要覆盖或补充国内模型价格时直接编辑该文件；非法 JSON 的重载会失败并保留旧数据（fail-safe），修正后重试即可。",
          en: "By default only the mounted deploy/model_prices_and_context_window.json is read; remote pricing is never fetched. Edit that file to override or add domestic model prices. Reloading invalid JSON fails and keeps the previous data (fail-safe).",
        },
        code: {
          zh: `# deploy/docker-compose.prod.yml
AI_SECURITYGW_MODEL_COST_MAP_PATH: /app/model_prices_and_context_window.json
AI_SECURITYGW_LOCAL_MODEL_COST_MAP: 'true'`,
          en: `# deploy/docker-compose.prod.yml
AI_SECURITYGW_MODEL_COST_MAP_PATH: /app/model_prices_and_context_window.json
AI_SECURITYGW_LOCAL_MODEL_COST_MAP: 'true'`,
        },
      },
      {
        title: { zh: "2. 修改后热重载", en: "2. Hot reload after edits" },
        body: {
          zh: "文件写回后调用热重载接口，无需重启 core。随后在 UI「模型定价」页核对新价格与成本统计是否生效。",
          en: "After saving the file, call the reload endpoint without restarting core. Verify the updated prices in the UI's Model Pricing page and confirm cost tracking reflects them.",
        },
        code: {
          zh: `curl -fsS -X POST http://127.0.0.1:4011/reload/model_cost_map \\
  -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY"`,
          en: `curl -fsS -X POST http://127.0.0.1:4011/reload/model_cost_map \\
  -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY"`,
        },
      },
    ],
  },

  // ── 密钥与预算 ──────────────────────────────────────────────────────────
  {
    id: "keys-virtual",
    category: "keys-budgets",
    roles: ["ops", "security", "user"],
    title: { zh: "签发虚拟密钥并限制调用范围", en: "Issue virtual keys and scope their access" },
    summary: {
      zh: "使用管理密钥调用 /key/generate 创建虚拟密钥，设置预算、有效期、模型白名单与 RPM/TPM 限制。",
      en: "Call /key/generate with the master key to create a virtual key scoped by budget, expiry, models and RPM/TPM limits.",
    },
    tags: [
      { zh: "/key/generate", en: "/key/generate" },
      { zh: "max_budget", en: "max_budget" },
      { zh: "rpm_limit", en: "rpm_limit" },
    ],
    sections: [
      {
        title: { zh: "1. 创建密钥", en: "1. Create a key" },
        body: {
          zh: "业务系统只应使用虚拟密钥，不要把 AI_SECURITYGW_MASTER_KEY 下发到客户端。响应中的 key 仅在创建时完整返回，请立即交由秘密管理工具保存。",
          en: "Workloads must use virtual keys; never distribute AI_SECURITYGW_MASTER_KEY to clients. The generated key is returned in full only once—store it in your secret manager immediately.",
        },
        code: {
          zh: `curl -sS -X POST http://127.0.0.1:4011/key/generate \\
  -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "key_alias": "team-a-prod",
    "models": ["deepseek-chat"],
    "max_budget": 20,
    "duration": "30d",
    "rpm_limit": 60,
    "tpm_limit": 120000
  }'`,
          en: `curl -sS -X POST http://127.0.0.1:4011/key/generate \\
  -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "key_alias": "team-a-prod",
    "models": ["deepseek-chat"],
    "max_budget": 20,
    "duration": "30d",
    "rpm_limit": 60,
    "tpm_limit": 120000
  }'`,
        },
      },
      {
        title: { zh: "2. 使用与轮换", en: "2. Use and rotate" },
        body: {
          zh: "调用 /v1/chat/completions 时以 Bearer 方式传入虚拟密钥。密钥到期、额度耗尽或命中限流会返回 429；在 UI「虚拟密钥」页可查看用量并禁用/删除密钥。",
          en: "Pass the virtual key as a Bearer token to /v1/chat/completions. Expired keys, exhausted budgets and rate limits return 429. Review spend and disable or delete keys from the Virtual Keys page.",
        },
        code: {
          zh: `curl -sS http://127.0.0.1:4011/v1/chat/completions \\
  -H "Authorization: Bearer $AI_SECURITYGW_VIRTUAL_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"deepseek-chat","messages":[{"role":"user","content":"测试"}]}'`,
          en: `curl -sS http://127.0.0.1:4011/v1/chat/completions \\
  -H "Authorization: Bearer $AI_SECURITYGW_VIRTUAL_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"deepseek-chat","messages":[{"role":"user","content":"Test"}]}'`,
        },
      },
    ],
  },
  {
    id: "budgets-control",
    category: "keys-budgets",
    roles: ["ops", "security"],
    title: { zh: "预算、限额与本地策略模板", en: "Budgets, limits and local policy templates" },
    summary: {
      zh: "在 UI 配置团队/密钥预算与告警阈值，策略模板通过 AI_SECURITYGW_POLICY_TEMPLATES_PATH 本地挂载。",
      en: "Configure team and key budgets plus alert thresholds in the UI; policy templates are mounted locally via AI_SECURITYGW_POLICY_TEMPLATES_PATH.",
    },
    tags: [
      { zh: "AI_SECURITYGW_POLICY_TEMPLATES_PATH", en: "AI_SECURITYGW_POLICY_TEMPLATES_PATH" },
      { zh: "budgets", en: "budgets" },
      { zh: "429", en: "429" },
    ],
    sections: [
      {
        title: { zh: "1. 预算分层", en: "1. Budget layers" },
        body: {
          zh: "在 UI「预算」页为团队或密钥设置 max_budget 与周期，在「告警」页配置用量阈值。密钥预算、团队预算与 RPM/TPM 任一命中上限都会拒绝新请求，错误码为 429。",
          en: "Set max_budget and the period for teams or keys on the Budgets page, and add spend thresholds on the Alerts page. Exceeding a key budget, team budget or RPM/TPM cap rejects new requests with 429.",
        },
        bullets: [
          {
            zh: "预算币种与模型定价来自本地 AI_SECURITYGW_MODEL_COST_MAP_PATH 文件，定价缺失会导致成本按 0 计算。",
            en: "Budget currency and model pricing come from the local AI_SECURITYGW_MODEL_COST_MAP_PATH file; a missing price entry causes cost to be counted as 0.",
          },
          {
            zh: "需要临时放行时优先提高单个虚拟密钥额度，而不是关闭全局预算或放宽主密钥。",
            en: "For temporary allowance, raise a single virtual key's budget instead of disabling global budgets or loosening the master key.",
          },
        ],
      },
      {
        title: { zh: "2. 策略模板本地化", en: "2. Local policy templates" },
        body: {
          zh: "策略模板从本地 JSON 加载，不访问外网仓库；修改 deploy/policy_templates.json 后重启 core 生效。",
          en: "Policy templates load from a local JSON file rather than an external repository. Restart core after editing deploy/policy_templates.json.",
        },
        code: {
          zh: `# deploy/docker-compose.prod.yml
AI_SECURITYGW_POLICY_TEMPLATES_PATH: /app/policy_templates.json
# 挂载
- ./policy_templates.json:/app/policy_templates.json`,
          en: `# deploy/docker-compose.prod.yml
AI_SECURITYGW_POLICY_TEMPLATES_PATH: /app/policy_templates.json
# mount
- ./policy_templates.json:/app/policy_templates.json`,
        },
      },
    ],
  },

  // ── 审计日志 ────────────────────────────────────────────────────────────
  {
    id: "audit-logging",
    category: "audit-logs",
    roles: ["ops", "security"],
    title: { zh: "开启内容审计并检索请求日志", en: "Enable content audit and search request logs" },
    summary: {
      zh: "store_prompts_in_spend_logs 记录请求与响应内容；在 UI「日志」页按 request_id、虚拟密钥、模型与时间范围检索。",
      en: "store_prompts_in_spend_logs records request and response content; search by request_id, virtual key, model and time range on the Logs page.",
    },
    tags: [
      { zh: "store_prompts_in_spend_logs", en: "store_prompts_in_spend_logs" },
      { zh: "/v1/logs", en: "/v1/logs" },
      { zh: "request_id", en: "request_id" },
    ],
    sections: [
      {
        title: { zh: "1. 审计开关与存储", en: "1. Audit switch and storage" },
        body: {
          zh: "主配置开启 store_prompts_in_spend_logs: true 后，调用内容与响应会写入 PostgreSQL 请求日志。日志表同时记录真实客户端 IP（依赖 XFF 透传）、模型、token 用量与成本；按合规要求控制该开关与数据库访问权限。",
          en: "With store_prompts_in_spend_logs: true in the main config, prompts and responses are written to PostgreSQL spend logs along with the real client IP (via XFF), model, token usage and cost. Restrict this switch and database access according to your compliance policy.",
        },
        code: {
          zh: `general_settings:
  store_prompts_in_spend_logs: true
  use_x_forwarded_for: true`,
          en: `general_settings:
  store_prompts_in_spend_logs: true
  use_x_forwarded_for: true`,
        },
      },
      {
        title: { zh: "2. 查询与导出", en: "2. Query and export" },
        body: {
          zh: "在 UI「日志」页筛选并按 JSON/CSV 导出；排障时可先用 curl 按 request_id 核对单条记录，再结合护栏拦截状态定位原因。",
          en: "Filter and export JSON/CSV on the Logs page. When investigating, check a single record by request_id with curl, then inspect the guardrail verdict.",
        },
        code: {
          zh: `curl -sS "http://127.0.0.1:4011/v1/logs?request_id=<请求ID>" \\
  -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY"`,
          en: `curl -sS "http://127.0.0.1:4011/v1/logs?request_id=<request-id>" \\
  -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY"`,
        },
      },
    ],
  },
  {
    id: "audit-prometheus",
    category: "audit-logs",
    roles: ["ops"],
    title: { zh: "Prometheus 指标与外部系统入口", en: "Prometheus metrics and external console links" },
    summary: {
      zh: "success_callback: [\"prometheus\"] 暴露 /metrics；通过 AI_SECURITYGW_UI_PROMETHEUS_URL 与 AI_SECURITYGW_UI_IDENTITY_ADMIN_URL 配置 UI 外部跳转。",
      en: "success_callback: [\"prometheus\"] exposes /metrics; AI_SECURITYGW_UI_PROMETHEUS_URL and AI_SECURITYGW_UI_IDENTITY_ADMIN_URL configure UI shortcuts.",
    },
    tags: [
      { zh: "AI_SECURITYGW_UI_PROMETHEUS_URL", en: "AI_SECURITYGW_UI_PROMETHEUS_URL" },
      { zh: "AI_SECURITYGW_UI_IDENTITY_ADMIN_URL", en: "AI_SECURITYGW_UI_IDENTITY_ADMIN_URL" },
      { zh: "metrics", en: "metrics" },
    ],
    sections: [
      {
        title: { zh: "1. 启用指标抓取", en: "1. Enable metric scraping" },
        body: {
          zh: "在 litellm_settings 中启用 prometheus 回调，Prometheus 通过内网 core:4000/metrics 抓取，monitor 服务对外映射到 MONITOR_PORT（默认 9190）。",
          en: "Enable the prometheus callback in litellm_settings. Prometheus scrapes core:4000/metrics on the internal network; the monitor service publishes MONITOR_PORT (9190 by default).",
        },
        code: {
          zh: `litellm_settings:
  timezone: Asia/Shanghai
  success_callback: ["prometheus"]`,
          en: `litellm_settings:
  timezone: Asia/Shanghai
  success_callback: ["prometheus"]`,
        },
      },
      {
        title: { zh: "2. UI 外部入口", en: "2. External UI shortcuts" },
        body: {
          zh: "在 deploy/.env 中设置浏览器可达的 AI_SECURITYGW_UI_PROMETHEUS_URL 与 AI_SECURITYGW_UI_IDENTITY_ADMIN_URL；留空时 UI 不显示相应跳转。执行 bash deploy/apply-ip.sh <部署机IP> 可按部署机地址自动生成。",
          en: "Set browser-reachable AI_SECURITYGW_UI_PROMETHEUS_URL and AI_SECURITYGW_UI_IDENTITY_ADMIN_URL in deploy/.env; leave them empty to hide the shortcuts. bash deploy/apply-ip.sh <host-ip> derives them from the deployment IP.",
        },
        code: {
          zh: `AI_SECURITYGW_UI_IDENTITY_ADMIN_URL=http://<部署机IP>:18080/admin/
AI_SECURITYGW_UI_PROMETHEUS_URL=http://<部署机IP>:9190/`,
          en: `AI_SECURITYGW_UI_IDENTITY_ADMIN_URL=http://<host-ip>:18080/admin/
AI_SECURITYGW_UI_PROMETHEUS_URL=http://<host-ip>:9190/`,
        },
      },
    ],
  },

  // ── MCP ─────────────────────────────────────────────────────────────────
  {
    id: "mcp-config",
    category: "mcp",
    roles: ["ops", "security"],
    title: { zh: "配置 MCP 服务与可信代理网段", en: "Configure MCP servers and trusted proxy ranges" },
    summary: {
      zh: "在 proxy_config.yaml 的 mcp_servers 中声明 stdio / http 服务，并配合 mcp_trusted_proxy_ranges 校验来源 IP。",
      en: "Declare stdio or http servers under mcp_servers in proxy_config.yaml and validate source IPs with mcp_trusted_proxy_ranges.",
    },
    tags: [
      { zh: "mcp_servers", en: "mcp_servers" },
      { zh: "mcp_trusted_proxy_ranges", en: "mcp_trusted_proxy_ranges" },
      { zh: "stdio", en: "stdio" },
    ],
    sections: [
      {
        title: { zh: "1. 声明服务", en: "1. Declare servers" },
        body: {
          zh: "在 UI「MCP 服务器」页添加，或在主配置的 mcp_servers 下声明。stdio 类型依赖容器内可执行文件（如 uvx），http 类型填写内网可达的 MCP 端点；离线环境只使用内网地址或镜像内置工具。",
          en: "Add servers from the UI's MCP Servers page or declare them under mcp_servers in the main config. stdio requires an executable inside the container (such as uvx); http points to an internal MCP endpoint. Offline deployments should use only internal addresses or packaged tools.",
        },
        code: {
          zh: `mcp_servers:
  internal-docs:
    transport: "http"
    url: "http://127.0.0.1:8123/mcp"
    description: "内网知识库工具"
  local-fetch:
    transport: "stdio"
    command: "uvx"
    args: ["mcp-server-fetch"]`,
          en: `mcp_servers:
  internal-docs:
    transport: "http"
    url: "http://127.0.0.1:8123/mcp"
    description: "Internal knowledge base tools"
  local-fetch:
    transport: "stdio"
    command: "uvx"
    args: ["mcp-server-fetch"]`,
        },
      },
      {
        title: { zh: "2. 来源 IP 信任链", en: "2. Source IP trust chain" },
        body: {
          zh: "MCP 连接经过 nginx 反代时，需要 use_x_forwarded_for: true 与 mcp_trusted_proxy_ranges 同时配置，core 才能把 XFF 中的真实客户端 IP 用于鉴权与审计；配置不当会表现为 MCP 请求被拒或日志 IP 为网关地址。",
          en: "When MCP traffic passes through nginx, both use_x_forwarded_for: true and mcp_trusted_proxy_ranges are required so core uses the real IP in XFF for authorization and audit. Misconfiguration shows up as rejected MCP calls or the gateway address in logs.",
        },
        code: {
          zh: `general_settings:
  use_x_forwarded_for: true
  mcp_trusted_proxy_ranges: ["172.19.0.1/32", "127.0.0.1/32"]`,
          en: `general_settings:
  use_x_forwarded_for: true
  mcp_trusted_proxy_ranges: ["172.19.0.1/32", "127.0.0.1/32"]`,
        },
      },
    ],
  },
  {
    id: "mcp-calling",
    category: "mcp",
    roles: ["ops", "security", "user"],
    title: { zh: "通过网关调用 MCP 工具与工具策略", en: "Call MCP tools through the gateway and apply tool policies" },
    summary: {
      zh: "在 /v1/chat/completions 中声明 type: mcp 工具，或在 MCP 客户端配置网关 /mcp/ 地址与鉴权头。",
      en: "Declare a type: mcp tool in /v1/chat/completions, or point an MCP client at the gateway /mcp/ endpoint with its auth header.",
    },
    tags: [
      { zh: "require_approval", en: "require_approval" },
      { zh: "/mcp/", en: "/mcp/" },
      { zh: "tool-policies", en: "tool-policies" },
    ],
    sections: [
      {
        title: { zh: "1. 在对话请求中使用 MCP", en: "1. Use MCP in a chat completion" },
        body: {
          zh: "server_url 使用网关内注册的 MCP 服务名。require_approval 控制工具调用是否需要人工确认，敏感操作建议保持默认确认；工具执行记录同样进入审计日志。",
          en: "server_url refers to the MCP server name registered with the gateway. require_approval controls whether tool calls need confirmation—keep approval enabled for sensitive actions. Tool executions also appear in audit logs.",
        },
        code: {
          zh: `curl -sS -X POST http://127.0.0.1:4011/v1/chat/completions \\
  -H "Authorization: Bearer $AI_SECURITYGW_VIRTUAL_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "deepseek-chat",
    "messages": [{"role": "user", "content": "查询内网知识库目录"}],
    "tools": [{
      "type": "mcp",
      "server_url": "internal-docs",
      "server_label": "docs_mcp",
      "require_approval": "never"
    }]
  }'`,
          en: `curl -sS -X POST http://127.0.0.1:4011/v1/chat/completions \\
  -H "Authorization: Bearer $AI_SECURITYGW_VIRTUAL_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "deepseek-chat",
    "messages": [{"role": "user", "content": "List the internal knowledge base"}],
    "tools": [{
      "type": "mcp",
      "server_url": "internal-docs",
      "server_label": "docs_mcp",
      "require_approval": "never"
    }]
  }'`,
        },
      },
      {
        title: { zh: "2. MCP 客户端接入与工具治理", en: "2. MCP client setup and tool governance" },
        body: {
          zh: "支持 Streamable HTTP 的客户端可指向网关 /mcp/ 并携带虚拟密钥。安全管理员在 UI「工具策略」与「护栏」页对高风险工具设置审批与内容拦截，护栏提示语语言可由 AI_SECURITYGW_GUARDRAIL_VIOLATION_MESSAGE_LOCALE 控制（en 或 zh）。",
          en: "Streamable HTTP clients can point to the gateway /mcp/ endpoint with a virtual key. Security admins configure approvals and content guardrails on the Tool Policies and Guardrails pages; AI_SECURITYGW_GUARDRAIL_VIOLATION_MESSAGE_LOCALE selects the violation message language (en or zh).",
        },
        code: {
          zh: `{
  "mcpServers": {
    "AI-SecurityGw": {
      "url": "http://127.0.0.1:4011/mcp/",
      "headers": {
        "x-litellm-api-key": "Bearer $AI_SECURITYGW_VIRTUAL_KEY"
      }
    }
  }
}`,
          en: `{
  "mcpServers": {
    "AI-SecurityGw": {
      "url": "http://127.0.0.1:4011/mcp/",
      "headers": {
        "x-litellm-api-key": "Bearer $AI_SECURITYGW_VIRTUAL_KEY"
      }
    }
  }
}`,
        },
      },
    ],
  },

  // ── 设备与授权 ──────────────────────────────────────────────────────────
  {
    id: "auth-users",
    category: "devices-auth",
    roles: ["ops", "security"],
    title: { zh: "管理员账号、角色与身份平台", en: "Admin accounts, roles and the identity platform" },
    summary: {
      zh: "UI 登录使用 UI_USERNAME/UI_PASSWORD，角色分为运维管理员、安全管理员与普通用户；身份平台入口由 AI_SECURITYGW_UI_IDENTITY_ADMIN_URL 配置。",
      en: "UI login uses UI_USERNAME/UI_PASSWORD; roles cover ops admin, security admin and regular users. The identity console shortcut uses AI_SECURITYGW_UI_IDENTITY_ADMIN_URL.",
    },
    tags: [
      { zh: "UI_USERNAME", en: "UI_USERNAME" },
      { zh: "AI_SECURITYGW_UI_IDENTITY_ADMIN_URL", en: "AI_SECURITYGW_UI_IDENTITY_ADMIN_URL" },
      { zh: "roles", en: "roles" },
    ],
    sections: [
      {
        title: { zh: "1. 初始账号与权限边界", en: "1. Initial account and permission boundaries" },
        body: {
          zh: "部署后立即修改 deploy/.env 中的 UI_USERNAME 与 UI_PASSWORD，并重启相关容器。按最小权限分配角色：运维管理员负责部署、模型与密钥额度；安全管理员负责护栏、工具策略与审计；普通用户仅使用被授权的模型与自身密钥。",
          en: "Change UI_USERNAME and UI_PASSWORD in deploy/.env immediately after deployment and restart affected containers. Apply least privilege: ops admins manage deployment, models and key budgets; security admins manage guardrails, tool policies and audit; regular users only access assigned models and their own keys.",
        },
        bullets: [
          {
            zh: "AI_SECURITYGW_MASTER_KEY 只用于管理与应急，禁止作为业务应用的长期凭据。",
            en: "Reserve AI_SECURITYGW_MASTER_KEY for administration and break-glass use; never embed it in applications.",
          },
          {
            zh: "身份复用场景需在 deploy/.env 中配置身份平台地址与 JWT 参数，并按内网安全要求限制暴露面。",
            en: "For identity reuse, configure the identity platform URL and JWT parameters in deploy/.env and restrict exposure on the internal network.",
          },
        ],
      },
      {
        title: { zh: "2. 身份平台入口", en: "2. Identity console shortcut" },
        body: {
          zh: "AI_SECURITYGW_UI_IDENTITY_ADMIN_URL 指向浏览器可达的身份平台管理地址（如 http://<部署机IP>:18080/admin/）；留空时 UI 不展示该入口。",
          en: "AI_SECURITYGW_UI_IDENTITY_ADMIN_URL points to the browser-reachable identity admin console (for example http://<host-ip>:18080/admin/); empty means no shortcut in the UI.",
        },
        code: {
          zh: `bash deploy/apply-ip.sh <部署机IP>
# 自动更新 deploy/.env 中的 AI_SECURITYGW_UI_IDENTITY_ADMIN_URL
# 与 AI_SECURITYGW_UI_PROMETHEUS_URL`,
          en: `bash deploy/apply-ip.sh <host-ip>
# Updates AI_SECURITYGW_UI_IDENTITY_ADMIN_URL and
# AI_SECURITYGW_UI_PROMETHEUS_URL in deploy/.env`,
        },
      },
    ],
  },
  {
    id: "auth-device",
    category: "devices-auth",
    roles: ["security", "user"],
    title: { zh: "客户端与设备接入授权", en: "Client and device access authorization" },
    summary: {
      zh: "为每个客户端/设备签发独立虚拟密钥，结合模型白名单、有效期、预算与客户端 IP 审计控制接入。",
      en: "Issue a dedicated virtual key per client or device, combining model allowlists, expiry, budgets and client IP auditing.",
    },
    tags: [
      { zh: "key_alias", en: "key_alias" },
      { zh: "duration", en: "duration" },
      { zh: "X-Forwarded-For", en: "X-Forwarded-For" },
    ],
    sections: [
      {
        title: { zh: "1. 一机一密钥", en: "1. One key per device" },
        body: {
          zh: "在 UI「虚拟密钥」页为每台设备或应用创建带 key_alias 的密钥，设置 duration 与 max_budget。出现泄密或设备丢失时只禁用该别名，不影响其他业务；客户端 IP 由 nginx XFF 透传后在「日志」页可追溯。",
          en: "Create a key with a key_alias for each device or app on the Virtual Keys page, with duration and max_budget. If a device is lost or a key leaks, disable just that alias; client IPs remain traceable on the Logs page through nginx XFF.",
        },
        code: {
          zh: `curl -sS -X POST http://127.0.0.1:4011/key/generate \\
  -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"key_alias":"device-lab-01","models":["deepseek-chat"],"max_budget":5,"duration":"7d"}'`,
          en: `curl -sS -X POST http://127.0.0.1:4011/key/generate \\
  -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"key_alias":"device-lab-01","models":["deepseek-chat"],"max_budget":5,"duration":"7d"}'`,
        },
      },
      {
        title: { zh: "2. 客户端接入检查清单", en: "2. Client checklist" },
        body: {
          zh: "确认请求地址指向 UI/网关反代暴露的 OpenAI 兼容路径，Authorization 使用 Bearer <虚拟密钥>；MCP 客户端使用 /mcp/ 与 x-litellm-api-key 头。禁止在前端代码、日志或截图中留存明文密钥。",
          en: "Point clients at the gateway's OpenAI-compatible path with Authorization: Bearer <virtual-key>; MCP clients use /mcp/ with the x-litellm-api-key header. Never leave plaintext keys in frontend code, logs or screenshots.",
        },
      },
    ],
  },

  // ── 故障排查 ────────────────────────────────────────────────────────────
  {
    id: "ts-health",
    category: "troubleshooting",
    roles: ["ops"],
    title: { zh: "健康检查与启动失败排查", en: "Health checks and startup failures" },
    summary: {
      zh: "按 ui → core → db → monitor 顺序检查容器状态、liveliness 端点与挂载文件，定位启动阻塞。",
      en: "Inspect container status, liveliness endpoint and mounts in ui → core → db → monitor order to locate startup blockers.",
    },
    tags: [
      { zh: "health/liveliness", en: "health/liveliness" },
      { zh: "docker logs", en: "docker logs" },
      { zh: "healthz", en: "healthz" },
    ],
    sections: [
      {
        title: { zh: "1. 快速检查", en: "1. Quick checks" },
        body: {
          zh: "先看编排状态与 core 日志，再分别探测 core 的 /health/liveliness 与 ui 的 /healthz。若 core 未就绪，ui 反代会返回 502/504。",
          en: "Check Compose status and core logs first, then probe core /health/liveliness and ui /healthz. If core is not ready, the ui reverse proxy returns 502/504.",
        },
        code: {
          zh: `docker compose -f deploy/docker-compose.prod.yml ps
docker logs --tail=100 ai-securitygw-core
curl -fsS http://127.0.0.1:4011/health/liveliness
curl -fsS http://127.0.0.1:4000/healthz`,
          en: `docker compose -f deploy/docker-compose.prod.yml ps
docker logs --tail=100 ai-securitygw-core
curl -fsS http://127.0.0.1:4011/health/liveliness
curl -fsS http://127.0.0.1:4000/healthz`,
        },
      },
      {
        title: { zh: "2. 常见启动阻塞", en: "2. Common startup blockers" },
        body: {
          zh: "挂载的 proxy_config.yaml 或 JSON 文件不存在时被 Docker 建成目录；YAML 缩进错误或非法 JSON 会导致 core 启动即退出；数据库密码与 DATABASE_URL 不一致会让健康检查一直失败。修正后执行 docker restart ai-securitygw-core（或重建编排）。",
          en: "A missing mounted proxy_config.yaml or JSON file is created as a directory by Docker; bad YAML indentation or invalid JSON makes core exit immediately; a DB password mismatch with DATABASE_URL keeps health checks failing. Fix and run docker restart ai-securitygw-core (or recreate the stack).",
        },
        bullets: [
          {
            zh: "日志时间比预期晚/早 8 小时：核对 TZ=Asia/Shanghai 与 litellm_settings.timezone 是否同时设置。",
            en: "Logs shifted by 8 hours: verify both TZ=Asia/Shanghai and litellm_settings.timezone are set.",
          },
          {
            zh: "帮助页打不开：确认 UI 镜像构建包含 src/app/help，并用 /ui/help 访问静态导出路径。",
            en: "Help page unavailable: confirm the UI image build includes src/app/help and open the static export path /ui/help.",
          },
        ],
      },
    ],
  },
  {
    id: "ts-common",
    category: "troubleshooting",
    roles: ["ops", "security", "user"],
    title: { zh: "常见错误码与修复清单", en: "Common error codes and fix checklist" },
    summary: {
      zh: "按 401/403/404/429/500 与护栏拦截逐项定位：凭据、模型别名、预算限流、上游密钥及提示语语言。",
      en: "Triage 401/403/404/429/500 and guardrail blocks: credentials, model alias, budgets, upstream keys and violation message language.",
    },
    tags: [
      { zh: "401 / 429 / 500", en: "401 / 429 / 500" },
      { zh: "AI_SECURITYGW_GUARDRAIL_VIOLATION_MESSAGE_LOCALE", en: "AI_SECURITYGW_GUARDRAIL_VIOLATION_MESSAGE_LOCALE" },
    ],
    sections: [
      {
        title: { zh: "1. HTTP 状态码对照", en: "1. HTTP status reference" },
        body: {
          zh: "先用响应体中的 request_id 在 UI「日志」页定位同一条请求，再按状态码处理。",
          en: "Find the same request by its request_id on the Logs page, then follow the status-code checklist.",
        },
        bullets: [
          {
            zh: "401：主密钥或虚拟密钥无效/已禁用，核对 Authorization: Bearer 与 deploy/.env 中的 AI_SECURITYGW_MASTER_KEY。",
            en: "401: master or virtual key invalid/disabled; check Authorization: Bearer and AI_SECURITYGW_MASTER_KEY in deploy/.env.",
          },
          {
            zh: "403：角色或工具策略拒绝访问，检查用户角色、模型白名单与「工具策略」配置。",
            en: "403: role or tool policy denied access; check user role, model allowlist and Tool Policies.",
          },
          {
            zh: "404：model 名称未注册，核对 model_list 的 model_name 或先在「模型与端点」页添加模型。",
            en: "404: model not registered; check model_name in model_list or add the model in Model Management.",
          },
          {
            zh: "429：预算耗尽、密钥过期或 RPM/TPM 限流，查看「预算」与「虚拟密钥」页额度。",
            en: "429: budget exhausted, key expired or RPM/TPM limit reached; check Budgets and Virtual Keys.",
          },
          {
            zh: "500：上游模型凭据或网络异常，检查 os.environ/ 引用的环境变量（如 DEEPSEEK_API_KEY）并查看 core 日志。",
            en: "500: upstream credential or network error; check os.environ/ variables such as DEEPSEEK_API_KEY and core logs.",
          },
        ],
      },
      {
        title: { zh: "2. 护栏拦截与审计 IP 异常", en: "2. Guardrail blocks and unexpected audit IPs" },
        body: {
          zh: "护栏命中时先在「护栏监控」页查看命中规则；面向终端用户展示中文提示可设置 AI_SECURITYGW_GUARDRAIL_VIOLATION_MESSAGE_LOCALE=zh（默认 en）。若日志里的客户端 IP 是网桥地址，按 XFF 口径核对 nginx 的 $remote_addr 透传与 mcp_trusted_proxy_ranges。",
          en: "For guardrail hits, inspect the triggered rule on the Guardrails Monitor page. To show Chinese violation messages to end users set AI_SECURITYGW_GUARDRAIL_VIOLATION_MESSAGE_LOCALE=zh (default en). If audit IPs show a bridge address, recheck nginx $remote_addr passthrough and mcp_trusted_proxy_ranges.",
        },
        code: {
          zh: `# deploy/.env
AI_SECURITYGW_GUARDRAIL_VIOLATION_MESSAGE_LOCALE=zh`,
          en: `# deploy/.env
AI_SECURITYGW_GUARDRAIL_VIOLATION_MESSAGE_LOCALE=zh`,
        },
      },
    ],
  },
];

/** All searchable text for one article in the requested language. */
export const helpArticleSearchText = (article: HelpArticle, language: HelpLanguage): string => {
  const pick = (text: LocalizedText) => text[language];
  const parts: string[] = [
    pick(article.title),
    pick(article.summary),
    ...article.tags.map(pick),
  ];
  for (const section of article.sections) {
    parts.push(pick(section.title), pick(section.body));
    if (section.code) parts.push(pick(section.code));
    if (section.bullets) parts.push(...section.bullets.map(pick));
  }
  return parts.join("\n").toLocaleLowerCase();
};

/** Case-insensitive full-text match over title, summary and body; all terms must appear. */
export const matchesHelpSearch = (article: HelpArticle, language: HelpLanguage, query: string): boolean => {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = helpArticleSearchText(article, language);
  return terms.every((term) => haystack.includes(term));
};

export const helpArticlesForCategory = (category: HelpCategoryId | "all"): readonly HelpArticle[] =>
  category === "all" ? HELP_ARTICLES : HELP_ARTICLES.filter((article) => article.category === category);

export const helpCategoryById = (id: HelpCategoryId): HelpCategory | undefined =>
  HELP_CATEGORIES.find((category) => category.id === id);
