# litellm_prompts 数据源

检索 AI-SecurityGw 代理上配置的所有提示词列表。

## 使用示例

```hcl
data "litellm_prompts" "all" {}

output "prompt_ids" {
  value = data.litellm_prompts.all.ids
}
```

### 按环境过滤

```hcl
data "litellm_prompts" "production" {
  environment = "production"
}
```

## 参数说明

* `environment` -（可选）按环境过滤提示词（例如 `development`、`production`）。

## 属性说明

* `prompts` - 提示词列表。每个条目包含：
  * `prompt_id` - 提示词的唯一标识符。
  * `prompt_integration` - 提示词集成提供商。
  * `prompt_type` - 提示词类型：`config` 或 `db`。
  * `version` - 提示词的版本号。
  * `environment` - 提示词所属的环境。
  * `created_at` - 提示词创建时间戳。
  * `updated_at` - 提示词最后一次更新的时间戳。
* `ids` - 所有提示词 ID 的列表。
