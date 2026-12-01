# Anthropic Skills API 集成

本模块通过 LiteLLM 提供对 Anthropic Skills API 的全面支持。

## 功能

Skills API 允许您：
- **创建技能**：定义可复用的 AI 能力
- **列出技能**：浏览所有可用技能
- **获取技能**：检索某个特定技能的详细信息
- **删除技能**：移除不再需要的技能

## 快速开始

### 前置条件

设置您的 Anthropic API 密钥：
```python
import os
os.environ["ANTHROPIC_API_KEY"] = "your-api-key-here"
```

### 基本用法

#### 创建技能

```python
import litellm

# Create a skill with files
# Note: All files must be in the same top-level directory
# and must include a SKILL.md file at the root
skill = litellm.create_skill(
    files=[
        # List of file objects to upload
        # Must include SKILL.md
    ],
    display_title="Python Code Generator",
    custom_llm_provider="anthropic"
)
print(f"Created skill: {skill.id}")

# Asynchronous version
skill = await litellm.acreate_skill(
    files=[...],  # Your files here
    display_title="Python Code Generator",
    custom_llm_provider="anthropic"
)
```

#### 列出技能

```python
# List all skills
skills = litellm.list_skills(
    custom_llm_provider="anthropic"
)

for skill in skills.data:
    print(f"{skill.display_title}: {skill.id}")

# With pagination and filtering
skills = litellm.list_skills(
    limit=20,
    source="custom",  # Filter by 'custom' or 'anthropic'
    custom_llm_provider="anthropic"
)

# Get next page if available
if skills.has_more:
    next_page = litellm.list_skills(
        page=skills.next_page,
        custom_llm_provider="anthropic"
    )
```

#### 获取技能

```python
skill = litellm.get_skill(
    skill_id="skill_abc123",
    custom_llm_provider="anthropic"
)

print(f"Skill: {skill.display_title}")
print(f"Created: {skill.created_at}")
print(f"Latest version: {skill.latest_version}")
print(f"Source: {skill.source}")
```

#### 删除技能

```python
result = litellm.delete_skill(
    skill_id="skill_abc123",
    custom_llm_provider="anthropic"
)

print(f"Deleted skill {result.id}, type: {result.type}")
```

## API 参考

### `create_skill()`

创建新技能。

**参数：**
- `files`（List[Any]，可选）：要上传的技能文件。所有文件必须位于同一顶层目录中，且根目录必须包含 SKILL.md 文件。
- `display_title`（str，可选）：技能的显示标题
- `custom_llm_provider`（str，可选）：提供商名称（默认："anthropic"）
- `extra_headers`（dict，可选）：额外的 HTTP 请求头
- `timeout`（float，可选）：请求超时时间

**返回：**
- `Skill`：创建的技能对象

**异步版本：** `acreate_skill()`

### `list_skills()`

列出所有技能。

**参数：**
- `limit`（int，可选）：每页返回的结果数（最大 100，默认 20）
- `page`（str，可选）：用于获取特定结果页的分页词元
- `source`（str，可选）：按来源筛选技能（'custom' 或 'anthropic'）
- `custom_llm_provider`（str，可选）：提供商名称（默认："anthropic"）
- `extra_headers`（dict，可选）：额外的 HTTP 请求头
- `timeout`（float，可选）：请求超时时间

**返回：**
- `ListSkillsResponse`：包含技能列表和分页信息的对象

**异步版本：** `alist_skills()`

### `get_skill()`

通过 ID 获取特定技能。

**参数：**
- `skill_id`（str，必需）：技能 ID
- `custom_llm_provider`（str，可选）：提供商名称（默认："anthropic"）
- `extra_headers`（dict，可选）：额外的 HTTP 请求头
- `timeout`（float，可选）：请求超时时间

**返回：**
- `Skill`：请求的技能对象

**异步版本：** `aget_skill()`

### `delete_skill()`

删除技能。

**参数：**
- `skill_id`（str，必需）：要删除的技能 ID
- `custom_llm_provider`（str，可选）：提供商名称（默认："anthropic"）
- `extra_headers`（dict，可选）：额外的 HTTP 请求头
- `timeout`（float，可选）：请求超时时间

**返回：**
- `DeleteSkillResponse`：包含 `id` 和 `type` 字段的对象

**异步版本：** `adelete_skill()`

## 响应类型

### `Skill`

表示来自 Anthropic Skills API 的技能。

**字段：**
- `id`（str）：唯一标识符
- `created_at`（str）：ISO 8601 时间戳
- `display_title`（str，可选）：显示标题
- `latest_version`（str，可选）：最新版本标识符
- `source`（str）：来源（"custom" 或 "anthropic"）
- `type`（str）：对象类型（始终为 "skill"）
- `updated_at`（str）：ISO 8601 时间戳

### `ListSkillsResponse`

列出技能的响应。

**字段：**
- `data`（List[Skill]）：技能列表
- `next_page`（str，可选）：下一页的分页词元
- `has_more`（bool）：是否还有更多技能可用

### `DeleteSkillResponse`

删除技能的响应。

**字段：**
- `id`（str）：已删除的技能 ID
- `type`（str）：已删除对象的类型（始终为 "skill_deleted"）

## 架构

Skills API 的实现遵循 LiteLLM 的标准模式：

1. **类型定义**（`litellm/types/llms/anthropic_skills.py`）
   - 用于请求/响应类型的 Pydantic 模型
   - 用于请求参数的 TypedDict 定义

2. **基础配置**（`litellm/llms/base_llm/skills/transformation.py`）
   - 抽象基类 `BaseSkillsAPIConfig`
   - 为提供商特定实现定义转换接口

3. **提供商实现**（`litellm/llms/anthropic/skills/transformation.py`）
   - `AnthropicSkillsConfig`——Anthropic 特定的转换
   - 处理 API 认证、URL 构造和响应映射

4. **主处理器**（`litellm/skills/main.py`）
   - 公共 API 函数（同步和异步）
   - 请求校验和路由
   - 错误处理

5. **HTTP 处理器**（`litellm/llms/custom_httpx/llm_http_handler.py`）
   - 底层 HTTP 请求/响应处理
   - 连接池和重试逻辑

## Beta API 支持

Skills API 处于 beta 阶段。beta 请求头（`skills-2025-10-02`）会由 Anthropic 提供商配置自动添加。如有需要，您可以自定义它：

```python
skill = litellm.create_skill(
    display_title="My Skill",
    extra_headers={
        "anthropic-beta": "skills-2025-10-02"  # Or any other beta version
    },
    custom_llm_provider="anthropic"
)
```

默认的 beta 版本配置在 `litellm.constants.ANTHROPIC_SKILLS_API_BETA_VERSION` 中。

## 错误处理

所有 Skills API 函数都遵循 LiteLLM 的标准错误处理：

```python
import litellm

try:
    skill = litellm.create_skill(
        display_title="My Skill",
        custom_llm_provider="anthropic"
    )
except litellm.exceptions.AuthenticationError as e:
    print(f"Authentication failed: {e}")
except litellm.exceptions.RateLimitError as e:
    print(f"Rate limit exceeded: {e}")
except litellm.exceptions.APIError as e:
    print(f"API error: {e}")
```

## 贡献

要为新提供商添加 Skills API 支持：

1. 创建继承自 `BaseSkillsAPIConfig` 的提供商特定配置类
2. 实现请求/响应转换的所有抽象方法
3. 在 `ProviderConfigManager.get_provider_skills_api_config()` 中注册配置
4. 添加相应的测试

## 相关文档

- [Anthropic Skills API 文档](https://platform.claude.com/docs/en/api/beta/skills/create)
- [LiteLLM Responses API](../../litellm/responses)
- [提供商配置系统](../../litellm/llms/base_llm)

## 支持

如有问题或疑问：
- GitHub Issues：https://github.com/BerriAI/litellm/issues
- Discord：https://discord.gg/wuPM9dRgDw
