# LiteLLM Google GenAI 接口

以原生 Google 接口格式与 Google GenAI 功能交互的接口。

## 概述

本模块提供对 Google 生成式 AI API 的原生接口，使您能够在同步和异步上下文中，以流式和非流式两种模式使用 Google 的内容生成能力。

## 可用函数

### 非流式函数

- `generate_content()`——同步内容生成
- `agenerate_content()`——异步内容生成

### 流式函数

- `generate_content_stream()`——同步流式内容生成
- `agenerate_content_stream()`——异步流式内容生成

## 用法示例

### 基本非流式用法

```python
from litellm.google_genai import generate_content, agenerate_content
from google.genai.types import ContentDict, PartDict

# Synchronous usage
contents = ContentDict(
    parts=[
        PartDict(text="Hello, can you tell me a short joke?")
    ],
)

response = generate_content(
    contents=contents,
    model="gemini-pro",  # or your preferred model
    # Add other model-specific parameters as needed
)

print(response)
```

### 异步非流式用法

```python
import asyncio
from litellm.google_genai import agenerate_content
from google.genai.types import ContentDict, PartDict

async def main():
    contents = ContentDict(
        parts=[
            PartDict(text="Hello, can you tell me a short joke?")
        ],
    )

    response = await agenerate_content(
        contents=contents,
        model="gemini-pro",
        # Add other model-specific parameters as needed
    )

    print(response)

# Run the async function
asyncio.run(main())
```

### 流式用法

```python
from litellm.google_genai import generate_content_stream
from google.genai.types import ContentDict, PartDict

# Synchronous streaming
contents = ContentDict(
    parts=[
        PartDict(text="Tell me a story about space exploration")
    ],
)

for chunk in generate_content_stream(
    contents=contents,
    model="gemini-pro",
):
    print(f"Chunk: {chunk}")
```

### 异步流式用法

```python
import asyncio
from litellm.google_genai import agenerate_content_stream
from google.genai.types import ContentDict, PartDict

async def main():
    contents = ContentDict(
        parts=[
            PartDict(text="Tell me a story about space exploration")
        ],
    )

    async for chunk in agenerate_content_stream(
        contents=contents,
        model="gemini-pro",
    ):
        print(f"Async chunk: {chunk}")

asyncio.run(main())
```


## 测试

本模块包含全面的测试，覆盖：
- 同步和异步非流式请求
- 同步和异步流式请求
- 响应验证
- 错误处理场景

有关测试实现示例，请参阅 `tests/unified_google_tests/base_google_test.py`。
