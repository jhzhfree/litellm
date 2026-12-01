# 规则

- 复用 Anthropic Messages 的塑形、推理转换和 beta 请求头
- 要求提供工作区请求头，并使用 API 密钥或 AWS SigV4
- 将连接相关字段排除在上游请求 body 之外
- 默认丢弃 `context_management`，允许按请求通过 `claude_platform_unsupported_params` 覆盖

# 参考

- Python 对应实现 `litellm/llms/bedrock/claude_platform/messages_transformation.py`
- https://platform.claude.com/docs/en/build-with-claude/claude-platform-on-aws
