# OpenAI Responses API 护栏转换处理器

本模块为 OpenAI Responses API 格式提供护栏转换支持。

## 概览

`OpenAIResponsesHandler` 类负责处理 Responses API 输入和输出的护栏操作转换。它遵循与 Chat Completions 处理器相同的模式，但针对 Responses API 的特定数据结构进行了适配。

## Responses API 格式

### 输入格式
Responses API 接受两种输入格式：

1. **字符串输入**：简单的文本字符串
   ```python
   {"input": "Hello world", "model": "gpt-4"}
   ```

2. **列表输入**：消息对象数组（ResponseInputParam）
   ```python
   {
       "input": [
           {
               "role": "user",
               "content": "Hello",  # Can be string or list of content items
               "type": "message"
           }
       ],
       "model": "gpt-4"
   }
   ```

### 输出格式
Responses API 返回一个 `ResponsesAPIResponse` 对象，包含：

```python
{
    "id": "resp_123",
    "output": [
        {
            "type": "message",
            "id": "msg_123",
            "status": "completed",
            "role": "assistant",
            "content": [
                {
                    "type": "output_text",
                    "text": "Assistant response",
                    "annotations": []
                }
            ]
        }
    ]
}
```

## 用法

该处理器会被自动发现并注册到 `CallTypes.responses` 和 `CallTypes.aresponses`。

### 示例

```python
from litellm.llms import get_guardrail_translation_mapping
from litellm.types.utils import CallTypes

# Get the handler
handler_class = get_guardrail_translation_mapping(CallTypes.responses)
handler = handler_class()

# Process input
data = {"input": "User message", "model": "gpt-4"}
processed_data = await handler.process_input_messages(data, guardrail_instance)

# Process output
response = await litellm.aresponses(**processed_data)
processed_response = await handler.process_output_response(response, guardrail_instance)
```

## 关键方法

### `process_input_messages(data, guardrail_to_apply)`
通过以下方式处理输入数据：
1. 同时处理字符串和列表输入格式
2. 从消息中提取文本内容
3. 并行对文本内容应用护栏
4. 将护栏响应映射回原始结构

### `process_output_response(response, guardrail_to_apply)`
通过以下方式处理输出响应：
1. 从输出项的内容中提取文本
2. 并行对所有文本内容应用护栏
3. 用经过护栏处理的内容替换原始文本

## 扩展处理器

可以通过覆盖以下方法来自定义处理器：

- `_extract_input_text_and_create_tasks()`：自定义输入文本提取逻辑
- `_apply_guardrail_responses_to_input()`：自定义护栏响应如何应用到输入
- `_extract_output_text_and_create_tasks()`：自定义输出文本提取逻辑
- `_apply_guardrail_responses_to_output()`：自定义护栏响应如何应用到输出
- `_has_text_content()`：自定义文本内容检测

## 测试

`tests/llm_translation/test_openai_responses_guardrail_handler.py` 中提供了全面的测试：

```bash
pytest tests/llm_translation/test_openai_responses_guardrail_handler.py -v
```

## 实现细节

- **并行处理**：所有文本内容使用 `asyncio.gather()` 并行处理
- **映射跟踪**：使用元组跟踪每个文本片段的位置，以便准确替换
- **类型安全**：同时处理 Pydantic 对象和字典表示
- **多模态支持**：正确处理混合了文本和其他媒体类型的内容
