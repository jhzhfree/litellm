# Levo AI 集成

该集成支持使用 OpenTelemetry (OTLP) 协议将 LLM 可观测性数据发送到 Levo AI。

## 概览

Levo 集成扩展了 LiteLLM 的 OpenTelemetry 支持，可自动将追踪数据发送到 Levo 的采集器端点，并附带正确的认证和路由头。

## 功能特性

- **自动 OTLP 导出**：将 OpenTelemetry 追踪数据发送到 Levo 采集器
- **Levo 专属请求头**：自动包含 `x-levo-organization-id` 和 `x-levo-workspace-id` 用于路由
- **简单配置**：只需在 LiteLLM 配置中使用 `callbacks: ["levo"]`
- **基于环境的设置**：通过环境变量配置

## 快速开始

### 1. 安装依赖

```bash
uv add opentelemetry-api opentelemetry-sdk opentelemetry-exporter-otlp-proto-http opentelemetry-exporter-otlp-proto-grpc
```

### 2. 配置 LiteLLM

添加到你的 `litellm_config.yaml`：

```yaml
litellm_settings:
  callbacks: ["levo"]
```

### 3. 设置环境变量

```bash
export LEVOAI_API_KEY="<your-levo-api-key>"
export LEVOAI_ORG_ID="<your-levo-org-id>"
export LEVOAI_WORKSPACE_ID="<your-workspace-id>"
export LEVOAI_COLLECTOR_URL="<your-levo-collector-url>"
```

### 4. 启动 LiteLLM

```bash
litellm --config config.yaml
```

现在所有 LLM 请求都会自动发送到 Levo！

## 配置

### 必需环境变量

| 变量 | 描述 |
|------|------|
| `LEVOAI_API_KEY` | 用于认证的 Levo API 密钥 |
| `LEVOAI_ORG_ID` | 用于路由的 Levo 组织 ID |
| `LEVOAI_WORKSPACE_ID` | 用于路由的 Levo 工作区 ID |
| `LEVOAI_COLLECTOR_URL` | 由 Levo 支持提供的完整采集器端点 URL |

### 可选环境变量

| 变量 | 描述 | 默认值 |
|------|------|--------|
| `LEVOAI_ENV_NAME` | 用于给追踪数据打标签的环境名称 | `None` |

**重要**：`LEVOAI_COLLECTOR_URL` 会按原样使用，不会进行任何路径处理。

## 工作原理

1. **LevoLogger** 继承 LiteLLM 的 `OpenTelemetry` 类
2. **配置**通过 `get_levo_config()` 从环境变量读取
3. **OTLP 请求头**自动设置：
   - `Authorization: Bearer {LEVOAI_API_KEY}`
   - `x-levo-organization-id: {LEVOAI_ORG_ID}`
   - `x-levo-workspace-id: {LEVOAI_WORKSPACE_ID}`
4. **追踪数据**以 OTLP 格式发送到采集器端点

## 代码结构

```
litellm/integrations/levo/
├── __init__.py          # Exports LevoLogger
├── levo.py             # LevoLogger implementation
└── README.md           # This file
```

### 关键类

- **LevoLogger**：继承 `OpenTelemetry`，处理 Levo 专属配置
- **LevoConfig**：Levo 配置的 Pydantic 模型（定义在 `levo.py` 中）

## 测试

参见 `tests/unit/integrations/levo/` 中的测试文件：
- `test_levo.py`：配置相关的单元测试
- `test_levo_integration.py`：回调注册的集成测试

## 错误处理

该集成在初始化时会校验所有必需的环境变量：
- 缺少 `LEVOAI_API_KEY`：抛出带有明确消息的 `ValueError`
- 缺少 `LEVOAI_ORG_ID`：抛出带有明确消息的 `ValueError`
- 缺少 `LEVOAI_WORKSPACE_ID`：抛出带有明确消息的 `ValueError`
- 缺少 `LEVOAI_COLLECTOR_URL`：抛出带有明确消息的 `ValueError`

## 与 LiteLLM 的集成

Levo 回调注册在以下位置：
- `litellm/litellm_core_utils/custom_logger_registry.py`：将 `"levo"` 映射到 `LevoLogger`
- `litellm/litellm_core_utils/litellm_logging.py`：当使用 `callbacks: ["levo"]` 时实例化 `LevoLogger`
- `litellm/__init__.py`：已添加到 `_custom_logger_compatible_callbacks_literal`

## 文档

详细文档请参见：
- [LiteLLM Levo 集成文档](https://docs.litellm.ai/docs/observability/levo_integration)
- [Levo 文档](https://docs.levo.ai)

## 支持

如有问题或疑问：
- LiteLLM Issues：https://github.com/BerriAI/litellm/issues
- Levo 支持：support@levo.ai
