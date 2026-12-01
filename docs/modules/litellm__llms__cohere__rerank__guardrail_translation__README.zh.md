# Cohere Rerank 护栏转换处理器

用于处理带有护栏的 rerank 端点（`/v1/rerank`）的处理器。

## 概述

该处理器通过以下方式处理 rerank 请求：
1. 从请求中提取查询文本
2. 对查询应用护栏
3. 使用经过护栏处理的查询更新请求
4. 原样返回输出（排序结果不是文本）

注意：文档不会经过护栏处理，因为它们代表的是被搜索的语料库，而非用户输入。只有查询会经过护栏处理。

## 数据格式

### 输入格式

**使用字符串文档：**
```json
{
  "model": "rerank-english-v3.0",
  "query": "What is the capital of France?",
  "documents": [
    "Paris is the capital of France.",
    "Berlin is the capital of Germany.",
    "Madrid is the capital of Spain."
  ],
  "top_n": 2
}
```

**使用字典文档：**
```json
{
  "model": "rerank-english-v3.0",
  "query": "What is the capital of France?",
  "documents": [
    {"text": "Paris is the capital of France.", "id": "doc1"},
    {"text": "Berlin is the capital of Germany.", "id": "doc2"},
    {"text": "Madrid is the capital of Spain.", "id": "doc3"}
  ],
  "top_n": 2
}
```

### 输出格式

```json
{
  "id": "rerank-abc123",
  "results": [
    {"index": 0, "relevance_score": 0.98},
    {"index": 2, "relevance_score": 0.12}
  ],
  "meta": {
    "billed_units": {"search_units": 1}
  }
}
```

## 用法

当护栏与 rerank 端点一起使用时，该处理器会被自动发现并应用。

### 示例：在 Rerank 中使用护栏

```bash
curl -X POST 'http://localhost:4000/v1/rerank' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer your-api-key' \
-d '{
    "model": "rerank-english-v3.0",
    "query": "What is machine learning?",
    "documents": [
        "Machine learning is a subset of AI.",
        "Deep learning uses neural networks.",
        "Python is a programming language."
    ],
    "guardrails": ["content_filter"],
    "top_n": 2
}'
```

护栏只会应用于查询（而非文档）。

### 示例：查询中的 PII 脱敏

```bash
curl -X POST 'http://localhost:4000/v1/rerank' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer your-api-key' \
-d '{
    "model": "rerank-english-v3.0",
    "query": "Find documents about John Doe from john@example.com",
    "documents": [
        "Document 1 content here.",
        "Document 2 content here.",
        "Document 3 content here."
    ],
    "guardrails": ["mask_pii"],
    "top_n": 3
}'
```

查询将被脱敏为："Find documents about [NAME_REDACTED] from [EMAIL_REDACTED]"

### 示例：混合文档类型

```bash
curl -X POST 'http://localhost:4000/v1/rerank' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer your-api-key' \
-d '{
    "model": "rerank-english-v3.0",
    "query": "Technical documentation",
    "documents": [
        {"text": "This is document 1", "metadata": {"source": "wiki"}},
        {"text": "This is document 2", "metadata": {"source": "docs"}},
        "This is document 3 as a plain string"
    ],
    "guardrails": ["content_moderation"]
}'
```

## 实现细节

### 输入处理

- **查询字段**：`query`（字符串）
  - 处理：对查询文本应用护栏
  - 结果：更新后的查询

- **文档字段**：`documents`（列表）
  - 处理：不处理（被搜索的语料库，而非用户输入）
  - 结果：不变

### 输出处理

- **处理**：不适用（输出包含相关性分数，而非文本）
- **结果**：响应原样返回

## 使用场景

1. **PII 保护**：在重排序之前移除查询中的 PII
2. **内容过滤**：过滤搜索查询中的不当内容
3. **合规**：确保查询满足要求
4. **数据清洗**：在语义搜索操作之前清理查询文本

## 扩展

重写以下方法以自定义行为：

- `process_input_messages()`：自定义查询的处理方式
- `process_output_response()`：目前为空操作，但如有需要可以重写

## 支持的调用类型

- `CallTypes.rerank`——同步 rerank
- `CallTypes.arerank`——异步 rerank

## 注意事项

- 只有查询会经过护栏处理
- 文档不进行处理（它们代表语料库，而非用户输入）
- 输出处理是空操作，因为排序结果不包含文本
- 同步和异步调用类型使用相同的处理器
- 适用于所有 rerank 提供商（Cohere、Together AI 等）

## 常见模式

### 搜索中的 PII 脱敏

```python
import litellm

response = litellm.rerank(
    model="rerank-english-v3.0",
    query="Find info about john@example.com",
    documents=[
        "Document 1 content.",
        "Document 2 content.",
        "Document 3 content."
    ],
    guardrails=["mask_pii"],
    top_n=2
)

# Query will have PII masked
# query becomes: "Find info about [EMAIL_REDACTED]"
print(response.results)
```

### 内容过滤

```python
import litellm

response = litellm.rerank(
    model="rerank-english-v3.0",
    query="Search query here",
    documents=[
        {"text": "Document 1 content", "id": "doc1"},
        {"text": "Document 2 content", "id": "doc2"},
    ],
    guardrails=["content_filter"],
)
```

### 带护栏的异步 Rerank

```python
import litellm
import asyncio

async def rerank_with_guardrails():
    response = await litellm.arerank(
        model="rerank-english-v3.0",
        query="Technical query",
        documents=["Doc 1", "Doc 2", "Doc 3"],
        guardrails=["sanitize"],
        top_n=2
    )
    return response

result = asyncio.run(rerank_with_guardrails())
```
