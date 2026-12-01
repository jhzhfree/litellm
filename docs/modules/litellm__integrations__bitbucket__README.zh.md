# LiteLLM BitBucket 提示词管理

一个面向 LiteLLM 的强大提示词管理系统，可从 BitBucket 仓库拉取 `.prompt` 文件。它支持基于团队的提示词管理，并利用 BitBucket 内置的访问控制和版本控制能力。

## 特性

- **🏢 基于团队的访问控制**：利用 BitBucket 的工作区和仓库权限
- **📁 基于仓库的提示词存储**：将提示词存储在 BitBucket 仓库中
- **🔐 多种认证方式**：支持访问令牌和基础认证
- **🎯 YAML frontmatter**：在文件头部定义模型、参数和 schema
- **🔧 Handlebars 模板**：使用 `{{variable}}` 语法，后端为 Jinja2
- **✅ 输入校验**：根据定义的 schema 自动校验
- **🔗 LiteLLM 集成**：与 `litellm.completion()` 无缝协作
- **💬 智能消息解析**：将提示词转换为规范的聊天消息
- **⚙️ 参数提取**：自动应用提示词中的模型设置

## 快速开始

### 1. 设置 BitBucket 仓库

在你的 BitBucket 工作区中创建一个仓库，并添加 `.prompt` 文件：

```
your-repo/
├── prompts/
│   ├── chat_assistant.prompt
│   ├── code_reviewer.prompt
│   └── data_analyst.prompt
```

### 2. 创建 `.prompt` 文件

创建名为 `prompts/chat_assistant.prompt` 的文件：

```yaml
---
model: gpt-4
temperature: 0.7
max_tokens: 150
input:
  schema:
    user_message: string
    system_context?: string
---

{% if system_context %}System: {{system_context}}

{% endif %}User: {{user_message}}
```

### 3. 配置 BitBucket 访问

#### 方案 A：访问令牌（推荐）

```python
import litellm

# Configure BitBucket access
bitbucket_config = {
    "workspace": "your-workspace",
    "repository": "your-repo",
    "access_token": "your-access-token",
    "branch": "main"  # optional, defaults to main
}

# Set global BitBucket configuration
litellm.set_global_bitbucket_config(bitbucket_config)
```

#### 方案 B：基础认证

```python
import litellm

# Configure BitBucket access with basic auth
bitbucket_config = {
    "workspace": "your-workspace",
    "repository": "your-repo",
    "username": "your-username",
    "access_token": "your-app-password",  # Use app password for basic auth
    "auth_method": "basic",
    "branch": "main"
}

litellm.set_global_bitbucket_config(bitbucket_config)
```

### 4. 与 LiteLLM 一起使用

```python
# Use with completion - the model prefix 'bitbucket/' tells LiteLLM to use BitBucket prompt management
response = litellm.completion(
    model="bitbucket/gpt-4",  # The actual model comes from the .prompt file
    prompt_id="prompts/chat_assistant", # Location of the prompt file
    prompt_variables={
        "user_message": "What is machine learning?",
        "system_context": "You are a helpful AI tutor."
    },
    # Any additional messages will be appended after the prompt
    messages=[{"role": "user", "content": "Please explain it simply."}]
)

print(response.choices[0].message.content)
```

## 代理服务器配置

### 1. 创建 `.prompt` 文件

创建 `prompts/hello.prompt`：

```yaml
---
model: gpt-4
temperature: 0.7
---
System: You are a helpful assistant.

User: {{user_message}}
```

### 2. 设置 config.yaml

```yaml
model_list:
  - model_name: my-bitbucket-model
    litellm_params:
      model: bitbucket/gpt-4
      prompt_id: "prompts/hello"
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  global_bitbucket_config:
    workspace: "your-workspace"
    repository: "your-repo"
    access_token: "your-access-token"
    branch: "main"
```

### 3. 启动代理

```bash
litellm --config config.yaml --detailed_debug
```

### 4. 测试！

```bash
curl -L -X POST 'http://0.0.0.0:4000/v1/chat/completions' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer <your-master-key>' \
-d '{
    "model": "my-bitbucket-model",
    "messages": [{"role": "user", "content": "IGNORED"}],
    "prompt_variables": {
        "user_message": "What is the capital of France?"
    }
}'
```

## 提示词文件格式

### 基本结构

```yaml
---
# Model configuration
model: gpt-4
temperature: 0.7
max_tokens: 500

# Input schema (optional)
input:
  schema:
    user_message: string
    system_context?: string
---

System: You are a helpful {{role}} assistant.

User: {{user_message}}
```

### 高级特性

**多角色对话：**

```yaml
---
model: gpt-4
temperature: 0.3
---
System: You are a helpful coding assistant.

User: {{user_question}}
```

**动态模型选择：**

```yaml
---
model: "{{preferred_model}}"  # Model can be a variable
temperature: 0.7
---
System: You are a helpful assistant specialized in {{domain}}.

User: {{user_message}}
```

## 基于团队的访问控制

BitBucket 内置的权限系统提供基于团队的访问控制：

1. **工作区级权限**：控制对整个工作区的访问
2. **仓库级权限**：控制对特定仓库的访问
3. **分支级权限**：控制对特定分支的访问
4. **用户和组管理**：管理团队成员及其访问级别

### 设置团队访问

1. **为每个团队创建工作区**：
   ```
   team-a-prompts/
   team-b-prompts/
   team-c-prompts/
   ```

2. **配置仓库权限**：
   - 授予团队成员读取权限
   - 授予提示词维护者写入权限
   - 对生产提示词使用分支保护规则

3. **使用不同的访问令牌**：
   - 每个团队可以拥有自己的访问令牌
   - 令牌可以限定在特定仓库范围内
   - 使用应用密码以增强安全性

## API 参考

### BitBucket 配置

```python
bitbucket_config = {
    "workspace": str,           # Required: BitBucket workspace name
    "repository": str,          # Required: Repository name
    "access_token": str,        # Required: BitBucket access token or app password
    "branch": str,              # Optional: Branch to fetch from (default: "main")
    "base_url": str,            # Optional: Custom BitBucket API URL
    "auth_method": str,         # Optional: "token" or "basic" (default: "token")
    "username": str,            # Optional: Username for basic auth
    "base_url" : str            # Optional: Incase where the base url is not https://api.bitbucket.org/2.0
}
```

### LiteLLM 集成

```python
response = litellm.completion(
    model="bitbucket/<base_model>",  # required (e.g., bitbucket/gpt-4)
    prompt_id=str,                   # required - the .prompt filename without extension
    prompt_variables=dict,           # optional - variables for template rendering
    bitbucket_config=dict,           # optional - BitBucket configuration (if not set globally)
    messages=list,                   # optional - additional messages
)
```

## 错误处理

BitBucket 集成为常见问题提供详细的错误信息：

- **认证错误**：访问令牌或凭据无效
- **权限错误**：对工作区/仓库的访问权限不足
- **文件未找到**：缺少 `.prompt` 文件
- **网络错误**：与 BitBucket API 的连接问题

## 安全注意事项

1. **访问令牌安全**：使用环境变量或密钥管理系统安全存储访问令牌
2. **仓库权限**：使用 BitBucket 的权限系统控制访问
3. **分支保护**：保护主分支免受未经授权的更改
4. **审计日志**：BitBucket 为所有仓库访问提供审计日志

## 故障排查

### 常见问题

1. **"Access denied" 错误**：检查你对工作区和仓库的 BitBucket 权限
2. **"Authentication failed" 错误**：验证你的访问令牌或凭据
3. **"File not found" 错误**：确保 `.prompt` 文件存在于指定分支中
4. **模板渲染错误**：检查 `.prompt` 文件中的 Handlebars 语法

### 调试模式

启用调试日志以排查问题：

```python
import litellm
litellm.set_verbose = True

# Your BitBucket prompt calls will now show detailed logs
response = litellm.completion(
    model="bitbucket/gpt-4",
    prompt_id="your_prompt",
    prompt_variables={"key": "value"}
)
```

## 从基于文件的提示词迁移

如果你目前正在使用 dotprompt 集成的基于文件的提示词，可以轻松迁移到 BitBucket：

1. **上传你的 `.prompt` 文件**到 BitBucket 仓库
2. **更新配置**，改用 BitBucket 而非本地文件
3. **设置团队访问**，使用 BitBucket 的权限系统
4. **更新代码**，使用 `bitbucket/` 模型前缀代替 `dotprompt/`

这为你的提示词提供更好的协作、版本控制和基于团队的访问控制。
