# 模拟提示词管理服务器

这是 [LiteLLM 通用提示词管理 API](https://docs.litellm.ai/docs/adding_provider/generic_prompt_management_api) 的一个参考实现。

这个 FastAPI 服务器演示了如何构建一个与 LiteLLM 集成的提示词管理 API，而无需向 LiteLLM 仓库提交 PR。

## 快速开始

### 1. 安装依赖

```bash
pip install fastapi uvicorn pydantic
```

### 2. 启动服务器

```bash
python mock_prompt_management_server.py
```

服务器将在 `http://localhost:8080` 上启动

### 3. 测试端点

```bash
# Get a prompt
curl "http://localhost:8080/beta/litellm_prompt_management?prompt_id=hello-world-prompt"

# Get a prompt with authentication
curl "http://localhost:8080/beta/litellm_prompt_management?prompt_id=hello-world-prompt" \
  -H "Authorization: Bearer test-token-12345"

# List all prompts
curl "http://localhost:8080/prompts"

# Get prompt variables
curl "http://localhost:8080/prompts/hello-world-prompt/variables"
```

## 与 LiteLLM 配合使用

### 配置

创建一个 `config.yaml` 文件：

```yaml
model_list:
  - model_name: gpt-3.5-turbo
    litellm_params:
      model: openai/gpt-3.5-turbo
      api_key: os.environ/OPENAI_API_KEY

prompts:
  - prompt_id: "hello-world-prompt"
    litellm_params:
      prompt_integration: "generic_prompt_management"
      api_base: http://localhost:8080
      api_key: test-token-12345
```

### 启动 LiteLLM 网关

```bash
litellm --config config.yaml
```

### 发起请求

```bash
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -d '{
    "model": "gpt-3.5-turbo",
    "prompt_id": "hello-world-prompt",
    "prompt_variables": {
      "domain": "data science",
      "task": "analyzing customer behavior"
    },
    "messages": [
      {"role": "user", "content": "Please help me get started"}
    ]
  }'
```

## 可用提示词

服务器包含几个示例提示词：

| Prompt ID | 描述 | 变量 |
|-----------|------|------|
| `hello-world-prompt` | 基础帮助助手 | `domain`, `task` |
| `code-review-prompt` | 代码审查助手 | `years_experience`, `language`, `code` |
| `customer-support-prompt` | 客服智能体 | `company_name`, `customer_message` |
| `data-analysis-prompt` | 数据分析专家 | `analysis_type`, `dataset_name`, `data` |
| `creative-writing-prompt` | 创意写作助手 | `genre`, `length`, `topic` |

## 认证

服务器支持可选的 Bearer 词元认证。可用于测试的有效词元：

- `test-token-12345`
- `dev-token-67890`
- `prod-token-abcdef`

如果未提供 `Authorization` 头，则允许请求通过（用于测试目的）。

## API 端点

### LiteLLM 规范端点

#### `GET /beta/litellm_prompt_management`

按 ID 获取提示词（LiteLLM 要求）。

**查询参数：**
- `prompt_id`（必需）：提示词 ID
- `project_name`（可选）：项目过滤
- `slug`（可选）：slug 过滤
- `version`（可选）：版本过滤

**响应：**
```json
{
  "prompt_id": "hello-world-prompt",
  "prompt_template": [
    {
      "role": "system",
      "content": "You are a helpful assistant specialized in {domain}."
    },
    {
      "role": "user",
      "content": "Help me with: {task}"
    }
  ],
  "prompt_template_model": "gpt-4",
  "prompt_template_optional_params": {
    "temperature": 0.7,
    "max_tokens": 500
  }
}
```

### 便捷端点（不在 LiteLLM 规范中）

#### `GET /health`

健康检查端点。

#### `GET /prompts`

列出所有可用的提示词。

#### `GET /prompts/{prompt_id}/variables`

获取提示词模板中使用的所有变量。

#### `POST /prompts`

创建新的提示词（仅限内存，用于测试）。

## 示例：完整集成测试

### 1. 启动模拟服务器

```bash
python mock_prompt_management_server.py
```

### 2. 用 Python 测试

```python
from litellm import completion

# The completion will:
# 1. Fetch the prompt from your API
# 2. Replace {domain} with "machine learning"
# 3. Replace {task} with "building a recommendation system"
# 4. Merge with your messages
# 5. Use the model and params from the prompt

response = completion(
    model="gpt-4",
    prompt_id="hello-world-prompt",
    prompt_variables={
        "domain": "machine learning",
        "task": "building a recommendation system"
    },
    messages=[
        {"role": "user", "content": "I have user behavior data from the past year."}
    ],
    # Configure the generic prompt manager
    generic_prompt_config={
        "api_base": "http://localhost:8080",
        "api_key": "test-token-12345",
    }
)

print(response.choices[0].message.content)
```

## 定制

### 添加新提示词

编辑 `mock_prompt_management_server.py` 中的 `PROMPTS_DB` 字典：

```python
PROMPTS_DB = {
    "my-custom-prompt": {
        "prompt_id": "my-custom-prompt",
        "prompt_template": [
            {
                "role": "system",
                "content": "You are a {role}."
            },
            {
                "role": "user",
                "content": "{user_input}"
            }
        ],
        "prompt_template_model": "gpt-4",
        "prompt_template_optional_params": {
            "temperature": 0.8,
            "max_tokens": 1000
        }
    }
}
```

### 使用数据库

将 `PROMPTS_DB` 字典替换为数据库查询：

```python
@app.get("/beta/litellm_prompt_management")
async def get_prompt(prompt_id: str):
    # Fetch from database
    prompt = await db.prompts.find_one({"prompt_id": prompt_id})

    if not prompt:
        raise HTTPException(status_code=404, detail="Prompt not found")

    return PromptResponse(**prompt)
```

### 添加访问控制

使用自定义查询参数实现访问控制：

```python
@app.get("/beta/litellm_prompt_management")
async def get_prompt(
    prompt_id: str,
    project_name: Optional[str] = None,
    user_id: Optional[str] = None,
    authorization: Optional[str] = Header(None)
):
    token = verify_api_key(authorization)

    # Check if user has access to this project
    if not has_project_access(token, project_name):
        raise HTTPException(status_code=403, detail="Access denied")

    # Fetch and return prompt
    ...
```

## 生产环境注意事项

在部署到生产环境之前：

1. **使用真实数据库** 替代内存存储
2. **实现完善的认证**，使用 JWT 词元或 API 密钥
3. **添加限流** 以防止滥用
4. **使用 HTTPS** 进行加密通信
5. **添加日志和监控** 以实现可观测性
6. **实现缓存**，用于频繁访问的提示词
7. **添加版本控制**，用于提示词管理
8. **实现基于团队/用户的访问控制**
9. **为所有参数添加输入校验**
10. **使用环境变量** 进行配置

## 相关文档

- [通用提示词管理 API 文档](https://docs.litellm.ai/docs/adding_provider/generic_prompt_management_api)
- [LiteLLM 提示词管理](https://docs.litellm.ai/docs/proxy/prompt_management)
- [通用护栏 API](https://docs.litellm.ai/docs/adding_provider/generic_guardrail_api)

## 有问题？

这是 LiteLLM 通用提示词管理 API 的参考实现。如有问题或疑问，请在 [LiteLLM GitHub 仓库](https://github.com/BerriAI/litellm)中提出 issue。
