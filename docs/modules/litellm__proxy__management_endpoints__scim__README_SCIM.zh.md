# LiteLLM 代理的 SCIM v2 集成

本模块为 LiteLLM Proxy 提供 SCIM v2（System for Cross-domain Identity Management）端点，使身份提供商能够在 LiteLLM 生态系统中管理用户和团队（组）。

## 概述

SCIM 是一项开放标准，旨在简化跨不同系统的用户管理。此实现允许兼容的身份提供商（如 Okta、Azure AD、OneLogin 等）在 LiteLLM Proxy 中自动创建和撤销用户及组。

## 端点

SCIM v2 API 遵循标准规范，基础 URL 如下：

```
/scim/v2
```

### 用户管理

| 端点 | 方法 | 描述 |
|----------|--------|-------------|
| `/Users` | GET | 列出所有用户，支持分页 |
| `/Users/{user_id}` | GET | 按 ID 获取特定用户 |
| `/Users` | POST | 创建新用户 |
| `/Users/{user_id}` | PUT | 更新现有用户 |
| `/Users/{user_id}` | DELETE | 删除用户 |

### 组管理

| 端点 | 方法 | 描述 |
|----------|--------|-------------|
| `/Groups` | GET | 列出所有组，支持分页 |
| `/Groups/{group_id}` | GET | 按 ID 获取特定组 |
| `/Groups` | POST | 创建新组 |
| `/Groups/{group_id}` | PUT | 更新现有组 |
| `/Groups/{group_id}` | DELETE | 删除组 |

## SCIM 模式

此实现遵循标准 SCIM v2 模式，映射关系如下：

### 用户

- SCIM 用户 ID → LiteLLM `user_id`
- SCIM 用户邮箱 → LiteLLM `user_email`
- SCIM 用户所属组 → LiteLLM 用户-团队关系

### 组

- SCIM 组 ID → LiteLLM `team_id`
- SCIM 组显示名称 → LiteLLM `team_alias`
- SCIM 组成员 → LiteLLM 团队成员列表

## 配置

要在身份提供商中启用 SCIM，请使用 SCIM 端点的完整 URL：

```
https://your-litellm-proxy-url/scim/v2
```

大多数身份提供商都需要认证。您应使用具有管理员权限的有效 LiteLLM API 密钥。

## 功能

- 用户和组的完整 CRUD 操作
- 分页支持
- 基础过滤支持
- 用户-团队关系的自动同步
- 符合 SCIM 规范的正确的状态码和错误处理

## 示例用法

### 列出用户

```
GET /scim/v2/Users?startIndex=1&count=10
```

### 创建用户

```json
POST /scim/v2/Users
{
  "schemas": ["urn:ietf:params:scim:schemas:core:2.0:User"],
  "userName": "john.doe@example.com",
  "active": true,
  "emails": [
    {
      "value": "john.doe@example.com",
      "primary": true
    }
  ]
}
```

### 将用户添加到组

```json
PUT /scim/v2/Users/{user_id}
{
  "schemas": ["urn:ietf:params:scim:schemas:core:2.0:User"],
  "userName": "john.doe@example.com",
  "active": true,
  "emails": [
    {
      "value": "john.doe@example.com",
      "primary": true
    }
  ],
  "groups": [
    {
      "value": "team-123",
      "display": "Engineering Team"
    }
  ]
}
```
