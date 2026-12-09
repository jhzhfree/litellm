# AI Security Gateway Proxy Client

一个用于与 AI Security Gateway 代理服务器交互的 Python 客户端库。该客户端为管理模型、密钥、凭据以及发起聊天补全提供了简洁的、类型化的接口。

## 安装

```bash
uv add litellm
```

## 快速开始

```python
from litellm.proxy.client import Client

# Initialize the client
client = Client(
    base_url="http://localhost:4000",  # Your AI Security Gateway proxy server URL
    api_key="sk-api-key"               # Optional: API key for authentication
)

# Make a chat completion request
response = client.chat.completions.create(
    model="gpt-3.5-turbo",
    messages=[
        {"role": "user", "content": "Hello, how are you?"}
    ]
)
print(response.choices[0].message.content)
```

## 功能

该客户端按不同功能组织为多个资源客户端：

- `chat`：聊天补全
- `models`：模型管理
- `model_groups`：模型组管理
- `keys`：API 密钥管理
- `credentials`：凭据管理
- `users`：用户管理

## 聊天补全

向你的 AI Security Gateway 代理发起聊天补全请求：

```python
# Basic chat completion
response = client.chat.completions.create(
    model="gpt-4",
    messages=[
        {"role": "system", "content": "You are a helpful assistant."},
        {"role": "user", "content": "What's the capital of France?"}
    ]
)

# Stream responses
for chunk in client.chat.completions.create(
    model="gpt-4",
    messages=[{"role": "user", "content": "Tell me a story"}],
    stream=True
):
    print(chunk.choices[0].delta.content or "", end="")
```

## 模型管理

管理代理上的可用模型：

```python
# List available models
models = client.models.list()

# Add a new model
client.models.add(
    model_name="gpt-4",
    litellm_params={
        "api_key": "your-openai-key",
        "api_base": "https://api.openai.com/v1"
    }
)

# Delete a model
client.models.delete(model_name="gpt-4")
```

## API 密钥管理

管理虚拟 API 密钥：

```python
# Generate a new API key
key = client.keys.generate(
    models=["gpt-4", "gpt-3.5-turbo"],
    aliases={"gpt4": "gpt-4"},
    duration="24h",
    key_alias="my-key",
    team_id="team123"
)

# List all keys
keys = client.keys.list(
    page=1,
    size=10,
    return_full_object=True
)

# Delete keys
client.keys.delete(
    keys=["sk-key1", "sk-key2"],
    key_aliases=["alias1", "alias2"]
)
```

## 凭据管理

管理模型凭据：

```python
# Create new credentials
client.credentials.create(
    credential_name="azure1",
    credential_info={"api_type": "azure"},
    credential_values={
        "api_key": "your-azure-key",
        "api_base": "https://example.azure.openai.com"
    }
)

# List all credentials
credentials = client.credentials.list()

# Get a specific credential
credential = client.credentials.get(credential_name="azure1")

# Delete credentials
client.credentials.delete(credential_name="azure1")
```

## 模型组

管理用于负载均衡和回退的模型组：

```python
# Create a model group
client.model_groups.create(
    name="gpt4-group",
    models=[
        {"model_name": "gpt-4", "litellm_params": {"api_key": "key1"}},
        {"model_name": "gpt-4-backup", "litellm_params": {"api_key": "key2"}}
    ]
)

# List model groups
groups = client.model_groups.list()

# Delete a model group
client.model_groups.delete(name="gpt4-group")
```

## 用户管理

管理代理上的用户：

```python
from litellm.proxy.client import UsersManagementClient

users = UsersManagementClient(base_url="http://localhost:4000", api_key="sk-test")

# List users
user_list = users.list_users()

# Get user info
user_info = users.get_user(user_id="u1")

# Create a new user
created = users.create_user({
    "user_email": "a@b.com",
    "user_role": "internal_user",
    "user_alias": "Alice",
    "teams": ["team1"],
    "max_budget": 100.0
})

# Delete users
users.delete_user(["u1", "u2"])
```

## 底层 HTTP 客户端

该客户端提供对底层 HTTP 客户端的访问，用于直接向 AI Security Gateway 代理服务器发起请求。当你需要更多控制，或正在使用尚无高级接口的端点时，这很有用。

```python
# Access the HTTP client
client = Client(
    base_url="http://localhost:4000",
    api_key="sk-api-key"
)

# Make a custom request
response = client.http.request(
    method="POST",
    uri="/health/test_connection",
    json={
        "litellm_params": {
            "model": "gpt-4",
            "api_key": "your-api-key",
            "api_base": "https://api.openai.com/v1"
        },
        "mode": "chat"
    }
)

# The response is automatically parsed from JSON
print(response)
```

### HTTP 客户端功能

- 自动处理 URL（处理尾部/头部斜杠）
- 内置认证（如果提供了 `api_key`，则添加 Bearer 令牌）
- JSON 请求/响应处理
- 可配置超时（默认：30 秒）
- 全面的错误处理
- 支持自定义请求头和请求参数

### HTTP 客户端 `request` 方法参数

- `method`：HTTP 方法（GET、POST、PUT、DELETE 等）
- `uri`：URI 路径（将追加到 base_url）
- `data`：（可选）在请求体中发送的数据
- `json`：（可选）在请求体中发送的 JSON 数据
- `headers`：（可选）自定义 HTTP 请求头
- 其他关键字参数会传递给底层的 requests 库

## 错误处理

该客户端通过自定义异常提供清晰的错误处理：

```python
from litellm.proxy.client.exceptions import UnauthorizedError

try:
    response = client.chat.completions.create(
        model="gpt-4",
        messages=[{"role": "user", "content": "Hello"}]
    )
except UnauthorizedError as e:
    print("Authentication failed:", e)
except Exception as e:
    print("Request failed:", e)
```

## 高级用法

### 请求定制

所有方法都支持返回原始请求对象以供检查或修改：

```python
# Get the prepared request without sending it
request = client.models.list(return_request=True)
print(request.method)  # GET
print(request.url)     # http://localhost:8000/models
print(request.headers) # {'Content-Type': 'application/json', ...}
```

### 分页

返回列表的方法支持分页：

```python
# Get the first page of keys
page1 = client.keys.list(page=1, size=10)

# Get the second page
page2 = client.keys.list(page=2, size=10)
```

### 过滤

许多列表方法支持过滤：

```python
# Filter keys by user and team
keys = client.keys.list(
    user_id="user123",
    team_id="team456",
    include_team_keys=True
)
```

## 贡献

欢迎贡献！详情请查看我们的[贡献指南](../../CONTRIBUTING.md)。

## 许可证

本项目采用 MIT 许可证 - 详情见 [LICENSE](../../LICENSE) 文件。

## CLI 认证流程

AI Security Gateway CLI 支持通过基于轮询的方式进行 SSO 认证，该方式适用于任何兼容 OAuth 的 SSO 提供商。

### CLI 认证是如何工作的

```mermaid
sequenceDiagram
    participant CLI as CLI
    participant Browser as Browser
    participant Proxy as AI Security Gateway Proxy
    participant SSO as SSO Provider

    CLI->>Proxy: POST /sso/cli/start
    Proxy->>CLI: Return login_id, poll_secret, user_code
    CLI->>Browser: Open /sso/key/generate?source=litellm-cli&key=login_id

    Browser->>Proxy: GET /sso/key/generate?source=litellm-cli&key=login_id
    Proxy->>Proxy: Set cli_state = litellm-session-token:login_id
    Proxy->>SSO: Redirect with state=litellm-session-token:login_id

    SSO->>Browser: Show login page
    Browser->>SSO: User authenticates
    SSO->>Proxy: Redirect to /sso/callback?state=litellm-session-token:login_id

    Proxy->>Proxy: Check if state starts with "litellm-session-token:"
    Proxy->>Browser: Prompt for user_code
    Browser->>Proxy: POST /sso/cli/complete/login_id

    CLI->>Proxy: Poll /sso/cli/poll/login_id with poll_secret header
    Proxy->>CLI: Return {"status": "ready", "key": "jwt"}
    CLI->>CLI: Save the secret to the OS keychain (metadata to ~/.litellm/token.json)
```

### 认证命令

CLI 提供以下认证命令：

- **`lite login`** - 启动 SSO 认证流程
- **`lite login --pkce`** - 通过系统浏览器使用 OAuth 授权码 + PKCE 登录；密钥会使用刷新令牌自行续期
- **`lite logout`** - 清除存储的认证令牌（并在代理上撤销 `--pkce` 刷新令牌）
- **`lite whoami`** - 显示当前认证状态
- **`lite auth print-token`** - 打印缓存的令牌（用作 Claude Code 的 `apiKeyHelper`）；先续期 `--pkce` 密钥，一旦经典令牌超过 24 小时且代理拒绝它，则失败

### 认证流程步骤

1. **启动会话**：CLI 通过 `/sso/cli/start` 创建一个短时登录会话
2. **打开浏览器**：CLI 使用 CLI 来源和登录 ID 参数打开浏览器到 `/sso/key/generate`
3. **SSO 重定向**：代理将格式化后的 state（`litellm-session-token:{login_id}`）设置为 OAuth state 参数，并重定向到 SSO 提供商
4. **用户认证**：用户在浏览器中完成 SSO 认证
5. **回调处理**：SSO 提供商带着 state 参数重定向回代理
6. **用户码验证**：浏览器确认 CLI 上显示的验证码
7. **轮询**：CLI 携带轮询密钥请求头轮询 `/sso/cli/poll/{login_id}`，直到 JWT 就绪。当代理上配置了 `CLI_SSO_CLAIM_MAP` 时，轮询响应可能包含 `attribution_metadata`（列入允许列表的、用于客户端归属的标量 OIDC 声明）。
8. **令牌存储**：CLI 将密钥保存到操作系统密钥链，并将非机密的会话元数据保存到 `~/.litellm/token.json`

### 这种方式的优点

- **无需本地服务器**：不需要运行本地回调服务器
- **标准 OAuth**：正确使用了 OAuth 2.0 state 参数
- **兼容远程**：适用于远程代理服务器
- **安全**：将轮询密钥排除在浏览器交接之外
- **设置简单**：无需额外的 OAuth 重定向 URL 配置

### 令牌存储

密钥本身，以及用于续期 `--pkce` 凭据的刷新令牌，会进入操作系统密钥链（macOS Keychain、Windows Credential Manager 或 Linux Secret Service），服务名为 `litellm-cli`，账户名为 `credential`。只有非机密的会话元数据写入 `~/.litellm/token.json`，位于权限为 `0700` 的目录中，文件权限为 `0600`：

```json
{
  "base_url": "https://your-proxy.com",
  "user_id": "cli-user",
  "user_email": "user@example.com",
  "user_role": "cli",
  "auth_header_name": "Authorization",
  "timestamp": 1234567890
}
```

密钥链存储需要 `keyring` 包，它随 `pip install 'litellm[cli]'` 一起提供。无图形界面的机器和 CI runner 通常也没有密钥链。在所有这些情况下，密钥和刷新令牌与元数据留在同一个 `0600` 文件中，与以前完全一样，而 `lite login` 会指出适用的是哪一种情况：缺少包、机器没有密钥链，或者你设置了 `LITELLM_CLI_DISABLE_KEYRING=1` 以在存在密钥链时也强制使用文件。由较旧版本 `lite` 写入的 `token.json` 仍然可用，并在支持密钥链的 `lite` 首次读取它时被移入密钥链并从文件中清除。这包括那个只迁移了密钥的版本所遗留的刷新令牌。

`lite logout` 会清除两个存储。如果此时密钥链被锁定，它会说明这一点，等密钥链解锁后重新运行即可完成操作。

存储的凭据是一种短时的、按会话划分的智能体令牌，不是受管理的虚拟密钥。它的作用域限定在你登录时的用户和团队，并继承他们的模型和预算；支出计入共享的团队和用户预算，而不是单独的按会话上限，因此多次登录或多个并发智能体都会消耗同一份额度。它按设计是短时的（默认 24 小时，可通过 `LITELLM_CLI_JWT_EXPIRATION_HOURS` 配置）；重新运行 `lite login` 可刷新它并获取最新的团队和用户设置。`lite auth print-token`（可用作 Claude Code 的 `apiKeyHelper`）会打印它，一旦超过 24 小时（或客户端的 `LITELLM_CLI_JWT_EXPIRATION_HOURS`）会先询问代理，如果代理拒绝则失败。没有静默续期。它在未启用 `EXPERIMENTAL_UI_LOGIN` 的默认部署上被接受，不会出现在密钥 UI 中，也无法在会话中途轮换或撤销。`lite login --pkce` 的凭据是例外：它带有刷新令牌，因此 CLI 会在密钥即将过期前续期，而 `lite logout` 会在代理上撤销刷新令牌（见[使用 PKCE 的浏览器登录](https://docs.litellm.ai/docs/proxy/cli_sso#browser-sign-in-with-pkce)）。只有持有者能用 `lite logout` 提前结束 `--pkce` 会话；管理员没有对应按钮，但每次续期都会在代理上重新读取用户，因此停用用户或将其移出团队会使下一次续期失败，密钥会在 `LITELLM_CLI_JWT_EXPIRATION_HOURS` 内失效。在有多个 worker 或副本的代理上，请配置 Redis（`litellm_settings.cache` 配合 Redis `cache_params`，或 `general_settings.coordination_redis`），使刷新令牌保持单次使用，并让 `lite logout` 在每个 worker 上都生效；没有 Redis 时每个 worker 各自保存自己的记录。对于需要长期有效、可轮换、在密钥 UI 中可见的凭据，请在仪表盘中创建一个专用的虚拟密钥，并通过 `--api-key` 或 `LITELLM_PROXY_API_KEY` 传入。

### 用法

认证完成后，CLI 将自动对所有请求使用存储的令牌。后续命令不再需要指定 `--api-key`。

```bash
# Login
lite login

# Use CLI without specifying API key
lite models list

# Check authentication status
lite whoami

# Logout
lite logout
```
