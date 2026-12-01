# 通过 LiteLLM 使用你的 ChatGPT 订阅

在 Codex 或 Pi 中登录 ChatGPT，并通过你已有的 LiteLLM 代理发送模型请求。客户端会保留你的登录状态并刷新它。每个请求都使用该客户端的 ChatGPT 账户，而一个独立的 LiteLLM 虚拟密钥控制网关访问和用量归属。

管理员按照常规模型配置添加一个 `chatgpt/` 模型。无需向代理添加任何 ChatGPT 登录信息。这沿用了与提供商透传相同的独立密钥约定，包括 Claude Code 订阅转发。

## 向代理添加模型

复用你现有的代理。如果还没有代理，请遵循 [proxy quickstart](https://docs.litellm.ai/docs/proxy/docker_quick_start)。将此条目合并到其模型列表中并重启代理：

```yaml
model_list:
  - model_name: gpt-6-luna
    litellm_params:
      model: chatgpt/gpt-6-luna
    model_info:
      mode: responses
```

使用调用方订阅可用的模型。虚拟密钥必须允许所暴露的模型名称。对于仅客户端部署，不要设置已保存的 ChatGPT 登录和 API 凭据。显式的跨提供商回退可能产生单独的 API 费用；不要为仅订阅流量配置它们。

## 配置 Codex

使用你现有的 LiteLLM URL 和分配给网关用户的虚拟密钥。在启动 Codex 的环境中将该密钥导出为 `LITELLM_API_KEY`。请勿把该值写入已提交的配置。

将以下提供商添加到 `~/.codex/config.toml`，并保留你的其他设置：

```toml
model = "gpt-6-luna"
model_provider = "litellm_subscription"

[model_providers.litellm_subscription]
name = "LiteLLM subscription"
base_url = "https://litellm.example.com/v1"
wire_api = "responses"
supports_websockets = false
requires_openai_auth = true
env_http_headers = { "x-litellm-api-key" = "LITELLM_API_KEY" }
```

将 `https://litellm.example.com` 替换为你的代理 URL。本地代理通常使用 `http://localhost:4000/v1`。启动 Codex，如有需要登录 ChatGPT，然后使用订阅可用的模型发送提示词。所选模型必须与网关暴露的名称一致。

`lite` CLI 可以在每次启动 Codex 时设置该提供商，而无需编辑 `config.toml`。导出 `LITELLM_PROXY_URL` 和 `LITELLM_PROXY_API_KEY`，然后运行 `lite codex --subscription`。运行 `lite config set codex_subscription true` 可将其设为默认。

对于受管工作区发布，请使用 OpenAI 的 [gateway configuration guide](https://learn.chatgpt.com/docs/enterprise/sign-in-with-chatgpt-through-a-gateway)。

## 原生兼容性与 Pi

要使用原生 Codex 模型目录和请求格式，请将 Codex 的 `base_url` 改为 `https://litellm.example.com/backend-api/codex`。该路由使用相同的凭据。ChatGPT 模型保留其上游名称，无需单独部署。

### 混合 ChatGPT 和 LiteLLM 模型

在原生路由上，Codex 的模型选择器会先显示 OpenAI 的目录，然后显示虚拟密钥可使用的其他 chat 和 responses 模型。选择其中一个后，Codex 的请求会通过 LiteLLM 的 `/v1/responses`，并应用该密钥常规的路由、预算、护栏和日志记录。代理会从该请求中移除 ChatGPT bearer 和账户请求头，因此其他提供商和你的回调永远不会收到它们。当某个名称由其他提供商以完全匹配的 `model_name` 提供、通过路由器的 `model_group_alias` 提供，或作为团队的公开模型名称提供时，就会以此方式路由。ChatGPT 模型、仅由通配符部署匹配的名称，或 OpenAI 目录为调用方 ChatGPT 账户列出的名称会保持透传，因此 OpenAI 后续添加的模型仍使用订阅，即使其他提供商的部署具有相同名称。代理会从 Codex 抓取的目录中获知该账户的列表，或使用调用方的登录信息向 OpenAI 询问。当它无法获取该列表时（例如 OpenAI 宕机、请求超时或客户端不是 Codex），所有请求在接下来的一分钟内都保持透传，就像 LiteLLM 模型加入选择器之前一样。当密钥可使用许多模型时，选择器只列出符合 Codex 目录大小限制的模型，代理会记录一条警告，说明省略了多少个。

对于目录条目未列出任何推理投入级别的 LiteLLM 模型，Codex 的选择器会发送 `none` 推理投入。在 `litellm_settings: drop_params: true` 下，代理会针对不支持 `none` 的模型丢弃该参数，由提供商应用其自己的默认值。如果某个模型的成本映射条目或 `model_info` 设置了 `supports_none_reasoning_effort: true`，则会保留该参数。没有 `drop_params` 时，该推理投入会原样传递给提供商。

Codex 还会在每一轮发送其 ChatGPT 应用工具，对于 LiteLLM 模型，这会在每一轮增加数十万提示词元。在 Codex 的 `config.toml` 中的 `[features]` 下设置 `apps = false` 即可关闭它们。

只有可调用 `/v1/responses` 的密钥才会获得这些模型。如果某个密钥的 `allowed_routes` 仅覆盖原生路由，它看到的 OpenAI 目录保持不变，并且它发送的每个请求都使用订阅。

Codex 会在每一轮把之前的推理项发回。代理会标记 LiteLLM 模型在该路由上返回的推理内容，包括 OpenAI 和 Azure 部署。当会话切换到 ChatGPT 模型时，代理会在将请求转发给 OpenAI 之前丢弃这些项，因为 OpenAI 会拒绝它们。消息、工具调用和 ChatGPT 自身的推理会保留，LiteLLM 模型仍会收到它自己的推理。

当目录为某个密钥加入 LiteLLM 模型时，其 `ETag` 是 OpenAI 的 ETag 与这些模型的摘要，该密钥的响应会在 `X-Models-Etag` 中携带相同的值。当两者匹配时，Codex 会保留其缓存目录；当 OpenAI 的目录或该密钥的模型发生变化时，会重新抓取。目录未加入 LiteLLM 模型的密钥会保留 OpenAI 的 ETag。

### 使用访问组限制原生模型

带有模型允许列表的密钥需要一条规则，以覆盖 OpenAI 随时间新增的 ChatGPT 名称。将订阅通配符放入一个访问组，使用 `chatgpt/` 名称：

```yaml
model_list:
  - model_name: chatgpt/gpt-*
    litellm_params:
      model: chatgpt/gpt-*
    model_info:
      access_groups: ["chatgpt-native"]
  - model_name: chatgpt/codex-*
    litellm_params:
      model: chatgpt/codex-*
    model_info:
      access_groups: ["chatgpt-native"]
```

然后将 `chatgpt-native` 加入该密钥的模型列表，与它应可访问的其他模型名称并列。在原生路由上，仅持有某名称 `chatgpt/` 形式的密钥会按该形式检查，因此当密钥可调用 `chatgpt/gpt-5.6-sol` 时，对 `gpt-5.6-sol` 的请求会被允许。该密钥可以调用所有匹配通配符的 ChatGPT 模型，包括代理配置中未列出的模型。

在 `/v1` 上，这些通配符只匹配请求 `chatgpt/` 名称的请求，因此普通 `gpt-` 或 `codex-` 名称的请求仍会走原来的位置，例如 `*` 全匹配部署。没有 ChatGPT 登录时，对 `chatgpt/` 名称的 `/v1` 请求会回退到代理自身保存的登录（如果有），因此请按上文所述不设置该登录。

### 配置 Pi

在 Pi 中登录内置的 `openai-codex` 提供商。将此覆盖合并到 `~/.pi/agent/models.json`，并在启动 Pi 前将你的 LiteLLM 虚拟密钥导出为 `LITELLM_API_KEY`：

```json
{
  "providers": {
    "openai-codex": {
      "baseUrl": "https://litellm.example.com/backend-api/codex",
      "headers": {
        "x-litellm-api-key": "LITELLM_API_KEY"
      }
    }
  }
}
```

保留 Pi 的订阅登录作为提供商凭据。请求头的值指定的是环境变量名，而不是要粘贴到文件中的密钥。

## 验证账户用量

发送一条提示词，并在 LiteLLM 的 Logs 页面查看完成的请求。其网关用户/密钥和词元计数应与调用方一致。为每个人提供各自的 LiteLLM 虚拟密钥，以便分别归属。网关凭据和 ChatGPT 登录是分别认证的；LiteLLM 不会确认这两个身份属于同一个人。

原生路由是 `GET /backend-api/codex/models` 和 `POST /backend-api/codex/responses`。模型请求使用上游模型名称，因此受限的 LiteLLM 密钥需要上面的 `chatgpt-native` 访问组或该确切名称。OpenAI 的模型目录以其原生格式返回；在其中看到某个模型并不会覆盖网关权限。

代理会将 ChatGPT bearer 和账户请求头转发到固定的 OpenAI Codex 端点。它会从上游请求中移除网关凭据和 cookie，并在日志回调中编辑掉凭据请求头。客户端仍负责刷新和重新认证。原生透传会原样返回认证和配额错误，不会切换订阅。标准模型路由在 ChatGPT 重试时会保留调用方登录；显式配置的跨提供商回退使用其自己的凭据。显式的工作区请求头会保留，供 OpenAI 验证。

此流程不会通过仪表板关联账户，也不会合并订阅额度。请使用支持通过自定义模型提供商进行 ChatGPT 认证的 Codex 构建版本。该集成转发 HTTP 和 SSE 请求；它不会添加原生 WebSocket 或其他 Codex 后端路由。
