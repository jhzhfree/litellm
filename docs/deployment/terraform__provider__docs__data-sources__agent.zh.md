# `litellm_agent` 数据源

检索 AI-SecurityGw 代理上现有 A2A agent 的信息。

## 示例用法

```hcl
data "litellm_agent" "existing" {
  agent_id = "123e4567-e89b-12d3-a456-426614174000"
}

output "agent_card" {
  value = jsondecode(data.litellm_agent.existing.agent_card_params)
}
```

## 参数参考

支持以下参数：

* `agent_id` - （必填）要检索的 agent 的唯一标识符。

## 属性参考

除上述所有参数外，还会导出以下属性：

* `agent_name` - agent 的名称。
* `agent_card_params` - A2A agent 卡片，以 JSON 对象字符串表示（使用 `jsondecode` 解码）。
* `object_permission` - 访问控制权限，以 JSON 对象字符串表示。
* `extra_headers` - 转发给 agent 的传入请求头名称列表。
* `tpm_limit` - 每分钟词元数限制。
* `rpm_limit` - 每分钟请求数限制。
* `session_tpm_limit` - 每会话每分钟词元数限制。
* `session_rpm_limit` - 每会话每分钟请求数限制。
* `spend` - 为该 agent 记录的总支出。
* `created_at` - agent 创建时的时间戳。
* `updated_at` - agent 最后更新时的时间戳。
* `created_by` - 创建该 agent 的用户。
* `updated_by` - 最后更新该 agent 的用户。

## 安全说明

`litellm_params` 和 `static_headers` 不会通过此数据源暴露，因为它们可能包含 API 密钥或令牌。
