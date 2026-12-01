# OpenAI 图像生成护栏转换处理器

用于处理带护栏的 OpenAI 图像生成端点的处理器。

## 概览

该处理器通过以下步骤处理图像生成请求：
1. 从请求中提取文本提示词
2. 对提示词文本应用护栏
3. 用经过护栏处理的提示词更新请求

## 数据格式

### 输入格式

```json
{
  "model": "dall-e-3",
  "prompt": "A cute baby sea otter",
  "n": 1,
  "size": "1024x1024",
  "quality": "standard"
}
```

### 输出格式

```json
{
  "created": 1589478378,
  "data": [
    {
      "url": "https://...",
      "revised_prompt": "A cute baby sea otter..."
    }
  ]
}
```

## 用法

当护栏与图像生成端点一起使用时，该处理器会被自动发现并应用。

### 示例：在图像生成中使用护栏

```bash
curl -X POST 'http://localhost:4000/v1/images/generations' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer your-api-key' \
-d '{
    "model": "dall-e-3",
    "prompt": "A cute baby sea otter wearing a hat",
    "guardrails": ["content_moderation"],
    "size": "1024x1024"
}'
```

在图像生成请求发送到提供商之前，护栏将先应用于提示词文本。

### 示例：提示词中的 PII 脱敏

```bash
curl -X POST 'http://localhost:4000/v1/images/generations' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer your-api-key' \
-d '{
    "model": "dall-e-3",
    "prompt": "Generate an image of John Doe at john@example.com",
    "guardrails": ["mask_pii"],
    "metadata": {
        "guardrails": ["mask_pii"]
    }
}'
```

## 实现细节

### 输入处理

- **字段**：`prompt`（字符串）
- **处理**：对提示词文本应用护栏
- **结果**：请求中更新后的提示词

### 输出处理

- **处理**：不适用（图像不包含需要护栏处理的文本）
- **结果**：响应原样返回

## 扩展

覆盖以下方法以自定义行为：

- `process_input_messages()`：自定义提示词的处理方式
- `process_output_response()`：如需要，为图像元数据添加自定义处理

## 支持的调用类型

- `CallTypes.image_generation` - 同步图像生成
- `CallTypes.aimage_generation` - 异步图像生成

## 说明

- 该处理器只处理 `prompt` 参数
- 输出处理是空操作，因为图像不包含文本
- 同步和异步调用类型共用同一个处理器
