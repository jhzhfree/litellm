# rules

- 将 OpenAI Responses 有效载荷发送到 `/api/v1/responses`，并转发 OpenAI SSE 事件
- 使用来自 `OPENROUTER_API_KEY` 的 bearer 词元进行身份验证，若不存在则回退到 `OR_API_KEY`
- 只有 `OPENROUTER_API_BASE` 会覆盖默认基础地址，OpenAI 的基础地址变量不会
- 不提供原生 WebSocket 模式

# references

- https://openrouter.ai/docs/api_reference/responses/overview
