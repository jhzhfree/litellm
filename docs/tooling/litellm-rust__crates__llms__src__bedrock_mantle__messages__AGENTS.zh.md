# 规则

- 复用 Anthropic Messages 的形状和推理转换
- Mantle Messages 端点使用 bearer 凭据或 AWS SigV4
- 使用 Mantle beta 策略过滤并重命名调用方的 beta

# 参考资料

- Python 对应实现 `litellm/llms/bedrock/messages/mantle_transformation.py`
- https://docs.aws.amazon.com/bedrock/latest/userguide/inference-messages-api.html
