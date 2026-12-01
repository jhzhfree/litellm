# tests/integration/translation

共享假提供商上的精确转换用例。此处的 `README.md` 包含用例字段、部署和捕获步骤

## 模板

复用 `<endpoint>/templates.py` 中的客户端请求和预期响应，以及 `templates/<provider>.py` 中上游端点的请求和响应。模型用例通过字典解包和显式的模型特定覆盖来绑定这些模板。模板省略 `model`。保持捕获值完全一致，替换嵌套值而不是修改它们，绝不要调用生产转换器来构建预期。原生透传字段可以共享字面量数据。Sonnet 5.5 试点在 Chat Completions、Messages 和 Responses 中演示了这一点，并包含缓存命中响应变体

## 命名

每个模型在 `translation/<endpoint>/bases/<provider>.py` 中获得一个完整的基准 `TranslationTestCase`，按其部署命名为 `<MODEL>_TEST_CASE`（`anthropic/claude-sonnet-4-6` 对应 `CLAUDE_SONNET_4_6_TEST_CASE`）。特性用例为 `<MODEL>_<SCENARIO>_TEST_CASE`。以基准用例自身的名称导入，不要别名为 `BASE`，这样每个用例都能显示它源自哪个模型

```python
from integration.translation.messages.bases.anthropic import CLAUDE_SONNET_4_6_TEST_CASE

CLAUDE_SONNET_4_6_THINKING_BUDGET_TEST_CASE: Final = replace(
    CLAUDE_SONNET_4_6_TEST_CASE,
    scenario="thinking_budget",
    litellm_request={**CLAUDE_SONNET_4_6_TEST_CASE.litellm_request, "max_tokens": 2048, "thinking": ...},
    ...
)
```
