# 规则

- Bedrock 上的 Claude InvokeModel：复用 `anthropic/messages` 的塑形（shaping），将模型移入 URL，并解码 AWS 事件流
- 响应中的调用指标（invocation metrics）在此处映射到 Messages 的用量（usage）

# 参考

- https://docs.aws.amazon.com/bedrock/latest/userguide/model-parameters-anthropic-claude-messages.html
