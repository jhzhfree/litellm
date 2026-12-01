# `litellm.batch_completion`、`litellm.batch_completion_models`、`litellm.batch_completion_models_all_responses` 的实现

文档：https://docs.litellm.ai/docs/completion/batching


LiteLLM Python SDK 允许你：

1. `litellm.batch_completion` 针对给定模型批量调用 `litellm.completion` 函数。
2. `litellm.batch_completion_models` 并发向多个语言模型发送请求，并在其中一个模型响应时立即返回响应。
3. `litellm.batch_completion_models_all_responses` 并发向多个语言模型发送请求，并返回所有响应模型的响应列表。
