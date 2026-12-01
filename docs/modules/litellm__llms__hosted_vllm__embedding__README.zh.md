`hosted_vllm` embedding 无需转换。

VLLM 是 OpenAI `embedding` 端点的超集。

## `encoding_format`

对于 OpenAI 兼容的 embedding 调用（包括 `openai/...` 且自定义 `api_base` 指向 vLLM 的情况），当请求未设置 `encoding_format` 时，LiteLLM 会解析它。`hosted_vllm/...` 模型使用一个独立的处理器，绝不会自行添加该字段，因此此解析仅适用于 `openai/...` 风格的路由：

1. embedding 调用上的显式值（`encoding_format=...`）。
2. 模型配置（网关 `model_list` 条目上的 `litellm_params.encoding_format`）。
3. 环境变量 `LITELLM_DEFAULT_EMBEDDING_ENCODING_FORMAT`（例如在 `.env` 或容器环境中）。

如果以上都未设置，或者最终生效的值是字面字符串 `none`，则该字段会完全从上游请求中省略（LiteLLM 也会绕过 OpenAI SDK 自身的 base64 默认值），因此拒绝 `encoding_format` 的 OpenAI 兼容服务器仍能正常工作。

要传递提供商专属参数，请参阅[提供商专属参数](https://docs.litellm.ai/docs/completion/provider_specific_params)。
