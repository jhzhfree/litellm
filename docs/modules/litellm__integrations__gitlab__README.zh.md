# LiteLLM gitlab Prompt Management

一个强大的 LiteLLM 提示词管理系统，可从 gitlab 仓库获取 `.prompt` 文件。它利用 gitlab 内置的访问控制和版本控制能力，实现基于团队的提示词管理。

## Features

- **🏢 基于团队的访问控制**：利用 gitlab 的工作空间和仓库权限
- **📁 基于仓库的提示词存储**：将提示词存储在 gitlab 仓库中
- **🔐 多种身份验证方式**：支持访问令牌和基本身份验证
- **🎯 YAML 前置元数据**：在文件头部定义模型、参数和模式
- **🔧 Handlebars 模板**：通过 Jinja2 后端使用 `{{variable}}` 语法
- **✅ 输入校验**：根据定义的模式自动校验
- **🔗 LiteLLM 集成**：与 `litellm.completion()` 无缝协作
- **💬 智能消息解析**：将提示词转换为合适的聊天消息
- **⚙️ 参数提取**：自动应用提示词中的模型设置

## Quick Start

### 1. Set up gitlab Repository

在 gitlab 工作空间中创建一个仓库，并添加 `.prompt` 文件：

```
your-repo/
├── prompts/
│   ├── chat_assistant.prompt
│   ├── code_reviewer.prompt
│   └── data_analyst.prompt
```

### 2. Create a `.prompt` file

创建一个名为 `prompts/chat_assistant.prompt` 的文件：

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

### 3. Configure gitlab Access

#### Option A: Access Token (Recommended)

```python
import litellm

# Configure gitlab access
gitlab_config = {
    "project": "a/b/<repo_name>",
    "access_token": "your-access-token",
    "base_url": "gitlab url",
    "prompts_path": "src/prompts", # folder to point to, defaults to root
    "branch":"main"  # optional, defaults to main
}

# Set global gitlab configuration
litellm.set_global_gitlab_config(gitlab_config)
```

#### Option B: Basic Authentication

```python
import litellm

# Configure gitlab access with basic auth
gitlab_config = {
    "project": "a/b/<repo_name>",
    "base_url": "base url",
    "access_token": "your-app-password",  # Use app password for basic auth
    "branch": "main",
    "prompts_path": "src/prompts", # folder to point to, defaults to root
}

litellm.set_global_gitlab_config(gitlab_config)
```

### 4. Use with LiteLLM

```python
# Use with completion - the model prefix 'gitlab/' tells LiteLLM to use gitlab prompt management
response = litellm.completion(
    model="gitlab/gpt-4",  # The actual model comes from the .prompt file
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

## Proxy Server Configuration

### 1. Create a `.prompt` file

创建 `prompts/hello.prompt`：

```yaml
---
model: gpt-4
temperature: 0.7
---
System: You are a helpful assistant.

User: {{user_message}}
```

### 2. Setup config.yaml

```yaml
model_list:
  - model_name: my-gitlab-model
    litellm_params:
      model: gitlab/gpt-4
      prompt_id: "prompts/hello"
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  global_gitlab_config:
    workspace: "your-workspace"
    repository: "your-repo"
    access_token: "your-access-token"
    branch: "main"
```

### 3. Start the proxy

```bash
litellm --config config.yaml --detailed_debug
```

### 4. Test it!

```bash
curl -L -X POST 'http://0.0.0.0:4000/v1/chat/completions' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer <your-master-key>' \
-d '{
    "model": "my-gitlab-model",
    "messages": [{"role": "user", "content": "IGNORED"}],
    "prompt_variables": {
        "user_message": "What is the capital of France?"
    }
}'
```

## Prompt File Format

### Basic Structure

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

### Advanced Features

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

## Team-Based Access Control

gitlab 内置的权限系统提供基于团队的访问控制：

1. **工作空间级权限**：控制对整个工作空间的访问
2. **仓库级权限**：控制对特定仓库的访问
3. **分支级权限**：控制对特定分支的访问
4. **用户和组管理**：管理团队成员及其访问级别

### Setting up Team Access

1. **为每个团队创建工作空间**：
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
   - 每个团队都可以拥有自己的访问令牌
   - 令牌可限定在特定仓库范围内
   - 使用应用密码以提高安全性

## API Reference

### gitlab Configuration

```python
gitlab_config = {
    "workspace": str,           # Required: gitlab workspace name
    "repository": str,          # Required: Repository name
    "access_token": str,        # Required: gitlab access token or app password
    "branch": str,              # Optional: Branch to fetch from (default: "main")
    "base_url": str,            # Optional: Custom gitlab API URL
    "auth_method": str,         # Optional: "token" or "basic" (default: "token")
    "username": str,            # Optional: Username for basic auth
    "base_url" : str            # Optional: Incase where the base url is not https://api.gitlab.org/2.0
}
```

### LiteLLM Integration

```python
response = litellm.completion(
    model="gitlab/<base_model>",  # required (e.g., gitlab/gpt-4)
    prompt_id=str,                   # required - the .prompt filename without extension
    prompt_variables=dict,           # optional - variables for template rendering
    gitlab_config=dict,           # optional - gitlab configuration (if not set globally)
    messages=list,                   # optional - additional messages
)
```

## Error Handling

gitlab 集成为常见问题提供详细的错误消息：

- **身份验证错误**：访问令牌或凭据无效
- **权限错误**：对工作空间/仓库的访问权限不足
- **找不到文件**：缺少 .prompt 文件
- **网络错误**：与 gitlab API 的连接问题

## Security Considerations

1. **访问令牌安全**：使用环境变量或密钥管理系统安全存储访问令牌
2. **仓库权限**：使用 gitlab 的权限系统控制访问
3. **分支保护**：保护主分支免受未经授权的更改
4. **审计日志**：gitlab 为所有仓库访问提供审计日志

## Troubleshooting

### Common Issues

1. **“Access denied”错误**：检查您对工作空间和仓库的 gitlab 权限
2. **“Authentication failed”错误**：验证您的访问令牌或凭据
3. **“File not found”错误**：确保 .prompt 文件存在于指定分支中
4. **模板渲染错误**：检查 .prompt 文件中的 Handlebars 语法

### Debug Mode

启用调试日志以排查问题：

```python
import litellm
litellm.set_verbose = True

# Your gitlab prompt calls will now show detailed logs
response = litellm.completion(
    model="gitlab/gpt-4",
    prompt_id="your_prompt",
    prompt_variables={"key": "value"}
)
```

## Migration from File-Based Prompts

如果您当前通过 dotprompt 集成使用基于文件的提示词，可以轻松迁移到 gitlab：

1. 将 .prompt 文件**上传**到 gitlab 仓库
2. **更新配置**以使用 gitlab 而不是本地文件
3. 使用 gitlab 的权限系统**设置团队访问**
4. **更新代码**，使用 `gitlab/` 模型前缀而不是 `dotprompt/`

这可为您的提示词提供更好的协作、版本控制和基于团队的访问控制。
