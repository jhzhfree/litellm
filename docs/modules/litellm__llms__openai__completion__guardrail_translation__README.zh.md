# OpenAI 文本补全护栏转换处理器

用于处理带有护栏的 OpenAI 文本补全端点（`/v1/completions`）的处理器。

## 概述

此处理器通过以下方式处理文本补全请求：
1. 从请求中提取文本提示
2. 对提示文本应用护栏
3. 用经过护栏处理的提示更新请求
4. 对补全输出文本应用护栏

## 数据格式

### 输入格式

**单个提示：**
```json
{
  "model": "gpt-3.5-turbo-instruct",
  "prompt": "Say this is a test",
  "max_tokens": 7,
  "temperature": 0
}
```

**多个提示（批处理）：**
```json
{
  "model": "gpt-3.5-turbo-instruct",
  "prompt": [
    "Tell me a joke",
    "Write a poem"
  ],
  "max_tokens": 50
}
```

### 输出格式

```json
{
  "id": "cmpl-uqkvlQyYK7bGYrRHQ0eXlWi7",
  "object": "text_completion",
  "created": 1589478378,
  "model": "gpt-3.5-turbo-instruct",
  "choices": [
    {
      "text": "\n\nThis is indeed a test",
      "index": 0,
      "logprobs": null,
      "finish_reason": "length"
    }
  ],
  "usage": {
    "prompt_tokens": 5,
    "completion_tokens": 7,
    "total_tokens": 12
  }
}
```

## 用法

当护栏与文本补全端点一起使用时，该处理器会被自动发现并应用。

### 示例：在文本补全中使用护栏

```bash
curl -X POST 'http://localhost:4000/v1/completions' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer your-api-key' \
-d '{
    "model": "gpt-3.5-turbo-instruct",
    "prompt": "Say this is a test",
    "guardrails": ["content_moderation"],
    "max_tokens": 7
}'
```

护栏将同时应用于以下两处：
- **输入**：发送给 LLM 之前的提示文本
- **输出**：响应中的补全文本

### 示例：在提示和补全中屏蔽 PII

```bash
curl -X POST 'http://localhost:4000/v1/completions' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer your-api-key' \
-d '{
    "model": "gpt-3.5-turbo-instruct",
    "prompt": "My name is John Doe and my email is john@example.com",
    "guardrails": ["mask_pii"],
    "metadata": {
        "guardrails": ["mask_pii"]
    }
}'
```

### 示例：带护栏的批量提示

```bash
curl -X POST 'http://localhost:4000/v1/completions' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer your-api-key' \
-d '{
    "model": "gpt-3.5-turbo-instruct",
    "prompt": [
        "Tell me about AI",
        "What is machine learning?"
    ],
    "guardrails": ["content_filter"],
    "max_tokens": 100
}'
```

## 实现细节

### 输入处理

- **字段**：`prompt`（字符串或字符串列表）
- **处理**：
  - 字符串提示：直接应用护栏
  - 列表提示：对列表中的每个字符串应用护栏
- **结果**：请求中更新后的提示

### 输出处理

- **字段**：`choices[*].text`（字符串）
- **处理**：对每个补全文本应用护栏
- **结果**：响应中更新后的补全文本

### 支持的提示类型

1. **字符串**：以字符串形式提供的单个提示
2. **字符串列表**：用于批量补全的多个提示
3. **列表的列表**：基于词元的提示（原样透传）

## 扩展

重写以下方法以自定义行为：

- `process_input_messages()`：自定义提示的处理方式
- `process_output_response()`：自定义补全文本的处理方式

## 支持的调用类型

- `CallTypes.text_completion` - 同步文本补全
- `CallTypes.atext_completion` - 异步文本补全

## 注意事项

- 该处理器同时处理输入提示和输出补全文本
- 列表提示会逐个处理（列表中的每个字符串）
- 非字符串的提示项（例如词元列表）会原样透传
- 同步和异步调用类型使用同一个处理器
