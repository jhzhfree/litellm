# litellm_guardrail Data Source

按 ID 检索现有 AI-SecurityGw 防护栏的信息。敏感的 `litellm_params` 不会暴露。

## Example Usage

```hcl
data "litellm_guardrail" "existing" {
  guardrail_id = "123e4567-e89b-12d3-a456-426614174000"
}

output "guardrail_name" {
  value = data.litellm_guardrail.existing.guardrail_name
}
```

## Argument Reference

* `guardrail_id` - (Required) 要检索的防护栏的唯一标识符。

## Attribute Reference

* `guardrail_name` - 防护栏的可读名称。
* `guardrail_info` - 防护栏的附加元数据映射。
* `guardrail_definition_location` - 防护栏的定义位置：`config` 或 `db`。
* `created_at` - 防护栏创建的时间戳。
* `updated_at` - 防护栏最后更新的时间戳。
