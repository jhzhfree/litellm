# LiteLLM 技能（Skills）—— 基于数据库的技能存储

本模块提供基于数据库的技能存储，作为 Anthropic 基于云的 Skills API 的替代方案。它通过将技能存储在本地并转换为工具 + 系统提示词注入，支持与**任意 LLM 提供商**（Bedrock、OpenAI、Azure 等）一起使用技能。

## 架构

```mermaid
flowchart TB
    subgraph "Skill Creation"
        A[User creates skill with ZIP file] --> B{custom_llm_provider?}
        B -->|anthropic| C[Forward to Anthropic API]
        B -->|litellm_proxy| D[Store in LiteLLM Database]

        D --> E[Extract & store:<br/>- display_title<br/>- description<br/>- instructions<br/>- file_content ZIP]
    end

    subgraph "Skill Usage in Messages API"
        F[Request with container.skills] --> G[SkillsInjectionHook]
        G --> H{skill_id prefix?}

        H -->|"litellm_skill_abc"| I[Fetch from LiteLLM DB]
        H -->|"skill_xyz" no prefix| J[Pass to Anthropic as native skill]

        I --> K{Model provider?}
        K -->|Anthropic API| L[Convert to tools]
        K -->|Bedrock/OpenAI/etc| M[Convert to tools +<br/>Inject SKILL.md into system prompt]

        J --> N[Keep in container.skills]
    end

    subgraph "Skill Resolution for Non-Anthropic"
        M --> O[Extract SKILL.md from ZIP]
        O --> P[Add to system prompt:<br/># Available Skills<br/>## Skill: My Skill<br/>SKILL.md content...]
        P --> Q[Create OpenAI-style tool:<br/>type: function<br/>name: skill_id<br/>description: instructions]
        Q --> R[Send to LLM Provider]
    end
```

## 自动代码执行

对于包含可执行代码（Python 文件）的技能，LiteLLM 会自动处理：

1. **调用前钩子**（`async_pre_call_hook`）：添加 `litellm_code_execution` 工具，注入 SKILL.md 内容
2. **调用后钩子**（`async_post_call_success_deployment_hook`）：检测工具调用，在 Docker 沙箱中执行代码，继续循环
3. **返回文件**：生成的文件（GIF、图像等）直接随响应返回

```mermaid
sequenceDiagram
    participant User
    participant LiteLLM as LiteLLM SDK
    participant PreHook as async_pre_call_hook
    participant LLM as LLM Provider
    participant PostHook as async_post_call_success_deployment_hook
    participant Sandbox as Docker Sandbox

    User->>LiteLLM: litellm.acompletion(model, messages, container={skills: [...]})

    Note over LiteLLM,PreHook: PRE-CALL HOOK
    LiteLLM->>PreHook: Intercept request
    PreHook->>PreHook: Fetch skill from DB (litellm_skill_id)
    PreHook->>PreHook: Extract SKILL.md from ZIP
    PreHook->>PreHook: Inject SKILL.md into system prompt
    PreHook->>PreHook: Add litellm_code_execution tool
    PreHook->>PreHook: Store skill files in metadata
    PreHook-->>LiteLLM: Modified request

    LiteLLM->>LLM: Forward to provider (OpenAI/Bedrock/etc)
    LLM-->>LiteLLM: Response with tool_calls

    Note over LiteLLM,PostHook: POST-CALL HOOK (Agentic Loop)
    LiteLLM->>PostHook: Check response

    loop Until no more tool calls
        PostHook->>PostHook: Check for litellm_code_execution tool call
        alt Has code execution tool call
            PostHook->>Sandbox: Execute Python code
            Sandbox->>Sandbox: Copy skill files to /sandbox
            Sandbox->>Sandbox: Install requirements.txt
            Sandbox->>Sandbox: Run code
            Sandbox-->>PostHook: Result + generated files
            PostHook->>PostHook: Add tool result to messages
            PostHook->>LLM: Make another LLM call
            LLM-->>PostHook: New response
        else No code execution
            PostHook->>PostHook: Break loop
        end
    end

    PostHook->>PostHook: Attach files to response._litellm_generated_files
    PostHook-->>LiteLLM: Modified response with files
    LiteLLM-->>User: Final response with generated files
```

```python
import litellm
from litellm.proxy.hooks.litellm_skills import SkillsInjectionHook

# Register the hook (done once at startup)
hook = SkillsInjectionHook()
litellm.callbacks.append(hook)

# ONE request - LiteLLM handles everything automatically
# The container parameter triggers the SkillsInjectionHook
response = await litellm.acompletion(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "Create a bouncing ball GIF"}],
    container={
        "skills": [{"type": "custom", "skill_id": "litellm_skill_abc123"}]
    },
)

# Files are attached directly to response
generated_files = response._litellm_generated_files
for f in generated_files:
    print(f"Generated: {f['name']} ({f['size']} bytes)")
    # f['content_base64'] contains the file data
```

这模仿了 Anthropic 的行为 —— 无需手动编写智能体循环！

### 工作原理

`SkillsInjectionHook` 使用两个钩子：

1. **`async_pre_call_hook`**（仅代理）：在 LLM 调用之前转换请求
   - 从数据库获取技能
   - 将 SKILL.md 注入系统提示词
   - 添加 `litellm_code_execution` 工具
   - 在 metadata 中设置 `_litellm_code_execution_enabled=True`

2. **`async_post_call_success_deployment_hook`**（SDK + 代理）：在 LLM 响应之后调用
   - 检查响应是否包含 `litellm_code_execution` 工具调用
   - 在 Docker 沙箱中执行代码
   - 将结果添加到消息中，再次调用 LLM
   - 重复直到模型给出最终响应
   - 将生成的文件附加到 `response._litellm_generated_files`

## 文件结构

```
litellm/llms/litellm_proxy/skills/
├── __init__.py           # Exports all skill components
├── handler.py            # LiteLLMSkillsHandler - database CRUD operations (Prisma)
├── transformation.py     # LiteLLMSkillsTransformationHandler - SDK transformation layer
├── prompt_injection.py   # SkillPromptInjectionHandler - SKILL.md extraction and injection
├── sandbox_executor.py   # SkillsSandboxExecutor - Docker sandbox code execution
├── code_execution.py     # CodeExecutionHandler - automatic agentic loop
└── README.md             # This file

litellm/proxy/hooks/litellm_skills/
├── __init__.py           # Re-exports from SDK + SkillsInjectionHook
└── main.py               # SkillsInjectionHook - CustomLogger hook for proxy
```

## 组件

### 1. `handler.py` - LiteLLMSkillsHandler

技能的数据库 CRUD 操作：

```python
from litellm.llms.litellm_proxy.skills import LiteLLMSkillsHandler

# Create skill
skill = await LiteLLMSkillsHandler.create_skill(
    data=NewSkillRequest(
        display_title="My Skill",
        description="A helpful skill",
        instructions="Use this skill when...",
        file_content=zip_bytes,  # ZIP file content
        file_name="my-skill.zip",
        file_type="application/zip",
    ),
    user_id="user_123"
)

# List skills
skills = await LiteLLMSkillsHandler.list_skills(limit=10, offset=0)

# Get skill
skill = await LiteLLMSkillsHandler.get_skill(skill_id="skill_abc123")

# Delete skill
await LiteLLMSkillsHandler.delete_skill(skill_id="skill_abc123")
```

### 2. `transformation.py` - LiteLLMSkillsTransformationHandler

封装 handler 操作的 SDK 级转换层：

```python
from litellm.llms.litellm_proxy.skills import LiteLLMSkillsTransformationHandler

handler = LiteLLMSkillsTransformationHandler()

# Async create
skill = await handler.create_skill_handler(
    display_title="My Skill",
    files=[zip_file],
    _is_async=True
)
```

## 技能 ZIP 格式

技能必须打包为包含 `SKILL.md` 文件的 ZIP 文件：

```
my-skill.zip
└── my-skill/
    └── SKILL.md
```

### SKILL.md 格式

```markdown
---
name: my-skill
description: A brief description of what this skill does
---

# My Skill

Detailed instructions for the LLM on how to use this skill.

## Usage

When the user asks about X, use this skill to...

## Examples

- Example 1: ...
- Example 2: ...
```

## SDK 用法

### 在 LiteLLM 数据库中创建技能

```python
import litellm

# Create skill stored in LiteLLM DB
skill = litellm.create_skill(
    display_title="Data Analysis Skill",
    files=[open("data-analysis.zip", "rb")],
    custom_llm_provider="litellm_proxy",  # Store in LiteLLM DB
)

print(f"Created skill: {skill.id}")  # skill_abc123
```

### 与任意提供商一起使用技能

```python
import litellm

# Use LiteLLM-stored skill with Bedrock
response = litellm.completion(
    model="bedrock/anthropic.claude-3-sonnet-20240229-v1:0",
    messages=[{"role": "user", "content": "Analyze this data..."}],
    container={
        "skills": [
            {"type": "custom", "skill_id": "litellm_skill_abc123"}  # litellm_skill_ prefix
        ]
    }
)
```

## 技能解析的工作原理

### 第 1 步：带技能的请求

```python
{
    "model": "bedrock/claude-3-sonnet",
    "messages": [{"role": "user", "content": "Help me analyze data"}],
    "container": {
        "skills": [
            {"type": "custom", "skill_id": "litellm_skill_abc123"}
        ]
    }
}
```

### 第 2 步：SkillsInjectionHook 处理

钩子（`litellm/proxy/hooks/litellm_skills/main.py`）拦截请求：

1. **检测 `litellm_skill_` 前缀** → 从数据库获取技能
2. **检查模型提供商** → Bedrock 不是 Anthropic
3. 从存储的 ZIP 文件中**提取 SKILL.md**
4. **将技能转换为工具** + **将内容注入系统提示词**

### 第 3 步：转换后的请求

```python
{
    "model": "bedrock/claude-3-sonnet",
    "messages": [
        {
            "role": "system",
            "content": """
---

# Available Skills

## Skill: Data Analysis Skill

# Data Analysis Skill

This skill helps with data analysis tasks...

## Usage
When the user asks about data analysis...
"""
        },
        {"role": "user", "content": "Help me analyze data"}
    ],
    "tools": [
        {
            "type": "function",
            "function": {
                "name": "skill_abc123",
                "description": "This skill helps with data analysis tasks...",
                "parameters": {"type": "object", "properties": {}, "required": []}
            }
        }
    ]
    # container is removed for non-Anthropic providers
}
```

## 数据库模式

技能存储在 `LiteLLM_SkillsTable` 中：

```prisma
model LiteLLM_SkillsTable {
  skill_id       String   @id @default(uuid())
  display_title  String?
  description    String?
  instructions   String?
  source         String   @default("custom")
  latest_version String?
  metadata       Json?    @default("{}")
  file_content   Bytes?   // ZIP file binary content
  file_name      String?  // Original filename
  file_type      String?  // MIME type
  created_at     DateTime @default(now())
  created_by     String?
  updated_at     DateTime @default(now()) @updatedAt
  updated_by     String?
}
```

## 路由汇总

| 场景 | custom_llm_provider | skill_id 格式 | 行为 |
|----------|---------------------|-----------------|----------|
| 在 Anthropic 上创建技能 | `anthropic` | 不适用 | 转发到 Anthropic API |
| 在 LiteLLM 数据库中创建技能 | `litellm_proxy` | 不适用 | 存储在数据库中 |
| 使用 Anthropic 原生技能 | 不适用 | `skill_xyz` | 传递给 Anthropic 的 container.skills |
| 在 Anthropic 上使用 LiteLLM 技能 | 不适用 | `litellm_skill_abc` | 转换为工具 |
| 在 Bedrock/OpenAI 上使用 LiteLLM 技能 | 不适用 | `litellm_skill_abc` | 转换为工具并注入 SKILL.md |

## 测试

运行测试：

```bash
pytest tests/unit/skills/test_skills_db.py -v
```

测试覆盖：
- 创建带文件内容的技能
- 列出和检索技能
- 删除技能
- 带 ZIP 文件提取的钩子解析
- 针对非 Anthropic 模型的系统提示词注入
