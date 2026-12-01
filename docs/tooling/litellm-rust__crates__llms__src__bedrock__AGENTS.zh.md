# 规则

- 拥有 Bedrock 全局策略：区域解析、运行时端点模板，以及通过 `litellm-auth-aws` 进行的 SigV4 或 bearer 令牌认证
- Bedrock 各格式共享的路径和线上类型来自 `litellm_llms_types::providers::bedrock`

# 参考

- https://docs.aws.amazon.com/general/latest/gr/bedrock.html
- https://docs.aws.amazon.com/bedrock/latest/userguide/api-keys.html
