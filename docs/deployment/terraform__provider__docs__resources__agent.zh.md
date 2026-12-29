# litellm_agent Resource

管理 AI-SecurityGw 代理上的 A2A（Agent-to-Agent）Agent。Agent 是由 AI 驱动的实体，可通过 A2A 协议被发现、调用和组合。

## Example Usage

```hcl
resource "litellm_agent" "hello_world" {
  agent_name = "hello-world-agent"

  agent_card_params = jsonencode({
    protocolVersion    = "1.0"
    name               = "Hello World Agent"
    description        = "Just a hello world agent"
    url                = "http://localhost:9999/"
    version            = "1.0.0"
    defaultInputModes  = ["text"]
    defaultOutputModes = ["text"]
    capabilities = {
      streaming = true
    }
    skills = [
      {
        id          = "hello_world"
        name        = "Returns hello world"
        description = "just returns hello world"
        tags        = ["hello world"]
        examples    = ["hi", "hello world"]
      }
    ]
  })

  litellm_params = jsonencode({
    make_public = false
  })

  object_permission = jsonencode({
    models      = ["gpt-4-proxy"]
    mcp_servers = ["my-mcp-server-id"]
  })

  static_headers = {
    "x-api-key" = var.agent_api_key
  }

  extra_headers = ["x-request-id"]

  tpm_limit         = 100000
  rpm_limit         = 1000
  session_tpm_limit = 10000
  session_rpm_limit = 100
}
```

## Argument Reference

支持以下参数：

* `agent_name` -（必需）Agent 名称。在代理上必须唯一。
* `agent_card_params` -（必需）A2A Agent 卡片，采用 JSON 对象字符串形式（使用 `jsonencode`）。支持标准 A2A 卡片字段：`name`、`description`、`url`、`version`、`protocolVersion`、`capabilities`、`skills`、`defaultInputModes`、`defaultOutputModes`、`preferredTransport`、`iconUrl`、`provider`、`documentationUrl` 等。代理会将 AI-SecurityGw 前置字段（如 `supportedInterfaces`）合并到存储的卡片中，因此您配置的值在状态中保持权威。
* `litellm_params` -（可选，敏感）AI-SecurityGw 特定参数，采用 JSON 对象字符串形式。可能包含 `api_key` 等机密，因此不会从 API 读取回该值；配置值具有权威性。
* `object_permission` -（可选）访问控制权限，采用 JSON 对象字符串形式，键包括 `mcp_servers`、`mcp_access_groups`、`mcp_tool_permissions`、`models` 和 `agents`。
* `static_headers` -（可选，敏感）随 Agent 请求发送的静态请求头映射。可能包含词元，因此不会从 API 读取回该值。
* `extra_headers` -（可选）要转发给 Agent 的传入请求头名称列表。
* `tpm_limit` -（可选）Agent 每分钟词元数限制。
* `rpm_limit` -（可选）Agent 每分钟请求数限制。
* `session_tpm_limit` -（可选）每个会话每分钟词元数限制。
* `session_rpm_limit` -（可选）每个会话每分钟请求数限制。

## Attribute Reference

除上述所有参数外，还会导出以下属性：

* `id` - 由 AI-SecurityGw 分配的 Agent ID。
* `created_at` - Agent 创建时间戳。
* `updated_at` - Agent 上次更新时间戳。
* `created_by` - 创建该 Agent 的用户。
* `updated_by` - 上次更新该 Agent 的用户。

## Import

可以使用 Agent ID 导入 Agent：

```shell
terraform import litellm_agent.example <agent_id>
```

注意：导入时无法恢复 `litellm_params` 和 `static_headers`，因为 API 从不返回其未脱敏值；导入后请重新 apply 以设置它们。
