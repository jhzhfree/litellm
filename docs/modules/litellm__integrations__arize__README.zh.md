# Arize Phoenix 提示词管理集成

此集成支持将 Arize Phoenix 中的提示词版本与 LiteLLM 的 completion 函数一起使用。

## 功能

- 从 Arize Phoenix API 获取提示词版本
- 通过 Arize Phoenix 权限实现基于工作区的访问控制
- Mustache/Handlebars 风格变量模板（`{{variable}}`）
- 支持多消息聊天模板
- 从提示词元数据自动配置模型和参数
- 支持 OpenAI 和 Anthropic 提供商参数

## 配置

在应用中配置 Arize Phoenix 访问：

```python
import litellm

# Configure Arize Phoenix access
# api_base should include your workspace, e.g., "https://app.phoenix.arize.com/s/your-workspace/v1"
api_key = "your-arize-phoenix-token"
api_base = "https://app.phoenix.arize.com/s/krrishdholakia/v1"
```

## 用法

### 基本用法

```python
import litellm

# Use with completion
response = litellm.completion(
    model="arize/gpt-4o",
    prompt_id="UHJvbXB0VmVyc2lvbjox",  # Your prompt version ID
    prompt_variables={"question": "What is artificial intelligence?"},
    api_key="your-arize-phoenix-token",
    api_base="https://app.phoenix.arize.com/s/krrishdholakia/v1",
)

print(response.choices[0].message.content)
```

### 搭配附加消息

你也可以将提示词模板与附加消息组合使用：

```python
response = litellm.completion(
    model="arize/gpt-4o",
    prompt_id="UHJvbXB0VmVyc2lvbjox",
    prompt_variables={"question": "Explain quantum computing"},
    api_key="your-arize-phoenix-token",
    api_base="https://app.phoenix.arize.com/s/krrishdholakia/v1",
    messages=[
        {"role": "user", "content": "Please keep your response under 100 words."}
    ],
)
```

### 直接使用 Manager

你也可以直接使用提示词管理器：

```python
from litellm.integrations.arize.arize_phoenix_prompt_manager import ArizePhoenixPromptManager

# Initialize the manager
manager = ArizePhoenixPromptManager(
    api_key="your-arize-phoenix-token",
    api_base="https://app.phoenix.arize.com/s/krrishdholakia/v1",
    prompt_id="UHJvbXB0VmVyc2lvbjox",
)

# Get rendered messages
messages, metadata = manager.get_prompt_template(
    prompt_id="UHJvbXB0VmVyc2lvbjox",
    prompt_variables={"question": "What is machine learning?"}
)

print("Rendered messages:", messages)
print("Metadata:", metadata)
```

## 提示词格式

Arize Phoenix 提示词支持以下结构：

```json
{
    "data": {
        "description": "A chatbot prompt",
        "model_provider": "OPENAI",
        "model_name": "gpt-4o",
        "template": {
            "type": "chat",
            "messages": [
                {
                    "role": "system",
                    "content": [
                        {
                            "type": "text",
                            "text": "You are a chatbot"
                        }
                    ]
                },
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": "{{question}}"
                        }
                    ]
                }
            ]
        },
        "template_type": "CHAT",
        "template_format": "MUSTACHE",
        "invocation_parameters": {
            "type": "openai",
            "openai": {
                "temperature": 1.0
            }
        },
        "id": "UHJvbXB0VmVyc2lvbjox"
    }
}
```

### 变量替换

提示词模板中的变量使用 Mustache/Handlebars 语法：
- `{{variable_name}}` - 简单变量替换

示例：
```
Template: "Hello {{name}}, your order {{order_id}} is ready!"
Variables: {"name": "Alice", "order_id": "12345"}
Result: "Hello Alice, your order 12345 is ready!"
```

## API 参考

### ArizePhoenixPromptManager

用于管理 Arize Phoenix 提示词的主类。

**方法：**
- `get_prompt_template(prompt_id, prompt_variables)` - 获取并渲染提示词模板
- `get_available_prompts()` - 列出可用的提示词 ID
- `reload_prompts()` - 从 Arize Phoenix 重新加载提示词

### ArizePhoenixClient

Arize Phoenix API 的底层客户端。

**方法：**
- `get_prompt_version(prompt_version_id)` - 获取提示词版本
- `test_connection()` - 测试 API 连接

## 错误处理

此集成提供详细的错误消息：

- **404**：未找到提示词版本
- **401**：认证失败（检查你的访问令牌）
- **403**：访问被拒绝（检查工作区权限）

示例：
```python
try:
    response = litellm.completion(
        model="arize/gpt-4o",
        prompt_id="invalid-id",
        arize_config=arize_config,
    )
except Exception as e:
    print(f"Error: {e}")
```

## 获取提示词版本 ID 和 API Base

1. 登录 Arize Phoenix
2. 导航到你的工作区
3. 进入 Prompts 部分
4. 选择一个提示词版本
5. ID 将出现在 URL 中：`/s/{workspace}/v1/prompt_versions/{PROMPT_VERSION_ID}`

你的 `api_base` 应为：`https://app.phoenix.arize.com/s/{workspace}/v1`

例如：
- 工作区：`krrishdholakia`
- API Base：`https://app.phoenix.arize.com/s/krrishdholakia/v1`
- 提示词版本 ID：`UHJvbXB0VmVyc2lvbjox`

你也可以通过 API 获取：
```bash
curl -L -X GET 'https://app.phoenix.arize.com/s/krrishdholakia/v1/prompt_versions/UHJvbXB0VmVyc2lvbjox' \
  -H 'Authorization: Bearer YOUR_TOKEN'
```

## 支持

如有问题或疑问：
- LiteLLM Issues: https://github.com/BerriAI/litellm/issues
- Arize Phoenix Docs: https://docs.arize.com/phoenix
