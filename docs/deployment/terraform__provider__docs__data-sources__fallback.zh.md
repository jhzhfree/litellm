# litellm_fallback (Data Source)

检索某个 AI-SecurityGw 模型的回退配置。使用它来引用在 Terraform 之外配置的回退。

## Example Usage

```hcl
data "litellm_fallback" "gpt4" {
  model = "gpt-4"
}

output "gpt4_fallback_models" {
  value = data.litellm_fallback.gpt4.fallback_models
}
```

### Specific Fallback Type

```hcl
data "litellm_fallback" "gpt4_context_window" {
  model         = "gpt-4"
  fallback_type = "context_window"
}
```

## Argument Reference

支持以下参数：

* `model` - (Required) 要获取回退的模型名称。
* `fallback_type` - (Optional) 要检索的回退类型。为 `general`（默认）、`context_window` 或 `content_policy` 之一。

## Attribute Reference

除上述参数外，还导出以下属性：

* `id` - 主模型名称。
* `fallback_models` - 按优先级排序的回退模型名称列表。
