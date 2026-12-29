# litellm_agents 数据源

检索注册在 AI-SecurityGw 代理上的 A2A 智能体（agent）列表。

## 示例用法

```hcl
data "litellm_agents" "all" {}

output "agent_ids" {
  value = data.litellm_agents.all.ids
}

# 只返回当前 URL 可达的智能体（或没有 URL 的智能体）
data "litellm_agents" "healthy" {
  health_check = true
}
```

## 参数参考

支持以下参数：

* `health_check` -（可选，默认 `false`）为 true 时，代理会探测每个智能体的 URL，只返回可达或没有 URL 的智能体。

## 属性参考

导出以下属性：

* `ids` - 智能体 ID 列表。
* `agents` - 智能体列表。每个条目导出：
  * `agent_id` - 唯一的智能体 ID。
  * `agent_name` - 智能体名称。
  * `tpm_limit` - 每分钟词元数限制。
  * `rpm_limit` - 每分钟请求数限制。
  * `session_tpm_limit` - 每个会话每分钟词元数限制。
  * `session_rpm_limit` - 每个会话每分钟请求数限制。
  * `spend` - 为该智能体记录的总支出。
  * `created_at` - 智能体创建时的时间戳。
  * `updated_at` - 智能体最后更新时的时间戳。
  * `created_by` - 创建智能体的用户。
  * `updated_by` - 最后更新智能体的用户。
