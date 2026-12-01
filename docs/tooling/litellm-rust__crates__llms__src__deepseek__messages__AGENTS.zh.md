# 规则

- DeepSeek 的 Anthropic 兼容宿主：复用 `anthropic/messages` 的塑形方式，使用 `x-api-key` 认证
- 去掉显式的 `type: custom` 工具判别字段和 Claude Code 计费系统块，因为 DeepSeek 会拒绝它们
- 在追加 `/anthropic/v1/messages` 之前，剥去配置的基础 URL 上 OpenAI 风格的后缀

# 参考

- https://api-docs.deepseek.com/guides/anthropic_api
