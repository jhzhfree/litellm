# 自适应路由器 —— 实时演示

一个 5 分钟的演示，展示 AI-SecurityGw 的自适应路由器如何实时学习到：智能模型更适合代码任务，而快速模型足以应对事实查询。

```
┌─ traffic.py ──┐    ┌─ litellm proxy ──────────┐    ┌─ dashboard.html ─┐
│ synthetic     │──▶│  adaptive_router strategy │──▶│  bandit bars +    │
│ chat sessions │    │  /adaptive_router/state  │    │  cost meter +     │
└───────────────┘    └──────────┬───────────────┘    │  activity log     │
                                │                     └───────────────────┘
                      ┌─────────▼───────────┐
                      │    chat.html        │
                      │  interactive chat   │
                      │  with preset        │
                      │  scenarios          │
                      └─────────────────────┘
```

## 文件

| 文件 | 作用 |
|---|---|
| `dashboard.html` | 实时老虎机仪表盘 —— 每 500 毫秒轮询 `/adaptive_router/state` |
| `chat.html` | 带预设场景的交互式聊天 —— 通过路由器发送真实请求 |
| `traffic.py` | 合成流量生成器 —— 驱动带标签的会话以进行自动化演示 |

## 你在看什么

- **老虎机后验分布** —— 每个 `(request_type, model)` 单元有一根 Beta(α, β) 条形图。随着 α 因正向反馈信号增长，条形图会逐渐填满。
- **选择占比** —— softmax 估计路由器当前针对该请求类型选择每个模型的频率。
- **成本计** —— 到目前为止的总支出，与"始终使用最昂贵模型"的对比。节省金额是核心数字。
- **活动日志** —— 实时显示每一个推动老虎机更新的信号。

## 1. 启动代理

仓库自带一个可用的示例配置：

```bash
export OPENAI_API_KEY=sk-...     # underlying models hit OpenAI
export AI_SECURITYGW_MASTER_KEY="sk-$(openssl rand -hex 32)"   # the example config reads its master key from here
echo "$AI_SECURITYGW_MASTER_KEY"       # copy it, the chat page and dashboard ask for it
uv run litellm \
    --config litellm/proxy/example_config_yaml/adaptive_router_example.yaml \
    --port 4000
```

`DATABASE_URL` 是可选的 —— 代理会回退到内置的 Neon 开发数据库。
等待约 15 秒，直到看到 `Application startup complete`。

## 2. 与路由器交互式聊天

在浏览器中打开 `chat.html`（与仪表盘相同的 `file://` 或 `python3 -m http.server` 方式）：

- 填入代理 URL 和 API 密钥后点击 **Connect**。
- 选择一个预设场景：
  - **🐛 Debug my code** —— 粘贴有问题的代码并获得修复
  - **💡 Brainstorm a feature** —— 针对产品能力进行头脑风暴
  - **📚 Explain a concept** —— 获得清晰的技术解释
  - **✍️ Write something** —— 起草邮件、文档或任何文字内容
- 已预填一条起始消息 —— 可以编辑或直接发送。
- 每条响应都会显示路由器选择了哪个模型以及推断出的请求类型（来自 `x-litellm-adaptive-router-model` 和 `x-litellm-request-type` 响应头）。
- 侧边栏的门控指示器会告诉你会话何时累积了足够消息、老虎机开始更新（4 轮以上）。

> **关于响应头的说明：** 只有在代理设置了 `Access-Control-Expose-Headers` 时，浏览器才能读取模型/类型响应头。AI-SecurityGw 默认会暴露它们。如果信息面板显示 `check dashboard`，路由器仍在工作 —— 你可以在 `dashboard.html` 中验证选择结果。

## 4. 打开仪表盘

仪表盘是一个单独的静态 HTML 文件。可以任选一种方式：

- **简单方式：** 双击 `dashboard.html`。大多数浏览器会从 `file://` 加载它，而 AI-SecurityGw 代理的 CORS 默认设置（`*`）会接受它。
- **如果你的浏览器阻止 `file://` 请求：**

  ```bash
  cd scripts/adaptive_router_demo
  python3 -m http.server 8080
  ```

  然后打开 <http://localhost:8080/dashboard.html>。

在连接栏中填写：

- **代理 URL：** `http://localhost:4000`
- **主密钥：** 步骤 1 中打印的 `AI_SECURITYGW_MASTER_KEY`。

点击 **Connect**。仪表盘每 500 毫秒轮询一次 `GET /adaptive_router/state`（仅限管理员的端点，每个配置的路由器返回一个快照）。

## 5. 驱动合成流量

在第二个终端中，将 `<your-master-key>` 替换为步骤 1 打印的密钥：

```bash
uv run python scripts/adaptive_router_demo/traffic.py \
    --proxy-url http://localhost:4000 \
    --api-key   <your-master-key> \
    --router    smart-cheap-router \
    --rounds    100 \
    --rate      0.5
```

它的工作过程：

- 每轮从一个小型带标签语料库中随机选择一个 `(request_type, prompt)`。
- 发送一段 5 条消息的对话（一次往返即通过 `SIGNAL_GATE_MIN_MESSAGES=4` 门控），从而触发调用后钩子并更新老虎机。
- 读取 `x-litellm-adaptive-router-model` 响应头以查看路由器的选择。
- 针对一个硬编码的判定标准进行伯努利试验：
  ```
  code_generation : smart=0.92  fast=0.35
  factual_lookup  : smart=0.90  fast=0.85
  writing         : smart=0.85  fast=0.55
  ```
- 成功时 → 发送一条后续消息，专门设计用于匹配满意度正则（并重新归类为同一类型）。老虎机单元获得 +α。
- 失败时 → 发送一条中性后续消息。不触发任何信号。

经过 50-80 轮后，你会看到 `code_generation` 明确偏向 `smart`，而 `factual_lookup` 仍接近抛硬币 —— 路由器从判定标准中学到了这种不对称性。

## 调参项

| 调参项 | 位置 | 改变什么 |
|---|---|---|
| 质量与成本的权重 | proxy yaml 中的 `adaptive_router_config.weights` | 偏向质量或节省 |
| 每单元的冷启动质量 | `litellm/router_strategy/adaptive_router/config.py` 中的 `COLD_START_MASS` | 先验被覆盖需要多久 |
| 每请求平均词元数 | 仪表盘输入框 | 成本计如何估算支出 |
| 判定标准 | `traffic.py` 中的 `ORACLE` 字典 | 哪种模型"应该"赢得哪类请求 |
| 驱动的会话数 | `--rounds` | 总学习预算 |
| 节流 | `--rate` | 会话之间的秒数 |

## 多路由器

如果你的代理有多个 `auto_router/adaptive_router` 部署，仪表盘会在条形图上方显示一个路由器下拉框。每个路由器相互独立；成本计按路由器计算（切换时会重置）。

## 故障排查

- **仪表盘中出现 "Disconnected" / HTTP 401** —— 主密钥错误。
- **HTTP 403** —— 你的密钥不是 `proxy_admin`。状态端点仅限管理员使用。请使用主密钥。
- **`/adaptive_router/state` 返回 HTTP 404** —— 代理已启动，但模型列表中没有 `auto_router/adaptive_router` 部署。
- **条形图不动** —— 检查代理日志中的 `record_turn` 活动。常见原因：请求没有包含 4 条以上消息，因此被信号门控跳过。`traffic.py` 已经构建 5 条消息的对话，所以只有当你修改过脚本时才会出现这种情况。
- **成本计保持为 $0** —— 你的模型部署没有在 `litellm_params` 中设置 `input_cost_per_token`。请添加它。
- **仪表盘控制台出现 CORS 错误** —— 在代理上设置 `LITELLM_CORS_ORIGINS=*`（默认值），或者改用 `python3 -m http.server` 提供 `dashboard.html`，而不是 `file://`。
