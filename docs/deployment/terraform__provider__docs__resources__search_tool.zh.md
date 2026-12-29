# litellm_search_tool 资源

管理 AI-SecurityGw 代理上的搜索工具配置。搜索工具将代理的 `/search` 端点连接到外部搜索提供商，例如 Tavily、Perplexity 或 Exa。

## 用法示例

```hcl
resource "litellm_search_tool" "tavily" {
  search_tool_name = "tavily-search"

  litellm_params = jsonencode({
    search_provider = "tavily"
    api_key         = var.tavily_api_key
  })

  search_tool_info = jsonencode({
    description = "Tavily web search"
  })
}
```

## 参数参考

支持以下参数：

* `search_tool_name`——（必需）搜索工具的名称。
* `litellm_params`——（必需，敏感）以 JSON 对象字符串形式表示的搜索工具参数（使用 `jsonencode`）。必须包含 `search_provider`，通常还需要 `api_key`；也可以携带 `api_base`、`timeout`、`max_retries` 及其他提供商选项。API 只返回脱敏后的值，因此该参数绝不回读；配置的值即为权威值。
* `search_tool_info`——（可选）以 JSON 对象字符串形式表示的附加元数据，例如 `description`。

## 属性参考

除上述所有参数外，还会导出以下属性：

* `id`——AI-SecurityGw 分配的搜索工具 ID。
* `created_at`——搜索工具的创建时间戳。
* `updated_at`——搜索工具上次更新的时间戳。

## 导入

搜索工具可以使用搜索工具 ID 导入：

```shell
terraform import litellm_search_tool.example <search_tool_id>
```

注意：`litellm_params` 无法在导入时恢复，因为 API 只返回脱敏后的值；导入后请重新 apply 以设置它。
