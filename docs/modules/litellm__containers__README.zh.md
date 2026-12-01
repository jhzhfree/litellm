# 容器文件 API

本模块为多个 LLM 提供商（OpenAI、Azure OpenAI 等）的容器文件操作提供统一接口。

## 架构

```
endpoints.json                    # Declarative endpoint definitions
       ↓
endpoint_factory.py              # Auto-generates SDK functions
       ↓
container_handler.py             # Generic HTTP handler
       ↓
BaseContainerConfig              # Provider-specific transformations
├── OpenAIContainerConfig
└── AzureContainerConfig (example)
```

## 文件概览

| 文件 | 用途 |
|------|------|
| `endpoints.json` | **单一事实来源** —— 定义所有容器文件端点 |
| `endpoint_factory.py` | 自动生成 SDK 函数（`list_container_files` 等） |
| `main.py` | 核心容器操作（创建、列出、检索、删除容器） |
| `utils.py` | 请求参数工具函数 |

## 添加新端点

要添加一个新的容器文件端点（例如 `get_container_file_content`）：

### 第 1 步：添加到 `endpoints.json`

```json
{
  "name": "get_container_file_content",
  "async_name": "aget_container_file_content",
  "path": "/containers/{container_id}/files/{file_id}/content",
  "method": "GET",
  "path_params": ["container_id", "file_id"],
  "query_params": [],
  "response_type": "ContainerFileContentResponse"
}
```

### 第 2 步：添加响应类型（如果是新类型）

在 `litellm/types/containers/main.py` 中：

```python
class ContainerFileContentResponse(BaseModel):
    """Response for file content download."""
    content: bytes
    # ... other fields
```

### 第 3 步：注册响应类型

在 `litellm/llms/custom_httpx/container_handler.py` 中，添加到 `RESPONSE_TYPES`：

```python
RESPONSE_TYPES = {
    # ... existing types
    "ContainerFileContentResponse": ContainerFileContentResponse,
}
```

### 第 4 步：更新路由（一次性设置）

在 `litellm/router.py` 中，将 call_type 添加到 factory_function Literal 和 `_init_containers_api_endpoints` 条件中。

在 `litellm/proxy/route_llm_request.py` 中，添加到路由映射和跳过模型路由列表中。

### 第 5 步：更新网关处理器工厂（如果有新路径参数）

如果你的端点有新的路径参数组合，请在 `litellm/proxy/container_endpoints/handler_factory.py` 中添加处理器：

```python
elif path_params == ["container_id", "file_id", "new_param"]:
    async def handler(...):
        # handler implementation
```

---

## 添加新提供商（例如 Azure OpenAI）

### 第 1 步：创建提供商配置

创建 `litellm/llms/azure/containers/transformation.py`：

```python
from typing import Dict, Optional, Tuple, Any
import httpx

from litellm.llms.base_llm.containers.transformation import BaseContainerConfig
from litellm.types.containers.main import (
    ContainerFileListResponse,
    ContainerFileObject,
    DeleteContainerFileResponse,
)
from litellm.types.router import GenericLiteLLMParams
from litellm.secret_managers.main import get_secret_str


class AzureContainerConfig(BaseContainerConfig):
    """Configuration class for Azure OpenAI container API."""

    def get_supported_openai_params(self) -> list:
        return ["name", "expires_after", "file_ids", "extra_headers"]

    def map_openai_params(
        self,
        container_create_optional_params,
        drop_params: bool,
    ) -> Dict:
        return dict(container_create_optional_params)

    def validate_environment(
        self,
        headers: dict,
        api_key: Optional[str] = None,
        litellm_params: Optional[GenericLiteLLMParams] = None,
    ) -> dict:
        """Azure uses api-key header instead of Bearer token."""
        import litellm

        api_key = (
            api_key
            or litellm.azure_key
            or get_secret_str("AZURE_API_KEY")
        )
        headers["api-key"] = api_key
        return headers

    def get_complete_url(
        self,
        api_base: Optional[str],
        litellm_params: dict,
    ) -> str:
        """
        Azure format:
        https://{resource}.openai.azure.com/openai/containers?api-version=2024-xx
        """
        if api_base is None:
            raise ValueError("api_base is required for Azure")

        api_version = litellm_params.get("api_version", "2024-02-15-preview")
        return f"{api_base.rstrip('/')}/openai/containers?api-version={api_version}"

    # Implement remaining abstract methods from BaseContainerConfig:
    # - transform_container_create_request
    # - transform_container_create_response
    # - transform_container_list_request
    # - transform_container_list_response
    # - transform_container_retrieve_request
    # - transform_container_retrieve_response
    # - transform_container_delete_request
    # - transform_container_delete_response
    # - transform_container_file_list_request
    # - transform_container_file_list_response
```

### 第 2 步：注册提供商配置

在 `litellm/utils.py` 中，找到 `ProviderConfigManager.get_provider_container_config()` 并添加：

```python
@staticmethod
def get_provider_container_config(
    provider: LlmProviders,
) -> Optional[BaseContainerConfig]:
    if provider == LlmProviders.OPENAI:
        from litellm.llms.openai.containers.transformation import OpenAIContainerConfig
        return OpenAIContainerConfig()
    elif provider == LlmProviders.AZURE:
        from litellm.llms.azure.containers.transformation import AzureContainerConfig
        return AzureContainerConfig()
    return None
```

### 第 3 步：测试新提供商

```bash
# Create container via Azure
curl -X POST "http://localhost:4000/v1/containers" \
    -H "Authorization: Bearer <your-master-key>" \
    -H "custom-llm-provider: azure" \
    -H "Content-Type: application/json" \
    -d '{"name": "My Azure Container"}'

# List container files via Azure
curl -X GET "http://localhost:4000/v1/containers/cntr_123/files" \
    -H "Authorization: Bearer <your-master-key>" \
    -H "custom-llm-provider: azure"
```

---

## 提供商选择的工作原理

1. **网关接收请求**，请求带有 `custom-llm-provider` 头/查询参数/请求体
2. **路由器调用** `ProviderConfigManager.get_provider_container_config(provider)`
3. **通用处理器**使用提供商配置完成：
   - URL 构造（`get_complete_url`）
   - 认证（`validate_environment`）
   - 请求/响应转换

---

## 测试

运行容器 API 测试：

```bash
cd /Users/ishaanjaffer/github/litellm
python -m pytest tests/unit/containers/ -v
```

通过网关测试：

```bash
# Start proxy (proxy_config.yaml reads its master key from LITELLM_MASTER_KEY)
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
cd litellm/proxy && python proxy_cli.py --config proxy_config.yaml --port 4000

# Test endpoints
curl -X GET "http://localhost:4000/v1/containers/cntr_123/files" \
    -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

---

## 端点参考

| 端点 | 方法 | 路径 |
|------|------|------|
| 列出容器文件 | GET | `/v1/containers/{container_id}/files` |
| 检索容器文件 | GET | `/v1/containers/{container_id}/files/{file_id}` |
| 删除容器文件 | DELETE | `/v1/containers/{container_id}/files/{file_id}` |

完整列表见 `endpoints.json`。
