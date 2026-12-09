# AI Security Gateway 代理 CLI

AI Security Gateway 代理 CLI 是一个用于管理 AI Security Gateway 代理服务器的命令行工具。它提供管理模型、查看服务器状态以及与代理服务器交互的命令。

## 安装

```bash
uv tool install 'litellm[proxy]'
```

## 配置

CLI 可以通过环境变量、命令行选项或持久化配置文件进行配置：

- `LITELLM_PROXY_URL`：AI Security Gateway 代理服务器的基础 URL（默认：http://localhost:4000）
- `LITELLM_PROXY_API_KEY`：用于认证的 API 密钥

要避免在每个 shell 会话中都导出 `LITELLM_PROXY_URL`，可将代理 URL 一次性存入 `~/.litellm/config.json`：

```bash
lite config set base_url https://your-proxy.example.com
```

用以下命令管理存储的配置：

```bash
lite config get base_url    # print the stored value
lite config get             # print all stored config
lite config unset base_url  # remove the stored value
```

基础 URL 按以下优先级顺序解析：

1. `--base-url` 命令行选项
2. `LITELLM_PROXY_URL` 环境变量
3. `~/.litellm/config.json` 中的 `base_url`
4. `http://localhost:4000`

直接运行 `lite` 进入的交互式 shell 在 `http://localhost:4000` 之前多一步：你上次通过 `lite login` 登录的服务器，除非你传了 `--api-key` 或设置了 `LITELLM_PROXY_API_KEY`，因为那个密钥不是为该服务器签发的。像 `lite keys delete` 这样的一次性命令绝不会自行选用那个服务器。在 shell 内，一行 `lite ...` 会在 shell 的服务器上运行，并使用它指定的任何密钥，除非同时指定了 `--base-url`。

### 在列表中隐藏命令

将 `lite` 交给最终用户的部署通常希望只展示它的一部分。以逗号分隔存储要从列表中排除的命令：

```bash
lite config set hidden_commands codex,opencode
lite config unset hidden_commands   # list everything again
```

隐藏的命令会从 `lite --help` 和交互式 shell 的 "Available commands" 区块中消失，但仍可运行，以便现有脚本继续工作

## 全局选项

- `--version`, `-v`：打印 AI Security Gateway 代理客户端和服务器的版本并退出。

示例：

```bash
lite version
# or
lite --version
# or
lite -v
```

## 命令

### 模型管理

CLI 提供多个命令来管理 AI Security Gateway 代理服务器上的模型：

#### 列出模型

查看所有可用模型：

```bash
lite models list [--format table|json]
```

选项：

- `--format`：输出格式（table 或 json，默认：table）

#### 模型信息

获取所有模型的详细信息：

```bash
lite models info [options]
```

选项：

- `--format`：输出格式（table 或 json，默认：table）
- `--columns`：以逗号分隔的要显示的列列表。有效列：
  - `public_model`
  - `upstream_model`
  - `credential_name`
  - `created_at`
  - `updated_at`
  - `id`
  - `input_cost`
  - `output_cost`

默认列：`public_model`、`upstream_model`、`updated_at`

#### 添加模型

向代理添加新模型：

```bash
lite models add <model-name> [options]
```

选项：

- `--param`, `-p`：key=value 格式的模型参数（可多次指定）
- `--info`, `-i`：key=value 格式的模型信息（可多次指定）

示例：

```bash
lite models add gpt-4 -p api_key=sk-123 -p api_base=https://api.openai.com -i description="GPT-4 model"
```

#### 获取模型信息

获取特定模型的信息：

```bash
lite models get [--id MODEL_ID] [--name MODEL_NAME]
```

选项：

- `--id`：要检索的模型 ID
- `--name`：要检索的模型名称

#### 删除模型

从代理删除模型：

```bash
lite models delete <model-id>
```

#### 更新模型

更新现有模型的配置：

```bash
lite models update <model-id> [options]
```

选项：

- `--param`, `-p`：key=value 格式的模型参数（可多次指定）
- `--info`, `-i`：key=value 格式的模型信息（可多次指定）

#### 导入模型

从 YAML 文件导入模型：

```bash
lite models import models.yaml
```

选项：

- `--dry-run`：显示将导入的内容，但不做任何更改。
- `--only-models-matching-regex <regex>`：只导入 `litellm_params.model` 匹配给定正则的模型。
- `--only-access-groups-matching-regex <regex>`：只导入 `model_info.access_groups` 中至少有一项匹配给定正则的模型。

示例：

1. 从 YAML 文件导入所有模型：

```bash
lite models import models.yaml
```

2. 试运行（显示将导入的内容）：

```bash
lite models import models.yaml --dry-run
```

3. 只导入模型名称包含 'gpt' 的模型：

```bash
lite models import models.yaml --only-models-matching-regex gpt
```

4. 只导入访问组包含 'beta' 的模型：

```bash
lite models import models.yaml --only-access-groups-matching-regex beta
```

5. 组合两个过滤器：

```bash
lite models import models.yaml --only-models-matching-regex gpt --only-access-groups-matching-regex beta
```

### 凭据管理

CLI 提供管理 AI Security Gateway 代理服务器上凭据的命令：

#### 列出凭据

查看所有可用凭据：

```bash
lite credentials list [--format table|json]
```

选项：

- `--format`：输出格式（table 或 json，默认：table）

table 格式显示：
- 凭据名称
- 自定义 LLM 提供商

#### 创建凭据

创建新凭据：

```bash
lite credentials create <credential-name> --info <json-string> --values <json-string>
```

选项：

- `--info`：包含凭据信息（例如 custom_llm_provider）的 JSON 字符串
- `--values`：包含凭据值（例如 api_key）的 JSON 字符串

示例：

```bash
lite credentials create azure-cred \
  --info '{"custom_llm_provider": "azure"}' \
  --values '{"api_key": "sk-123", "api_base": "https://example.azure.openai.com"}'
```

#### 获取凭据

获取特定凭据的信息：

```bash
lite credentials get <credential-name>
```

#### 删除凭据

删除凭据：

```bash
lite credentials delete <credential-name>
```

### 密钥管理

CLI 提供管理 AI Security Gateway 代理服务器上 API 密钥的命令：

#### 列出密钥

查看所有 API 密钥：

```bash
lite keys list [--format table|json] [options]
```

选项：

- `--format`：输出格式（table 或 json，默认：table）
- `--page`：分页的页码
- `--size`：每页的项目数
- `--user-id`：按用户 ID 筛选密钥
- `--team-id`：按团队 ID 筛选密钥
- `--organization-id`：按组织 ID 筛选密钥
- `--key-hash`：按特定密钥哈希筛选
- `--key-alias`：按密钥别名筛选
- `--return-full-object`：返回完整的密钥对象
- `--include-team-keys`：在响应中包含团队密钥

#### 生成密钥

生成新的 API 密钥：

```bash
lite keys generate [options]
```

选项：

- `--models`：以逗号分隔的允许模型列表
- `--aliases`：模型别名映射的 JSON 字符串
- `--spend`：此密钥的最大支出限制
- `--duration`：密钥有效期（例如 '24h'、'7d'）
- `--key-alias`：密钥的别名/名称
- `--team-id`：要与该密钥关联的团队 ID
- `--user-id`：要与该密钥关联的用户 ID
- `--budget-id`：要与该密钥关联的预算 ID
- `--config`：其他配置参数的 JSON 字符串

示例：

```bash
lite keys generate --models gpt-4,gpt-3.5-turbo --spend 100 --duration 24h --key-alias my-key --team-id team123
```

#### 删除密钥

按密钥或别名删除 API 密钥：

```bash
lite keys delete [--keys <comma-separated-keys>] [--key-aliases <comma-separated-aliases>]
```

选项：

- `--keys`：以逗号分隔的要删除的 API 密钥列表
- `--key-aliases`：以逗号分隔的要删除的密钥别名列表

示例：

```bash
lite keys delete --keys sk-key1,sk-key2 --key-aliases alias1,alias2
```

#### 获取密钥信息

获取特定 API 密钥的信息：

```bash
lite keys info --key <key-hash>
```

选项：

- `--key`：要获取信息的密钥哈希

示例：

```bash
lite keys info --key sk-key1
```

### 用户管理

CLI 提供管理 AI Security Gateway 代理服务器上的用户的命令：

#### 列出用户

查看所有用户：

```bash
lite users list
```

#### 获取用户信息

获取特定用户的信息：

```bash
lite users get --id <user-id>
```

#### 创建用户

创建新用户：

```bash
lite users create --email user@example.com --role internal_user --alias "Alice" --team team1 --max-budget 100.0
```

#### 删除用户

按 user_id 删除一个或多个用户：

```bash
lite users delete <user-id-1> <user-id-2>
```

### 聊天命令

CLI 提供通过 AI Security Gateway 代理服务器与聊天模型交互的命令：

#### 聊天补全

创建聊天补全：

```bash
lite chat completions <model> [options]
```

参数：
- `model`：要使用的模型（例如 gpt-4、claude-2）

选项：
- `--message`, `-m`：'role:content' 格式的消息。可多次指定以创建对话。
- `--temperature`, `-t`：0 到 2 之间的采样温度
- `--top-p`：0 到 1 之间的核采样参数
- `--n`：要生成的补全数量
- `--max-tokens`：要生成的最大词元（token）数
- `--presence-penalty`：介于 -2.0 和 2.0 之间的存在惩罚
- `--frequency-penalty`：介于 -2.0 和 2.0 之间的频率惩罚
- `--user`：最终用户的唯一标识符

示例：

1. 简单补全：
```bash
lite chat completions gpt-4 -m "user:Hello, how are you?"
```

2. 多消息对话：
```bash
lite chat completions gpt-4 \
  -m "system:You are a helpful assistant" \
  -m "user:What's the capital of France?" \
  -m "assistant:The capital of France is Paris." \
  -m "user:What's its population?"
```

3. 带生成参数：
```bash
lite chat completions gpt-4 \
  -m "user:Write a story" \
  --temperature 0.7 \
  --max-tokens 500 \
  --top-p 0.9
```

### HTTP 命令

CLI 提供向 AI Security Gateway 代理服务器直接发起 HTTP 请求的命令：

#### 发起 HTTP 请求

向任意端点发起 HTTP 请求：

```bash
lite http request <method> <uri> [options]
```

参数：
- `method`：HTTP 方法（GET、POST、PUT、DELETE 等）
- `uri`：URI 路径（将追加到 base_url）

选项：
- `--data`, `-d`：要在请求体中发送的数据（作为 JSON 字符串）
- `--json`, `-j`：要在请求体中发送的 JSON 数据（作为 JSON 字符串）
- `--header`, `-H`：'key:value' 格式的 HTTP 头。可多次指定。

示例：

1. 列出模型：
```bash
lite http request GET /models
```

2. 创建聊天补全：
```bash
lite http request POST /chat/completions -j '{"model": "gpt-4", "messages": [{"role": "user", "content": "Hello"}]}'
```

3. 使用自定义头测试连接：
```bash
lite http request GET /health/test_connection -H "X-Custom-Header:value"
```

### 运行编码智能体

启动一个编码智能体，其所有 LLM 流量都通过你的 AI Security Gateway 代理路由。每个受支持的智能体都有自己的命令，因此除了智能体名称之外无需记住其他内容：

```bash
lite claude
lite codex
lite opencode
lite pi
```

你在智能体名称之后输入的任何内容都会原样转发给它，因此常用标志仍然有效：

```bash
lite claude --resume
lite codex exec "summarize the repo"
```

每个命令都会解析你的 AI Security Gateway 密钥（当未存储密钥且你在终端时通过 SSO 登录；否则需要 `LITELLM_PROXY_API_KEY` 或 `--api-key`），针对代理校验该密钥以便错误凭据立即失败而不是在智能体深处才失败，导出智能体读取的环境变量，然后用智能体进程替换自身。

为每个智能体选择对应的变量。Claude Code 获得 `ANTHROPIC_BASE_URL`（代理根路径，因此它会追加 `/v1/messages`）和 `ANTHROPIC_AUTH_TOKEN`，并清除任何游离的 `ANTHROPIC_API_KEY`，使代理令牌优先；还获得 `ENABLE_TOOL_SEARCH=true`（除非你已设置），这样即使基础 URL 是代理而非第一方 Anthropic 主机，Claude Code 也会保持工具搜索开启。它还获得 `CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY=1`（同样除非你已设置），使 Claude Code v2.1.129+ 从代理的 `/v1/models` 填充其 `/model` 选择器；Claude Code 只列出 id 包含 `claude` 或 `anthropic` 的条目，因此代理将其他每个组以 `claude-router-<UTF-8 hex of the group name>` 的形式列出给 Claude Code，并将输入窗口达到 1M 的组标记为 `[1m]`，对该 id 的请求由该组服务。较旧的 Claude Code 版本会忽略该变量。将其导出为 `0` 可关闭发现。Codex 和 OpenCode 获得 `OPENAI_BASE_URL`（代理加 `/v1`）和 `OPENAI_API_KEY`。Codex 忽略 `OPENAI_BASE_URL`，因此还通过作为 `-c` 配置覆盖传入的自定义提供商将其指向代理（HTTP/SSE Responses 传输，因为代理不支持 Responses WebSocket 协议）。OpenCode 还获得 `OPENCODE_CONFIG_CONTENT`，其中包含一个生成的 `litellm` 提供商（`@ai-sdk/openai-compatible`、代理 `/v1` URL、`{env:OPENAI_API_KEY}`），并为你的密钥在 `/v1/models` 上可见的每个聊天模型提供一个模型条目，因此其模型选择器无需手工维护 `opencode.json` 即可镜像代理；OpenCode 会将其合并到你自己的配置文件之上，如果你已经导出 `OPENCODE_CONFIG_CONTENT`，则保留你的设置。当无法获取列表时，`lite opencode` 会在 stderr 说明并在仍然启动。Codex 获得相同的列表作为目录文件 `$CODEX_HOME/litellm-models.json`（默认 `~/.codex/`），以 `-c model_catalog_json=<path>` 传入，使 `/model` 恰好列出代理的聊天模型；若某个代理模型已为所安装的 Codex 所知（例如 `gpt-5.5`），则保留该 Codex 自身的条目及其推理级别和提示词，只有它在选择器中的位置来自代理；而 Codex 未知的模型则获得 Codex 用于未知 `-m` slug 的普通条目，并附带其模型组在 `/model_group/info` 上列出且所安装 Codex 能解析的推理级别。启动前，`lite codex` 向安装的 Codex 请求其自身列表，然后让它读回写入的文件（两者都通过 `codex debug models`），当获取、其中任何一步或写入失败时（低于 0.130 的 Codex 版本没有该命令），它会在 stderr 说明并使用 Codex 内置目录启动，同时留下一个被拒绝的文件

pi 完全忽略基础 URL 环境变量，因此 `lite pi` 目前虽不在 `lite --help` 命令列表中列出，但功能完整，它以不同方式接线：在移交之前，它从代理的 `/v1/models` 获取你的密钥可用的模型（如可用，还从 `/model_group/info` 获取每个模型的上下文窗口和输出上限），并将它们同步到 pi 的 `~/.pi/agent/models.json` 中的一个 `litellm` 提供商条目（遵循 `PI_CODING_AGENT_DIR`），然后通过在注入的 `--model litellm/<id>` 上启动 pi 到该提供商的第一个模型。只有那一个提供商条目会被重写；文件的其余部分（包括任何其他自定义提供商）保持不变。该条目以 `$LITELLM_PROXY_API_KEY` 引用密钥，包装器为会话导出它，因此令牌本身从不落盘，而在包装器之外直接使用 `pi` 只会显示 litellm 模型不可用。该条目还开启 pi 的会话头（`x-session-id`，由 pi 0.80.7 及更高版本发送），因此一个 pi 会话的每一轮聊天在日志中共享一个会话 id，并在开启会话亲和性时固定到一个部署。自定义 `pi --session-id` 必须至少为 8 个字母、数字、`_` 或 `-`，代理才能读取它。你自己的标志位于注入的固定模型之后，因此 `lite pi --model litellm/<other-id>` 优先，并且在 TUI 内 `/model` 选择器会列出所有已同步的 litellm 模型。

选项（这些属于包装器，因此放在智能体自己的标志之前）：

- `--skip-verify`：跳过启动前的密钥检查（离线或使用非标准认证时有用）。

要固定模型，传智能体自己的模型标志（例如 `lite claude --model my-proxy-model`、`lite codex -m my-proxy-model` 或 `lite pi --model my-proxy-model`），或导出智能体读取的变量（Claude Code 用 `ANTHROPIC_MODEL` / `ANTHROPIC_SMALL_FAST_MODEL`）；包装器保留你已设置的任何内容。智能体最终请求的任何模型都必须存在于代理上，因为请求会落在代理的 `/v1/messages`（Anthropic）或 `/v1/chat/completions` 和 `/v1/responses`（OpenAI）端点上。

#### 关于 `lite login` 凭据

`lite login` 铸造的令牌是短期的、按会话的智能体凭据，不是托管的虚拟密钥。它的范围限于你所认证的用户和团队，继承该用户和团队的模型和预算，并在代理上像同一团队的虚拟密钥一样被强制执行（护栏、路由、日志、支出）。支出计入共享的团队和用户预算，因此运行多个智能体（或多次登录）不会给每个会话各自独立的预算；它们都消耗同一份团队/用户额度。没有单独的每会话上限，因此持续的智能体使用不会被限制在一个很小的聊天会话限额内。

该凭据按设计是短期的（默认 24h，可通过 `LITELLM_CLI_JWT_EXPIRATION_HOURS` 配置）；再次运行 `lite login` 可刷新它，这也会重新读取你最新的团队和用户设置。它不会出现在 Keys UI 中，也无法在会话中途轮换或撤销。`lite auth print-token`（可用作 Claude Code 的 `apiKeyHelper`）在最初的 24 小时内打印它而不向代理询问，若你在客户端设置了 `LITELLM_CLI_JWT_EXPIRATION_HOURS` 则按该时长。之后，`print-token` 和 `lite whoami` 会询问代理是否仍接受该令牌，一旦代理拒绝，`print-token` 就会失败。没有静默续期，因此长时间运行的会话需要在代理的令牌有效期每次耗尽时重新 `lite login`。如果代理的令牌有效期少于 24 小时，请在客户端设置相同的 `LITELLM_CLI_JWT_EXPIRATION_HOURS`，使 `print-token` 在令牌耗尽后停止打印。`lite up` 仍会在令牌比该客户端窗口更旧时启动新的登录。它将令牌作为静态密钥复制到 Claude Code 的设置中且从不续期，因此新登录给 Claude Code 的是代理的完整令牌有效期，而不是旧令牌的剩余时间。`lite claude`、`lite codex`、`lite opencode` 和 `lite pi` 在默认部署上都可使用它；不需要 `EXPERIMENTAL_UI_LOGIN`。`lite login --pkce` 是重新登录的例外：它通过系统浏览器使用 OAuth 授权码和 PKCE 登录，并将刷新令牌与密钥一起存储，因此每条 `lite` 命令和 `lite auth print-token` 都会在密钥即将过期前自行续期，`lite whoami` 显示当前密钥的到期时间，`lite logout` 会在代理上撤销刷新令牌（它需要代理服务器提供 `/.well-known/litellm-cli-auth`；参见[使用 PKCE 的浏览器登录](https://docs.litellm.ai/docs/proxy/cli_sso#browser-sign-in-with-pkce)）。当续期被拒绝时，例如在另一个凭据副本上运行了 `lite logout` 之后，命令会在 stderr 打印原因，并在密钥耗尽后告诉你要再次运行 `lite login --pkce`。只有持有者能通过 `lite logout` 提前结束 `--pkce` 会话；管理员没有对应按钮，但每次续期都会重新读取代理上的用户，因此停用用户或将其移出团队会使下一次续期失败，密钥会在 `LITELLM_CLI_JWT_EXPIRATION_HOURS` 内耗尽。在有多个 worker 或副本的代理上，配置 Redis（`litellm_settings.cache` 配合 Redis `cache_params`，或 `general_settings.coordination_redis`），使刷新令牌保持一次性且 `lite logout` 在每个 worker 上生效；没有 Redis 时每个 worker 各自保存记录。如果你需要一个长期、可轮换且出现在 Keys UI 中的密钥，请在仪表板中创建一个专用虚拟密钥，并通过 `--api-key` 或 `LITELLM_PROXY_API_KEY` 传入

### 让每个 Claude Code 会话都通过代理

`lite claude` 只包装单次调用，而 `lite up` 更进一步：它修改 `~/.claude/settings.json`（Claude Code 自身的配置文件），使之后启动的每个 Claude Code 会话——从任何终端、直接用 `claude` 正常启动、无需包装器——都通过你的 AI Security Gateway 代理路由。它在这些键缺失时将 `env.ANTHROPIC_BASE_URL` 设为代理 URL、`env.ENABLE_TOOL_SEARCH` 设为 `true`、`env.CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY` 设为 `1`，将它解析出的密钥（你新执行的 `lite login` 或显式的 `--api-key`）作为静态令牌写入 `env.ANTHROPIC_AUTH_TOKEN`，清除任何游离的 `ANTHROPIC_API_KEY` 或 `apiKeyHelper`，使没有任何东西与该令牌冲突，并保持文件中其他所有设置不变。它会在修改前备份原文件。这里不会写入 `apiKeyHelper`：否则 Claude Code 会在每次凭据刷新时派生 `lite`（及其 keychain 检查），因此改为复制密钥，且 `lite up` 停止时会恢复文件

有两件事必须已经成立：你已运行 `lite login`（或传入了密钥），且代理已经可访问，因为 `lite up` 不会为你启动代理

```bash
lite login
litellm --config litellm/proxy/dev_config.yaml &
lite up
```

`lite up` 在前台运行并阻塞。按 Ctrl-C 停止它，这会恢复原始设置文件并退出。如果进程被非正常终止——`kill -9`、崩溃——设置文件会保持被修改状态，`lite down` 是手动恢复路径：在之后的任何时候运行它都可以从同一备份恢复

这是一次性的文件修改和恢复，不是实时流量拦截器。在 `lite up` 启动之前已经在运行的 Claude Code 会话会保留其自身启动时加载的 `ANTHROPIC_BASE_URL` 和令牌，而 `lite up` 停止时仍在运行的会话会继续通过代理路由直到退出；只有补丁生效期间*启动*的会话才会受影响，并且只有恢复后*新建*的会话才会直接回到 Anthropic

不支持 Cursor：它没有可通过这种方式热补丁的等价文件配置，因为其模型路由位于自身的应用存储中并通过 GUI 配置

#### 在登录时永久生效

`lite up` 的补丁只在其运行期间保持。要在登录时接好 Claude Code 并保持这种状态，给 `lite login` 传 `--config-claude`：

```bash
lite --base-url https://your-proxy.example.com login --config-claude
```

它写入与 `lite up` 相同的设置：`env.ANTHROPIC_BASE_URL`、`env.ENABLE_TOOL_SEARCH`、`env.CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY`，以及本次登录铸造的密钥作为 `env.ANTHROPIC_AUTH_TOKEN`，但方式是持久的：无需保持前台进程，`lite unconfigure claude` 会恢复它所做的更改（见下文）。`~/.claude/settings.json` 中的每个其他键都被保留，文件不存在时会创建，并以仅所有者权限原子写入。普通的 `lite login` 不变；除非你传该标志，否则你的 Claude Code 配置不会发生任何变化

文件中的密钥属于本次登录，因此随其过期（默认 24h）：之后再次运行 `lite login --config-claude`，它会就地重写密钥。早期版本写入的是运行 `lite auth print-token` 的 `apiKeyHelper`，因此后续登录会自动刷新 Claude Code；这意味着 Claude Code 在每次凭据刷新时都要派生完整的 `lite` 启动（包括 keychain 检查），所以现在不再写入该 helper，下一次 `--config-claude` 或 `configure claude` 会清除残留的 helper。与 `lite up` 一样，当有 `lite up` 会话持有备份时该标志拒绝运行，并告诉你要先运行 `lite down`

#### 使用虚拟密钥一次性配置 Claude Code 或 Codex

用你的网关 URL 和长期虚拟密钥运行设置向导：

```bash
lite configure --api-key sk-... --gateway-url https://your-proxy.example.com
```

选择 Claude Code、Codex 或两者，然后为每个选中的智能体选择一个网关模型。向导在更改设置前会校验密钥并读取你的密钥可访问的模型。像平常一样用 `claude` 或 `codex` 启动任一已配置的智能体；网关连接跨终端持续有效，无需包装器或导出的 API 密钥

你的网关、虚拟密钥和模型选择与每个智能体的撤销记录分开保存。命令在应用前保存已验证的选择；如果应用失败，`lite configure` 会重试这些已保存的选择。断开连接会保留该设置，因此你可以无需重复向导而重新连接：

```bash
lite unconfigure
lite configure
```

`lite configure` 会为当前智能体目录复用所有已保存的设置。指定智能体名称可只重新连接该智能体，例如 `lite configure claude` 或 `lite configure codex`。当密钥和模型仍然有效时，已保存的设置无需终端即可工作

运行 `lite reconfigure` 可用预填的已保存值编辑你的选择，或运行 `lite reconfigure codex` 编辑单个智能体。智能体选择器决定编辑哪些设置；未选中的智能体保留其设置。对于 Claude Code，在向导中选择其自身默认值，或使用 `lite configure claude --default-model` 移除 AI Security Gateway 的模型固定。省略 `--model` 会保留你已保存的选择

`lite unconfigure --forget` 撤销它仍拥有的设置并删除已保存的设置，包括其中保存的密钥。`lite unconfigure claude --forget` 只忘记 Claude Code。两者在之前断开连接后仍可用。已保存的设置文件具有仅所有者权限，并遵循与撤销记录相同的已解析配置文件范围，包括 `CLAUDE_CONFIG_DIR` 和 `CODEX_HOME`。如果原始凭据无法安全恢复，则待处理的撤销记录仍然可用。如果撤销记录缺失，智能体设置保持不变，命令会要求你手动移除任何剩余的网关连接和密钥；忘记已保存的 profile 不会清除不属于它的智能体设置

`--gateway-url` 也接受部署路径前缀和尾部 `/v1`。`--base-url` 是别名。当前命令行或环境选项会覆盖已保存的设置值。否则，已有设置会提供其自身的网关；首次设置会回退到已保存的 CLI URL 或提示输入。更改网关需要该网关的密钥，因此旧的已保存密钥绝不会用于不同的目标

对于脚本化设置，指定智能体和模型：

```bash
lite configure --gateway-url https://your-proxy.example.com codex --api-key sk-... --model my-coding-model
lite unconfigure codex
```

Codex 设置需要已安装的稳定版 Codex [0.129.0 或更高版本](https://github.com/openai/codex/releases/tag/rust-v0.129.0)，这可防止仓库设置重定向携带你已保存密钥的请求。设置在获取模型或更改任一选中智能体的设置之前会检查 `codex --version`。即使未安装 Codex，撤销仍然可用

Codex 设置会用所选模型和 AI Security Gateway Responses 提供商更新 `~/.codex/config.toml`（或 `$CODEX_HOME/config.toml`）。网关密钥位于该提供商的静态 Authorization 头中，文件以仅所有者权限原子写入。其他提供商、hooks、MCP 服务器和注释都会被保留。默认 profile 选择会被移除，使其无法覆盖网关设置；其内容被保留，撤销会恢复该选择。显式的 Codex 标志和受支持的项目设置仍遵循 Codex 的正常优先级

Codex 撤销回执保存在已解析配置文件旁边的私有 `.litellm` 目录中。`lite unconfigure codex` 只恢复那些仍保持 configure 所写值的项，保留之后的编辑。提供商 URL 和凭据一起恢复。会跟随符号链接并将其目标设为仅所有者；请将这些含凭据的文件排除在版本控制之外

`lite configure claude` 用长期虚拟密钥、固定模型和撤销记录持久地接好 Claude Code，`lite unconfigure claude` 会恢复原状：

```bash
curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/main/scripts/install.sh | sh
lite --base-url https://your-proxy.example.com configure claude --api-key sk-... --model claude-auto
claude
```

密钥来自 `--api-key`（或 `lite --api-key` / `LITELLM_PROXY_API_KEY`），或来自该智能体已保存的设置，并写入 `env.ANTHROPIC_AUTH_TOKEN`；没有密钥时命令会拒绝，因为 `lite login` 凭据在一天内过期，而保持其新鲜意味着 Claude Code 在每次凭据刷新时都要通过 `apiKeyHelper` 运行 `lite`。命令针对 `GET /v1/models` 校验密钥，然后修改 `~/.claude/settings.json`：`env.ANTHROPIC_BASE_URL`、凭据，以及当缺失时的 `env.ENABLE_TOOL_SEARCH` 和 `env.CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY`，使 Claude Code 的 `/model` 选择器列出代理的模型（对于 id 既不含 `claude` 也不含 `anthropic` 的组，以 `claude-router-<UTF-8 hex of the group name>` 形式列出，因为 Claude Code 只列出这些），你可以像平常一样在它们之间选择。首次设置时若未选择模型，Claude Code 会保留其自身默认模型直到你切换，因此该 id 必须存在于代理上，第一条消息才能通过；`--model`（或下面的交互式提示）改为设置 Claude Code 启动时使用的模型，作为顶层 `model` 键和 `env.ANTHROPIC_MODEL`，两者都必须在该密钥的 `/v1/models` 上。后者对 `claude -c` 和 `claude --resume` 很重要：否则恢复的会话会重新发送其 transcript 记录的模型，在启用了 `return_raw_model_name: true` 的自动路由器背后那是实际应答的层级模型，而限定在路由器别名的密钥会因此得到 403；恢复时 `ANTHROPIC_MODEL` 优先于 transcript。没有任何东西强制 Claude Code 的子智能体或后台层级使用代理模型，因此那些内置 id 也需要存在于代理上；`lite autoroute start` 是将每个层级固定到一个组的模式。Claude Code 将不认识的名称当作未知模型：它打印一行 `unrecognized_model` 提示，假设 200k 上下文窗口（对于配置或已知输入窗口达到 1M 的组，代理会追加 `[1m]`），并且不为其发送任何思考参数，因此将该组命名为类似 Claude 模型 id 的名称可以改变这一点。其他凭据槽位（`env.ANTHROPIC_API_KEY`、陈旧的 `env.ANTHROPIC_AUTH_TOKEN` 或 `apiKeyHelper`）会被移除，以免它们与写入的那个冲突。其他所有设置都被保留，文件以仅所有者权限原子写入；如果 `settings.json` 是指向 dotfiles 仓库的符号链接，密钥会写入其目标，命令会说明这一点，因此请将其排除在版本控制之外

首次使用时，普通的 `lite configure` 会询问要接好哪些智能体以及每个智能体以哪个网关模型启动，从 `/v1/models` 中通过可输入过滤的提示选择。后续运行会校验并重新应用已保存的设置。在第一次写入设置之前会检查所有选择和所选配置文件。如果之后的文件系统写入失败，输出会指出每个已配置的智能体及其撤销命令

命令所做的更改记录在 `~/.litellm/claude_configure_state.json` 中（之前的值加上所写内容的指纹，绝不包含密钥的第二份副本）。`lite unconfigure claude` 仅在那些键仍保持 `configure` 所写值时恢复它们，因此你之后所做的任何更改都会被保留并在输出中指明；仅因 `configure` 而存在的 `settings.json` 或 `env` 对象会被再次移除。所有权仅通过写入转移：再次运行 `configure`（重新登录即是一次）只刷新其合并更改过的键的记录，保留仍持有其所写值的键的原始快照，并对你在其间更改过的键重新快照，因此 `unconfigure` 会带回重复操作所取代的内容，绝不会把你的编辑据为己有。凭据（`env.ANTHROPIC_API_KEY`、`env.ANTHROPIC_AUTH_TOKEN`、`apiKeyHelper`）只有在恢复的文件指向其捕获时相邻的 `ANTHROPIC_BASE_URL` 时才会放回；否则它保持被移除状态，输出说明它属于哪个服务器，并保留回执，以便把 URL 改回后再次运行 `unconfigure` 完成工作。它也会撤销 `lite login --config-claude`（其通过同一路径写入）。两者在有 `lite up` 或 `lite autoroute start` 会话持有备份时都拒绝运行，且该检查先于任何请求

#### 状态行中显示路由到的模型和节省额

`lite configure claude`、`lite login --config-claude`、`lite up` 和 `lite autoroute start` 还会安装一个状态行（`~/.litellm/statusline.py`，除非你已运行其他状态行，否则在 `~/.claude/settings.json` 中注册为 `statusLine`），显示自动路由器实际为上一轮服务的模型，以及代理记录会话后，该会话相对于路由器节省基线的花费：

```
Routed to: claude-haiku-4-5  -63% vs Claude Opus 5
claude-auto   ████████░░░░░░░░░░░░░░░░  $0.14
Claude Opus 5 ████████████████████████  $0.38
```

第一次响应之后，状态行使用 `GET /auto_router/session?session_id=...` 记录的最新路由模型，因此即使 transcript 包含路由器别名，它也能显示层级模型。如果没有可用的会话记录，它会回退到 Claude Code 的 transcript。会话记录和花费在每用户的 `$TMPDIR/litellm-statusline-<uid>` 目录下缓存五秒。网关异步记录轮次，因此显示可能短暂滞后于已完成的轮次。任何虚拟密钥都可以读取自己的会话。基线是路由器最困难层级中最贵的模型，与自动路由器节省报告使用的反事实相同。`lite unconfigure claude` 仅在 `statusLine` 条目仍指向该脚本时移除它

升级 CLI 后，运行 `lite configure claude` 用已保存的设置刷新 `~/.litellm/statusline.py`。如果你的设置早于已保存的 profile，请一次性提供原始网关、密钥和模型。仅升级包不会刷新这份已安装的副本

`lite codex` 在启动时将同一脚本注册为 Codex `Stop` hook，因此每轮之后 Codex 都会将相同区块作为系统消息打印。Codex 会询问一次是否信任该 hook；答案会被记住供后续启动使用

### 针对你的真实代理进行基于复杂度的自动路由 QA

`lite autoroute` 让你可以针对自己的真实运行代理上密钥已可访问的模型，试用 AI Security Gateway 基于复杂度的自动路由——根据提示词看起来的复杂度选择更便宜或更昂贵的模型——而无需编辑该代理的 `config.yaml`，也无需让任何真实请求绕过它。它会在本地构建第二个一次性代理，将每个请求转发回你的真实代理，并在会话期间将 Claude Code 指向该本地代理

#### 安装 CLI

`lite autoroute start` 在本地构建并运行一次性 litellm 代理，因此与本 CLI 的其余部分不同，它需要代理服务器运行时，而不仅是轻量的 `litellm[cli]` 客户端。用一条 curl 命令安装 `litellm[proxy]`（它也附带 `lite` 命令）——无需现有 Python 工具链，若缺少 `uv` 会自动引导：

```bash
curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/main/scripts/install.sh | sh
```

要对未发布的分支或提交而非最新 PyPI 版本进行 QA，设置 `LITELLM_CLI_REF`：

```bash
curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/<branch-or-commit>/scripts/install.sh | \
  LITELLM_CLI_REF=<branch-or-commit> sh
```

轻量的 `scripts/install-cli.sh` 只安装 `litellm[cli]`，足以运行 `lite login`、`lite claude` 和 `lite up`，但不足以运行 `lite autoroute start`；针对 `litellm[cli]` 安装运行它会快速失败，并提示安装代理运行时

在运行任何 `lite model-groups` 或 `lite autoroute` 命令之前，将 CLI 指向你的真实代理和密钥——与本 CLI 中的其他命令一样，它们读取 `LITELLM_PROXY_URL`/`LITELLM_PROXY_API_KEY`（或 `--base-url`/`--api-key`），无需 `lite login`：

```bash
export LITELLM_PROXY_URL=http://localhost:4000
export LITELLM_PROXY_API_KEY=sk-...
```

#### 列出你可访问的模型组

```bash
lite model-groups list [--format table|json]
```

通过 `/model_group/info` 列出你的密钥可在代理上访问的模型组，以及每个组的模式（`chat`、`embedding` 等）和按词元计价。注意此路由需要管理访问权限；`lite autoroute configure` 改为通过 `/v1/models` 发现模型，因此限定为仅 AI API 路由的密钥也能使用

#### 配置自动路由器

```bash
lite autoroute configure
```

一个交互式向导。它运行与上面相同的模型组发现，将结果拆分为支持 chat 和支持 embedding 的池，并要求你从 chat 池中为四个复杂度层级各分配一个或多个模型——SIMPLE、MEDIUM、COMPLEX、REASONING。每个层级的选择器是输入过滤的模糊搜索（fzf 风格）而非可滚动的编号列表，因此即使有数百个模型组也可用：输入子字符串缩小列表，按 tab 将模型切换进选择，按 enter 确认（为一个层级分配多个模型正是这有意义的场景——complexity_router 每个请求在该层的池中随机选择，而自适应模式特别依赖于有多个候选可选）。从那里它还可选提供：用 LLM（同样从你发现的池中选择）对提示词复杂度进行分类，而非免费的内置启发式评分器；语义关键词匹配用于层级分配（需要池中的 embedding 模型）；以及在分层之上叠加自适应（基于 bandit）选择

向导将结果写入 `~/.litellm/autorouter/config.yaml`，权限为 `0600`，因为该文件内嵌你的真实代理 API 密钥。该配置中任何地方引用的每个模型——层级目标、分类器模型、embedding 模型——都成为其自己的 `litellm_proxy/<model-name>` 部署，其 `api_base` 和 `api_key` 指回你的真实代理。这正是保持真实代理配置不被触碰的技巧：它产生的每一次实际网络调用，无论是路由补全、LLM 分类器调用还是 embedding 调用，都透明地通过你已经在运行的真实代理用你的真实密钥转发

你无需自己告诉 Claude Code 按名称请求 `autorouter`：`lite autoroute start` 还会在 `~/.claude/settings.json` 中将顶层 `model` 以及 `ANTHROPIC_DEFAULT_SONNET_MODEL`、`ANTHROPIC_DEFAULT_HAIKU_MODEL`、`ANTHROPIC_DEFAULT_OPUS_MODEL` 和 `ANTHROPIC_DEFAULT_FABLE_MODEL` 设为 `autorouter`（并在缺失时将 `CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY` 设为 `1`，与其他接线一样），因此 Claude Code 的每个自身模型层级都直接请求它，无论 `/model` 或其默认值是什么。（单独的 `model_name: "*"` 部署看起来是捕获任何请求的显然方式，但 litellm 的 Router 按字面请求模型字符串查找自动路由器部署，不做通配符解析，因此 `"*"` 条目实际上永远不会匹配真实流量——这些环境变量覆盖才是使其工作的东西。）

在 `start` 之前你必须至少运行一次 `configure`；先运行 `start` 会失败并明确报错要求先配置

#### 启动临时自动路由器代理

```bash
lite autoroute start
```

在 `127.0.0.1:5483` 上启动本地一次性 litellm 代理（可用 `--port` 覆盖），运行 `configure` 生成的配置，并内置一个自签发的 API 密钥（你的真实代理密钥从不离开生成的配置——它只出现在那里，用于转发到你的真实代理）。端口和密钥在多次运行中都是稳定的：密钥只铸造一次，持久化在生成的配置中，并被之后每次 `start` 复用（重新运行 `configure` 时也会沿用），因此你针对一个会话配置的任何内容在下一个会话中仍然有效。如果端口已被占用，`start` 会明确报错而不是静默换端口。它等待临时代理报告健康，然后像 `lite up` 一样修改 `~/.claude/settings.json`，只是使用静态 `ANTHROPIC_AUTH_TOKEN` 环境变量而非 `apiKeyHelper`，因为该密钥是自签发的而非需要 SSO 刷新的东西。之后从任何终端启动的任何 `claude` 会话都会通过该临时代理路由

`lite autoroute start` 在前台运行，并将临时代理自身的日志文件流式输出到你的终端，这样你可以在正常使用 Claude Code 时观察其路由决策——每个请求选择了哪个层级和模型。按 Ctrl-C（或发送 SIGTERM）停止它；这会先杀死子代理进程，再恢复你原始的 Claude Code 设置

#### 从非正常关闭中恢复

```bash
lite autoroute stop
```

如果 `lite autoroute start` 进程非正常终止——`kill -9`、崩溃——而不是用 Ctrl-C 停止，`stop` 是手动恢复路径：它杀死通过记录的 pid 文件找到的任何残留临时代理进程，并从磁盘上的备份恢复 Claude Code 的设置

#### 示例

```bash
lite autoroute configure
lite autoroute start
# use Claude Code as normal in another terminal; routing decisions stream live
lite autoroute stop   # only needed if `start` was killed uncleanly instead of Ctrl-C'd
```

旧名称 `lite autoroute up` 和 `lite autoroute down` 仍作为 `start` 和 `stop` 的隐藏别名工作：各自在 stderr 打印弃用通知，并将在未来版本中移除

#### 注意事项

自适应模式学到的状态不会跨 `lite autoroute start` 会话持久化——没有本地数据库，因此每个会话的自适应选择都从冷启动开始。在 `start` 运行前已启动或在它停止时仍在运行的 Claude Code 会话会保留其自身启动时加载的设置；与 `lite up` 一样，这是一次性文件修改和恢复，不是实时流量拦截器。只支持 Claude Code，原因与 `lite up` 相同：没有其他受支持的智能体（例如 Cursor）具有可热补丁的等价配置文件

一个比 `start` 存活更久（或在你停止它的那一刻仍在运行）的会话会继续向那个现已释放的回环端口发送请求，其中还包括主密钥，直到你重启它。临时代理进程退出后，同一机器上没有任何东西阻止另一个本地账户绑定同一端口并接收这些请求——而且由于端口是固定且可预测的默认值，主密钥是跨会话持久的静态值（不像 `lite up` 的 `apiKeyHelper` 每次请求都重新解析），无论谁接收到都会得到一个看起来有效的令牌以及提示词内容。在认为机器干净之前请重启任何 Claude Code 会话，及时运行 `lite autoroute stop` 而不是让已停止会话的设置保持被修改状态，并且不要在共享或多租户主机上运行 `lite autoroute start`。要轮换持久化的密钥，从 `~/.litellm/autorouter/config.yaml` 中删除 `master_key` 行；下一次 `start` 会铸造新的（删除整个文件也可以，但那样必须先重新运行 `configure`）

不要同时运行 `lite up` 和 `lite autoroute start`。两者都会修改 `~/.claude/settings.json` 并各自持有独立的备份，彼此之间没有协调：最后停止或崩溃的那个的备份会被恢复，这可能静默地让*另一个*模式的设置（静态主密钥加上现已失效的回环 URL，或陈旧的 `apiKeyHelper`）保持生效。在切换到另一种模式之前，先运行 `lite down` 或 `lite autoroute stop`（视情况而定）

## 环境变量

CLI 遵循以下环境变量：

- `LITELLM_PROXY_URL`：代理服务器的基础 URL
- `LITELLM_PROXY_API_KEY`：用于认证的 API 密钥

`LITELLM_PROXY_URL` 优先于通过 `lite config set` 存储的 `base_url`，而 `--base-url` 选项覆盖两者。完整优先级顺序参见配置一节

## 示例

1. 以表格格式列出所有模型：

```bash
lite models list
```

2. 添加带参数的新模型：

```bash
lite models add gpt-4 -p api_key=sk-123 -p max_tokens=2048
```

3. 以 JSON 格式获取模型信息：

```bash
lite models info --format json
```

4. 更新模型参数：

```bash
lite models update model-123 -p temperature=0.7 -i description="Updated model"
```

5. 以表格格式列出所有凭据：

```bash
lite credentials list
```

6. 为 Azure 创建新凭据：

```bash
lite credentials create azure-prod \
  --info '{"custom_llm_provider": "azure"}' \
  --values '{"api_key": "sk-123", "api_base": "https://prod.azure.openai.com"}'
```

7. 发起自定义 HTTP 请求：

```bash
lite http request POST /chat/completions \
  -j '{"model": "gpt-4", "messages": [{"role": "user", "content": "Hello"}]}' \
  -H "X-Custom-Header:value"
```

8. 用户管理：

```bash
# List users
lite users list

# Get user info
lite users get --id u1

# Create a user
lite users create --email a@b.com --role internal_user --alias "Alice" --team team1 --max-budget 100.0

# Delete users
lite users delete u1 u2
```

9. 从 YAML 文件导入模型（带过滤器）：

```bash
# Only import models where the model name contains 'gpt'
lite models import models.yaml --only-models-matching-regex gpt

# Only import models with access group containing 'beta'
lite models import models.yaml --only-access-groups-matching-regex beta

# Combine both filters
lite models import models.yaml --only-models-matching-regex gpt --only-access-groups-matching-regex beta
```

## 错误处理

在以下情况下，CLI 会显示相应的错误消息：

- 代理服务器不可访问
- 认证失败
- 提供了无效参数
- 请求的模型或凭据不存在
- 为创建凭据提供了无效 JSON
- 任何其他操作失败

要详细调试，可对任意命令使用 `--debug` 标志。
