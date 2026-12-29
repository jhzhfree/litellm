# litellm_guardrails 数据源

检索 AI-SecurityGw 代理上配置的所有护栏（guardrails）列表（来自配置和数据库）。敏感的 `litellm_params` 不会暴露。

## 使用示例

```hcl
data "litellm_guardrails" "all" {}

output "guardrail_ids" {
  value = data.litellm_guardrails.all.ids
}

output "guardrail_names" {
  value = [for g in data.litellm_guardrails.all.guardrails : g.guardrail_name]
}
```

## 参数说明

此数据源不接受任何参数。

## 属性说明

* `guardrails` - 护栏列表。每个条目包含：
  * `guardrail_id` - 护栏的唯一标识符。
  * `guardrail_name` - 护栏的可读名称。
  * `guardrail_info` - 护栏的附加元数据映射。
  * `guardrail_definition_location` - 护栏的定义位置：`config` 或 `db`。
  * `created_at` - 护栏创建的时间戳。
  * `updated_at` - 护栏最后一次更新的时间戳。
* `ids` - 所有护栏 ID 的列表。
