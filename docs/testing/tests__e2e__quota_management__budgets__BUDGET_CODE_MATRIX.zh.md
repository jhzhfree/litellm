# 预算代码矩阵

LiteLLM 实际为预算实现了什么：每个可以承载美元预算的实体、限制如何强制执行，以及代码中发生在何处。这是“我们支持什么”的参考文档；配套的 `BUDGET_TEST_COVERAGE_MATRIX.md` 将每一行映射到其测试和 e2e 覆盖缺口。

超预算表现为 `budget_exceeded` 错误（实时测试套件 `tests/otel_tests/test_e2e_budgeting.py` 断言 `type == "budget_exceeded"`、`code == "429"`）；底层的 `BudgetExceededError` 定义在 `litellm/exceptions.py`（`status_code=400`）。强制执行在认证时运行于 `common_checks()` / `auth_checks.py` 中，此外还有 `budget_reservation.py` 中的调用前预留。

“Enforced” 的图例：**block** = 请求被拒绝；**filter** = 路由器跳过该部署；**alert** = 仅通知，请求继续。

---

## 1. 按实体的美元预算

| 实体 | 预算存储位置 | 硬性 `max_budget` | 软预算 | 按窗口 | 模型预算 | 由 `budget_duration` 重置 |
|--------|---------------|-------------------|-------------|------------|--------------|----------------------------|
| API 密钥 | `LiteLLM_VerificationToken`（直接列 + `budget_id` 外键） | block（`_virtual_key_max_budget_check`） | alert（`_virtual_key_soft_budget_check`）+ 80% alert | block（`_virtual_key_multi_budget_check`） | block（`model_max_budget_limiter.is_key_within_model_budget`） | keys reset job |
| 内部 user | `LiteLLM_UserTable`（直接列） | block（`common_checks`，仅当不在团队中时） | - | - | 通过 `model_max_budget` json | users reset job |
| 团队 | `LiteLLM_TeamTable`（直接列） | block（`_team_max_budget_check`） | alert（`_team_soft_budget_check`） | block（`_team_multi_budget_check`） | 通过 `model_max_budget` | teams reset job |
| 团队成员 | `LiteLLM_TeamMembership` -> `LiteLLM_BudgetTable` | block（`_check_team_member_budget`） | - | - | - | budget-table reset job |
| 最终用户 / 客户 | `LiteLLM_EndUserTable` -> `LiteLLM_BudgetTable` | block（`_check_end_user_budget`） | - | - | block（`is_end_user_within_model_budget`） | budget-table reset job |
| 组织 | `LiteLLM_OrganizationTable` -> `LiteLLM_BudgetTable` | block（`_organization_max_budget_check`） | - | - | 通过 budget-table | budget-table reset job |
| 标签 | `LiteLLM_TagTable` -> `LiteLLM_BudgetTable` | block（`_tag_max_budget_check`） | - | - | 通过 budget-table | budget-table reset job |
| 项目 | `LiteLLM_ProjectTable` -> `LiteLLM_BudgetTable` | block（`_project_max_budget_check`） | alert（`_project_soft_budget_check`） | - | - | budget-table reset job |
| 提供商（路由器） | 配置 `provider_budget_config`（内存中） | filter（`router_strategy/budget_limiter`） | - | 是（时间窗口） | - | 窗口 TTL |
| 全局代理 | `litellm.max_budget`（配置） | block（`_global_proxy_budget_check`） | - | - | - | - |

来自代码的注释 / 标志：
- **user 预算仅在团队之外强制执行**：当密钥属于某个团队时，`common_checks` 会跳过个人 user 预算（改由团队预算管控）。
- **比较运算符不一致**：密钥/user 使用 `>=`，团队/最终用户的主预算使用 `>`。支出恰好等于 `max_budget` 时会阻止密钥，但不会阻止团队。
- **提供商预算仅作过滤**：超预算的提供商会被从路由中移除；如果全部超预算，路由器会抛出 `no_deployments_with_provider_budget_routing`（而不是按实体阻止）。
- **强制执行时机因实体而异**：密钥 / user / 组织 / 团队成员 / 标签 / 模型基于实时预留计数器强制执行（约 2 次调用内阻止）；**最终用户**的强制执行读取 `EndUserTable.spend`，该值只在 `proxy_batch_write_at` 刷新时更新，因此会滞后该间隔（已实时验证）。

## 2. 预算机制

| 机制 | 作用 | 代码 |
|-----------|--------------|------|
| 调用前预留 | 估算最大请求成本，在调用前针对密钥/团队/user/最终用户/标签/团队成员/组织的 redis 支出计数器原子预留；若某个计数器会超出则阻止 | `spend_tracking/budget_reservation.py` |
| 调用后对账 | 一旦获知实际成本，就将预留调整为实际成本 | `reconcile_budget_reservation` |
| 读取时强制执行 | 认证时检查当前支出与 `max_budget` | `auth_checks.common_checks` + 按实体的 `_*_max_budget_check` |
| 软预算 / 告警 | 到达 `soft_budget`（或最大值的 80%）时触发 Slack/邮件告警，但不阻止 | `_virtual_key_soft_budget_check`、`_team_soft_budget_check`、`budget_alerts` |
| 多窗口预算 | `budget_limits` 是由 `{budget_duration, max_budget}` 组成的列表；每个窗口独立强制执行和重置 | `_virtual_key_multi_budget_check`、`reset_budget_windows` |
| 模型级预算 | 密钥/user/最终用户上的 `model_max_budget` 字典（每个模型：`budget_limit` + `time_period`） | `hooks/model_max_budget_limiter.py` |
| 按时长重置 | 任务将 `spend` 清零，重算 `budget_reset_at = now + duration_in_seconds(budget_duration)`，并使 redis 计数器失效 | `common_utils/reset_budget_job.py`、`duration_parser.duration_in_seconds` |
| 零成本绕过 | 未配置价格的模型绕过预算预留 | `budget_reservation` 零成本路径 |

## 3. 预算管理接口（端点）

| 操作 | 端点 | 处理程序 |
|--------|----------|---------|
| 创建预算 | `POST /budget/new` | `new_budget` |
| 更新预算 | `POST /budget/update` | `update_budget` |
| 预算信息 | `POST /budget/info`（`{"budgets": [id]}`） | `info_budget` |
| 预算设置 | `GET /budget/settings` | `budget_settings` |
| 列出预算 | `GET /budget/list` | `list_budget` |
| 删除预算 | `POST /budget/delete`（`{"id": id}`） | `delete_budget` |
| 设置到密钥 | `POST /key/generate`、`/key/update`（`max_budget`、`soft_budget`、`budget_duration`、`model_max_budget`、`budget_id`） | key mgmt |
| 设置到 user | `POST /user/new`（`max_budget`、`budget_duration`） | internal user |
| 设置到团队 | `POST /team/new`（`max_budget`、`soft_budget`、`team_member_budget`） | team |
| 设置到团队成员 | `POST /team/member_add`（`max_budget_in_team`） | team |
| 设置到组织 | `POST /organization/new`（`max_budget`、`soft_budget`、`model_max_budget`） | org |
| 设置到客户 | `POST /customer/new`、`/customer/update`（`max_budget`、`budget_id`） | customer |
| 设置到标签 | `POST /tag/new`、`/tag/update`（`max_budget`） | tag mgmt |
| 读取预算+支出 | `/key/info`、`/user/info`、`/team/info`、`/organization/info`、`/customer/info`、`/budget/info` | 按实体 info |

已实时验证的端点方法/结构陷阱：`/organization/delete` 是 **DELETE**，携带 `{"organization_ids": [id]}`；`/budget/info` 接受 `{"budgets": [id]}`；`model_max_budget` 条目使用 `{"budget_limit", "time_period"}`。

## 4. 配置开关

| 设置 | 效果 |
|---------|--------|
| `litellm.max_budget` | 代理范围的硬性上限（全局代理预算） |
| `max_internal_user_budget` / `default_max_internal_user_budget` | 内部 user 的默认 `max_budget` |
| `internal_user_budget_duration` | 内部 user 的默认重置时长 |
| `max_end_user_budget` / `max_end_user_budget_id` | 最终用户的默认预算 |
| `default_team_params` | 团队的默认 `max_budget` / `budget_duration` / 限制 |
| `provider_budget_config`（路由器） | 按提供商的支出上限 + 窗口 |
