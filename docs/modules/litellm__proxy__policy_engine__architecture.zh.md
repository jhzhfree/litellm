# 策略引擎架构

## 概览

策略引擎允许管理员定义将防护栏与作用域规则结合起来的策略。策略可以使用通配符模式面向特定的团队、API 密钥和模型，并支持从基础策略继承。

## 架构图

```mermaid
flowchart TD
    subgraph Config["config.yaml"]
        PC[policies config]
    end

    subgraph PolicyEngine["Policy Engine"]
        PR[PolicyRegistry]
        PV[PolicyValidator]
        PM[PolicyMatcher]
        PRe[PolicyResolver]
    end

    subgraph Request["Incoming Request"]
        CTX[Context: team_alias, key_alias, model]
    end

    subgraph Output["Output"]
        GR[Guardrails to Apply]
    end

    PC -->|load| PR
    PC -->|validate| PV
    PV -->|errors/warnings| PR

    CTX -->|match| PM
    PM -->|matching policies| PRe
    PR -->|policies| PM
    PR -->|policies| PRe
    PRe -->|resolve inheritance + add/remove| GR
```

## 组件

| 组件 | 文件 | 描述 |
|-----------|------|-------------|
| **PolicyRegistry** | `policy_registry.py` | 已解析策略的内存单例存储 |
| **PolicyValidator** | `policy_validator.py` | 校验配置（防护栏、继承、团队/密钥/模型） |
| **PolicyMatcher** | `policy_matcher.py` | 将请求上下文与策略作用域匹配 |
| **PolicyResolver** | `policy_resolver.py` | 通过继承链解析最终防护栏 |

## 流程

1. **启动**：`init_policies()` 从配置加载策略、校验并填充 `PolicyRegistry`
2. **请求**：`PolicyMatcher` 找到与请求的团队/密钥/模型匹配的策略
3. **解析**：`PolicyResolver` 遍历继承关系并应用添加/移除，得到最终防护栏
