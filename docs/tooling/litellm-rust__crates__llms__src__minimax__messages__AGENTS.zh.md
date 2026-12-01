# 规则

- 复用 Anthropic Messages 的塑形（shaping）与推理转换
- 使用 MiniMax 的凭证和端点，并剥离账单系统块（billing system blocks）

# 参考

- Python 对应实现 `litellm/llms/minimax/messages/transformation.py`
- 上游契约 `llms-types/src/providers/minimax/AGENTS.md`
