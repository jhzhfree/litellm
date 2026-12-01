# Interactions API 类型

本目录包含 Google Interactions API 的类型定义。

## 生成的类型

`generated.py` 文件由官方 OpenAPI 规范自动生成：
https://ai.google.dev/static/api/interactions.openapi.json

### 如何重新生成

`tests/unit/interactions/test_openapi_compliance.py` 中的一致性测试读取 `tests/unit/interactions/interactions.openapi.json` 处的快照，因此 PR 永远不依赖 Google 的实时规范。定时运行的 `interactions-spec-canary` 工作流每天用实时规范运行一次这些测试（`--interactions-spec-url`），运行变红时会提交问题 “Interactions spec canary is red”，并在再次变绿时关闭它。运行变红意味着规范发生了变化，这些类型不再覆盖它

当变红的运行只指出一个新的状态时，小修复是手工编辑，把该成员添加到失败 schema 的模型所携带的枚举中，就像 #34135 中添加 `queued` 那样。当规范变化不止于此，请刷新快照并从它重新生成类型：

```bash
curl -fsSL https://ai.google.dev/static/api/interactions.openapi.json \
    -o tests/unit/interactions/interactions.openapi.json
uv tool run --from datamodel-code-generator==0.66.0 datamodel-codegen \
    --input tests/unit/interactions/interactions.openapi.json \
    --input-file-type openapi \
    --output litellm/types/interactions/generated.py \
    --output-model-type pydantic_v2.BaseModel \
    --target-python-version 3.10 \
    --base-class litellm.types.llms.base.LiteLLMBaseModel
```

固定的版本与 `scripts/generate_trace_types.py` 使用的 `datamodel-code-generator` 版本相同。生成器按出现顺序命名内联枚举（`Status`、`Status1`、`Status2` ...），因此重新生成可能会重命名它们。一致性测试通过模型的 `status` 字段解析每个状态枚举，但 `tests/unit/interactions/test_background_cost_polling.py` 和 `tests/unit/proxy/hooks/test_proxy_track_cost_callback.py` 按名称导入 `Status1`，需要改成新名称；`litellm/types/interactions/__init__.py` 将交互状态枚举导出为 `InteractionStatus`，它必须指向重新生成后的 `Interaction.status` 所携带的枚举（有一项一致性测试会检查它们的成员是否匹配）。自 2025-12-16 生成以来，规范增长了很多（agents、triggers、credentials、environments），因此今天的重新生成是一次需要评审的变更，而不只是一次刷新

然后在生成文件的末尾添加 LiteLLM 特有的类型：
- `InteractionsAPIResponse`
- `InteractionsAPIStreamingResponse`
- `DeleteInteractionResult`
- `CancelInteractionResult`

### 关键类型

**请求类型：**
- `CreateModelInteractionParams` - 用于模型交互
- `CreateAgentInteractionParams` - 用于代理交互

**内容类型：**
- `Content` - 所有内容类型的联合（文本、图片、音频等）
- `TextContent` - 带有 `type: "text"` 的文本内容
- `Turn` - 多轮对话中的一轮，带有 `role` 和 `content`

**工具类型：**
- `Tool` - 所有工具类型的联合
- `Function` - 函数工具声明

**响应类型：**
- `InteractionsAPIResponse` - LiteLLM 响应包装器
- `InteractionsAPIStreamingResponse` - 流式响应块
