# 基于 JSON 的 OpenAI 兼容提供商配置

本目录包含面向 OpenAI 兼容提供商的新型基于 JSON 的配置系统。

## 概览

对于简单的 OpenAI 兼容提供商，你不再需要创建完整的 Python 模块，只需在一个 JSON 文件中定义它们即可。

## 文件

- `providers.json` - 所有基于 JSON 的提供商的配置文件
- `json_loader.py` - 加载并解析 JSON 配置
- `dynamic_config.py` - 从 JSON 生成 Python 配置类（chat + responses）
- `chat/` - 类 OpenAI 聊天补全处理器
- `responses/` - 类 OpenAI Responses API 处理器

## 添加新提供商

### 对于简单的 OpenAI 兼容提供商

编辑 `providers.json` 并添加你的提供商：

```json
{
  "your_provider": {
    "base_url": "https://api.yourprovider.com/v1",
    "api_key_env": "YOUR_PROVIDER_API_KEY"
  }
}
```

就是这样！该提供商会自动加载并可用。

### 可选配置字段

```json
{
  "your_provider": {
    "base_url": "https://api.yourprovider.com/v1",
    "api_key_env": "YOUR_PROVIDER_API_KEY",

    // Optional: Override base_url via environment variable
    "api_base_env": "YOUR_PROVIDER_API_BASE",

    // Optional: Which base class to use (default: "openai_gpt")
    "base_class": "openai_gpt",  // or "openai_like"

    // Optional: Parameter name mappings
    "param_mappings": {
      "max_completion_tokens": "max_tokens"
    },

    // Optional: Parameter constraints
    "constraints": {
      "temperature_max": 1.0,
      "temperature_min": 0.0,
      "temperature_min_with_n_gt_1": 0.3,
      // /v1/messages providers only: keep Anthropic cache_control extensions
      // such as ttl instead of stripping them down to {"type": ...}
      "cache_control_ttl": true
    },

    // Optional: Special handling flags
    "special_handling": {
      "convert_content_list_to_string": true
    },

    // Optional: Capabilities every model of this provider has, used when a
    // model has no cost map row or its row leaves the field unset
    "provider_info": {
      "supports_function_calling": true
    }
  }
}
```

## 示例：PublicAI

第一个通过 JSON 配置的提供商：

```json
{
  "publicai": {
    "base_url": "https://api.publicai.co/v1",
    "api_key_env": "PUBLICAI_API_KEY",
    "api_base_env": "PUBLICAI_API_BASE",
    "base_class": "openai_gpt",
    "param_mappings": {
      "max_completion_tokens": "max_tokens"
    },
    "special_handling": {
      "convert_content_list_to_string": true
    }
  }
}
```

## 用法

```python
import litellm

response = litellm.completion(
    model="publicai/swiss-ai/apertus-8b-instruct",
    messages=[{"role": "user", "content": "Hello"}],
)
```

## Responses API 支持

支持 OpenAI Responses API（`/v1/responses`）的提供商可以通过 `supported_endpoints` 声明：

```json
{
  "your_provider": {
    "base_url": "https://api.yourprovider.com/v1",
    "api_key_env": "YOUR_PROVIDER_API_KEY",
    "supported_endpoints": ["/v1/chat/completions", "/v1/responses"]
  }
}
```

这使 `litellm.responses(model="your_provider/model-name", ...)` 无需任何 Python 代码即可工作。

该提供商继承 OpenAI Responses API 配置中的所有请求/响应处理逻辑。

如果省略 `supported_endpoints`，则默认为 `[]`（仅聊天补全，JSON 提供商始终启用聊天补全）。

当只有部分模型原生支持某个端点时，在 `model_supported_endpoints` 下列出它们。其他所有模型都通过聊天补全访问 `/v1/responses` 和 `/v1/messages`：

```json
{
  "your_provider": {
    "supported_endpoints": ["/v1/chat/completions"],
    "model_supported_endpoints": {
      "model-a": ["/v1/messages"],
      "model-b": ["/v1/responses"]
    }
  }
}
```

### 工作原理

1. `json_loader.py` 检查 `supported_endpoints` 中是否包含 `/v1/responses`
2. `dynamic_config.py` 生成一个 responses 配置类（继承自 `OpenAIResponsesAPIConfig`）
3. `ProviderConfigManager.get_provider_responses_api_config()` 返回生成的配置
4. 请求/响应转换继承自 OpenAI — 无需自定义代码

## 优势

- **简单**：2-5 行 JSON，而非 100 多行 Python
- **快速**：5 分钟添加一个提供商
- **安全**：无需编写可能出错的 Python 代码
- **一致**：所有提供商遵循相同模式
- **易维护**：集中式配置

## 何时改用 Python

如果你需要以下功能，请使用 Python 配置类：

- 自定义认证（OAuth、轮换令牌等）
- 复杂的请求/响应转换
- 特定提供商的流式逻辑
- 高级工具调用转换

对于那些*大体上*兼容 OpenAI、但只需要少量覆盖的提供商（例如预设模型处理），你可以继承 `OpenAIResponsesAPIConfig` 并只覆盖所需部分 — 参见 `litellm/llms/perplexity/responses/transformation.py` 获取最小示例（约 40 行）。

## 实现细节

### 工作原理

1. `json_loader.py` 在导入时加载 `providers.json`
2. `dynamic_config.py` 按需生成配置类
3. 提供商解析先检查 JSON 注册表
4. ProviderConfigManager 返回基于 JSON 的配置

### 集成点

JSON 系统集成在以下位置：

- `litellm/litellm_core_utils/get_llm_provider_logic.py` - 提供商解析
- `litellm/utils.py` - ProviderConfigManager（chat + responses）
- `litellm/responses/main.py` - Responses API 路由
- `litellm/constants.py` - openai_compatible_providers 列表
