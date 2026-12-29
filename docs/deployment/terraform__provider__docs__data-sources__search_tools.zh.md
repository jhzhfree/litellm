# litellm_search_tools 数据源

检索 AI-SecurityGw proxy 上配置的搜索工具列表，来源包括数据库和 proxy 配置。

## 使用示例

```hcl
data "litellm_search_tools" "all" {}

output "search_tool_ids" {
  value = data.litellm_search_tools.all.ids
}
```

## 参数说明

此数据源不接受任何参数。

## 属性说明

导出以下属性：

* `ids` - 搜索工具 ID 列表。
* `search_tools` - 搜索工具列表。每个条目导出：
  * `search_tool_id` - 唯一的搜索工具 ID。
  * `search_tool_name` - 搜索工具的名称。
  * `search_tool_info` - 以 JSON 对象字符串表示的额外元数据。
  * `is_from_config` - 该搜索工具是否来自 proxy 配置文件而非数据库。
  * `created_at` - 搜索工具创建的时间戳。
  * `updated_at` - 搜索工具最后更新的时间戳。

## 安全提示

`litellm_params` 不会通过该数据源暴露，因为它可能包含提供商 API 密钥。
