# litellm_search_tool 数据源

检索有关 AI-SecurityGw 网关上现有搜索工具的信息。

## 用法示例

```hcl
data "litellm_search_tool" "existing" {
  search_tool_id = "123e4567-e89b-12d3-a456-426614174000"
}

output "search_tool_name" {
  value = data.litellm_search_tool.existing.search_tool_name
}
```

## 参数参考

支持以下参数：

* `search_tool_id` - （必需）要检索的搜索工具的唯一标识符。

## 属性参考

除上述所有参数外，还会导出以下属性：

* `search_tool_name` - 搜索工具的名称。
* `search_tool_info` - 以 JSON 对象字符串形式提供的附加元数据（使用 `jsondecode` 解码）。
* `created_at` - 搜索工具创建的时间戳。
* `updated_at` - 搜索工具最后更新的时间戳。

## 安全说明

`litellm_params` 不会通过此数据源暴露，因为它可能包含提供商 API 密钥。
