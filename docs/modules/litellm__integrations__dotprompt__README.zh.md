# LiteLLM Dotprompt 管理器

一个面向 LiteLLM 的强大提示词管理系统，支持 [Google 的 Dotprompt 规范](https://google.github.io/dotprompt/getting-started/)。它让你可以用组织良好的 `.prompt` 文件来管理 AI 提示词，这些文件支持 YAML front matter、Handlebars 模板，并与 LiteLLM 的补全 API 完全集成。

## 功能特性

- **📁 基于文件的提示词管理**：在 `.prompt` 文件中组织提示词
- **🎯 YAML front matter**：在文件头部定义模型、参数和 schema
- **🔧 Handlebars 模板**：使用 `{{variable}}` 语法，后端为 Jinja2
- **✅ 输入校验**：依据定义的 schema 自动校验
- **🔗 LiteLLM 集成**：与 `litellm.completion()` 无缝协作
- **💬 智能消息解析**：将提示词转换为规范的聊天消息
- **⚙️ 参数提取**：自动应用提示词中的模型设置

## 快速开始

### 1. 创建 `.prompt` 文件

创建一个名为 `chat_assistant.prompt` 的文件：

```yaml
---
model: gpt-4
temperature: 0.7
max_tokens: 150
input:
  schema:
    user_message: string
    system_context?: string
---

{% if system_context %}System: {{system_context}}

{% endif %}User: {{user_message}}
```

### 2. 与 LiteLLM 一起使用

```python
import litellm

litellm.set_global_prompt_directory("path/to/your/prompts")

# Use with completion - the model prefix 'dotprompt/' tells LiteLLM to use prompt management
response = litellm.completion(
    model="dotprompt/gpt-4",  # The actual model comes from the .prompt file
    prompt_id="chat_assistant",
    prompt_variables={
        "user_message": "What is machine learning?",
        "system_context": "You are a helpful AI tutor."
    },
    # Any additional messages will be appended after the prompt
    messages=[{"role": "user", "content": "Please explain it simply."}]
)

print(response.choices[0].message.content)
```

## 提示词文件格式

### 基本结构

```yaml
---
# Model configuration
model: gpt-4
temperature: 0.7
max_tokens: 500

# Input schema (optional)
input:
  schema:
    name: string
    age: integer
    preferences?: array
---

# Template content using Handlebars syntax
Hello {{name}}!

{% if age >= 18 %}
You're an adult, so here are some mature recommendations:
{% else %}
Here are some age-appropriate suggestions:
{% endif %}

{% for pref in preferences %}
- Based on your interest in {{pref}}, I recommend...
{% endfor %}
```

### 支持的 Front Matter 字段

- **`model`**：要使用的 LLM 模型（例如 `gpt-4`、`claude-3-sonnet`）
- **`input.schema`**：定义期望的输入变量及其类型
- **`output.format`**：期望的输出格式（`json`、`text` 等）
- **`output.schema`**：期望输出的结构

### 其他参数

- **`temperature`**：模型温度（0.0 到 1.0）
- **`max_tokens`**：要生成的最大词元数
- **`top_p`**：核采样参数（0.0 到 1.0）
- **`frequency_penalty`**：频率惩罚（0.0 到 1.0）
- **`presence_penalty`**：存在惩罚（0.0 到 1.0）
- 任何其他与模型或 schema 无关的参数都将被视为模型的可选参数。

### 输入 Schema 类型

- `string` 或 `str`：文本值
- `integer` 或 `int`：整数
- `float`：小数
- `boolean` 或 `bool`：真/假值
- `array` 或 `list`：值列表
- `object` 或 `dict`：键值对象

对可选字段使用 `?` 后缀：`name?: string`

## 消息格式转换

Dotprompt 管理器会智能地将渲染后的提示词转换为规范的聊天消息：

### 纯文本 → 用户消息

```yaml
---
model: gpt-4
---
Tell me about {{topic}}.
```
转换为：`[{"role": "user", "content": "Tell me about AI."}]`

### 基于角色的格式 → 多条消息

```yaml
---
model: gpt-4
---
System: You are a {{role}}.

User: {{question}}
```

转换为：
```python
[
    {"role": "system", "content": "You are a helpful assistant."},
    {"role": "user", "content": "What is AI?"}
]
```

## 提示词示例

### 数据提取

```yaml
# extract_info.prompt
---
model: gemini/gemini-1.5-pro
input:
  schema:
    text: string
output:
  format: json
  schema:
    title?: string
    summary: string
    tags: array
---

Extract the requested information from the given text. Return JSON format.

Text: {{text}}
```

### 代码助手

```yaml
# code_helper.prompt
---
model: claude-3-5-sonnet-20241022
temperature: 0.2
max_tokens: 2000
input:
  schema:
    language: string
    task: string
    code?: string
---

You are an expert {{language}} programmer.

Task: {{task}}

{% if code %}
Current code:
```{{language}}
{{code}}
```
{% endif %}

Please provide a complete, well-documented solution.
```

### 多轮对话

```yaml
# conversation.prompt
---
model: gpt-4
temperature: 0.8
input:
  schema:
    personality: string
    context: string
---

System: You are a {{personality}}. {{context}}

User: Let's start our conversation.
```

## API 参考

### PromptManager

管理 `.prompt` 文件的核心类。

#### 方法

- **`__init__(prompt_directory: str)`**：用目录路径初始化
- **`render(prompt_id: str, variables: dict) -> str`**：用变量渲染提示词
- **`list_prompts() -> List[str]`**：获取所有可用的提示词 ID
- **`get_prompt(prompt_id: str) -> PromptTemplate`**：获取提示词模板对象
- **`get_prompt_metadata(prompt_id: str) -> dict`**：获取提示词元数据
- **`reload_prompts() -> None`**：从目录重新加载所有提示词
- **`add_prompt(prompt_id: str, content: str, metadata: dict)`**：以编程方式添加提示词

### DotpromptManager

扩展 `PromptManagementBase` 的 LiteLLM 集成类。

#### 方法

- **`__init__(prompt_directory: str)`**：用目录路径初始化
- **`should_run_prompt_management(prompt_id: str, params: dict) -> bool`**：检查提示词是否存在
- **`set_prompt_directory(directory: str)`**：更改提示词目录
- **`reload_prompts()`**：从目录重新加载提示词

### PromptTemplate

表示单个带元数据的提示词。

#### 属性

- **`content: str`**：提示词模板内容
- **`metadata: dict`**：来自 front matter 的完整元数据
- **`model: str`**：指定的模型名称
- **`temperature: float`**：模型温度
- **`max_tokens: int`**：词元上限
- **`input_schema: dict`**：输入校验 schema
- **`output_format: str`**：期望的输出格式
- **`output_schema: dict`**：输出结构 schema

## 最佳实践

1. **按用途组织**：将相关提示词分组到子目录中
2. **使用描述性名称**：`extract_user_info.prompt` 优于 `prompt1.prompt`
3. **定义 schema**：始终指定输入 schema 以便校验
4. **版本控制**：将 `.prompt` 文件存入 git 以跟踪变更
5. **测试提示词**：使用测试框架验证提示词行为
6. **保持模板专注**：一个提示词只做好一件事
7. **使用 includes**：将复杂提示词拆分为可复用组件

## 故障排除

### 常见问题

**找不到提示词**：确保 `.prompt` 文件存在且扩展名正确
```python
# Check available prompts
from litellm.integrations.dotprompt import get_dotprompt_manager
manager = get_dotprompt_manager()
print(manager.prompt_manager.list_prompts())
```

**模板错误**：检查 Handlebars 语法和变量名
```python
# Test rendering directly
manager.prompt_manager.render("my_prompt", {"test": "value"})
```

**模型不工作**：检查 front matter 中的模型名是否正确
```python
# Check prompt metadata
metadata = manager.prompt_manager.get_prompt_metadata("my_prompt")
print(metadata)
```

### 校验错误

输入校验失败会显示有用的错误信息：
```
ValueError: Invalid type for field 'age': expected int, got str
```

请确保你的变量与定义的 schema 类型相匹配。

## 贡献

LiteLLM Dotprompt 管理器遵循 [Dotprompt 规范](https://google.github.io/dotprompt/) 以实现最大兼容性。贡献时：

1. 确保与现有 `.prompt` 文件兼容
2. 为新功能添加测试
3. 更新文档
4. 遵循现有代码风格

## 许可证

本提示词管理系统是 LiteLLM 的一部分，遵循相同的许可条款。
