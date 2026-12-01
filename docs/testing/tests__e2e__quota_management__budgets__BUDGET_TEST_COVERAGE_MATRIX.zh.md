# 预算测试覆盖矩阵

将 `BUDGET_CODE_MATRIX.md` 中的每一行（LiteLLM 实现了什么）映射到其测试和测试层级，并标出本套件新增的实时 e2e 覆盖。

层级：`unit` 使用 mock（`AsyncMock` 作用于 `get_current_spend`/prisma）；`router` 使用假部署的真实路由；`live-e2e` 真实 proxy、真实密钥/团队、真实请求直到被阻断。状态：`covered` / `partial` / `gap`。

本套件之外已有的实时覆盖：
- `tests/otel_tests/test_e2e_budgeting.py` - 密钥 + 团队强制执行、预算更新。
- `tests/local_testing/test_router_budget_limiter.py` - 路由层的提供商 / 标签 / 部署预算。

本套件（`tests/e2e/quota_management/budgets/`）补齐缺失的实时覆盖，并运行在共享生命周期上（它创建的每个实体都会在 teardown 时删除）。

---

## 按实体强制执行

| 实体 | 单元 | 已有的实时覆盖 | 本套件（实时） | 状态 |
|--------|------|-------------------|-------------------|--------|
| API 密钥 | `test_budget_reservation.py` | `otel_tests` | `test_budget_enforcement_e2e::test_key_budget_blocks` | **covered** |
| 团队 | `test_team_budget_limits.py` | `otel_tests` | （组织测试会创建一个团队） | **covered** |
| 内部用户 | auth 单元测试 | - | `test_internal_user_budget_blocks` | **covered (new)** |
| 团队成员 | `test_team_member_budget.py` | - | `test_team_member_budget_blocks` | **covered (new)** |
| 终端用户 / 客户 | `test_custom_auth_end_user_budget.py` | - | `test_end_user_budget_blocks` | **covered (new)** |
| 组织 | `test_organization_budget_enforcement.py`（标记较弱） | - | `test_organization_budget_blocks` | **covered (new)** |
| 标签（proxy 级） | - | 仅路由 | `test_tag_budget_e2e::test_tag_budget_blocks_tagged_requests` | **covered (new)** |
| 模型级（`model_max_budget`） | `test_unit_test_max_model_budget_limiter.py` | - | `test_model_max_budget_e2e::test_model_max_budget_isolates_per_model` | **covered (new)** |
| 提供商（路由） | `test_budget_limiter_hotpath.py` | `test_router_budget_limiter.py` | - | **covered**（路由） |
| 全局 proxy（`litellm.max_budget`） | unit | - | - | **gap**（需要配置级上限；无法通过密钥设置） |

## 预算机制

| 机制 | 单元 | 本套件（实时） | 状态 |
|-----------|------|-------------------|--------|
| 调用前预留 | `test_budget_reservation.py` | 每个强制执行测试都会用到 | **partial** |
| 软预算 / 告警 | `SlackAlerting/test_budget_alert_types.py` | `test_soft_budget_e2e::test_soft_budget_does_not_block` | **covered (new)**（阻断与告警的区分；告警副作用本身仍由单元测试覆盖） |
| 预算 CRUD | `test_budget_endpoints.py` | `test_budget_crud_e2e`（往返 + 删除） | **covered (new)** |
| 重置调度 | `unit/proxy/common_utils/test_reset_budget_job.py` | `test_budget_crud_e2e::test_budget_duration_schedules_reset_on_key` | **covered (new)**（调度；实际清零依赖时间 -> 单元测试） |
| 多窗口预算 | `test_multi_budget_windows.py` | - | **gap**（窗口设置较繁琐；暂由单元测试覆盖） |
| 读取预算+支出 | `test_spend_management_endpoints.py` | CRUD 和强制执行中断言 `/key/info` | **partial** |

## 剩余缺口（有意不做实时测试）

- **全局 proxy 预算**（`litellm.max_budget`）：通过 proxy 配置设置，而非按密钥 API，因此需要以该配置专门启动 proxy，而不是运行时创建的实体。超出按实体套件的范围。
- **多窗口预算**：`budget_limits` 列表结构和按窗口重置由 `test_multi_budget_windows.py`（单元）覆盖；实时版本需要等待一个短窗口结束才能看到重置，依赖时间。
- **软预算告警投递**：Slack/邮件是否真的发出无法从 proxy API 观察到；由单元测试负责。实时测试固定的是承重行为（软预算不阻断）。
- **窗口结束后的重置清零**：依赖时间；单元测试负责重置任务逻辑。实时测试固定的是 `budget_reset_at` 已被调度。

## 本套件的文件

| 文件 | 覆盖内容 |
|------|--------|
| `test_budget_enforcement_e2e.py` | 密钥 / 内部用户 / 终端用户 / 组织 / 团队成员的硬强制执行 |
| `test_model_max_budget_e2e.py` | 按模型上限彼此隔离 |
| `test_soft_budget_e2e.py` | 软预算告警但不阻断 |
| `test_tag_budget_e2e.py` | proxy 级标签预算阻断带标签的请求，放过其他请求 |
| `test_budget_crud_e2e.py` | `/budget/*` CRUD 往返 + 删除 + `budget_reset_at` 调度 |

## 模式与时序

用极小的 `max_budget` 创建实体，推动支出直到 `budget_exceeded` 阻断。强制执行辅助函数是两阶段的：先快速预热（密钥/用户/组织/成员/标签/模型在约 2 次调用内基于实时计数器被阻断），然后在约 60 秒的批量写入窗口内轮询（终端用户强制执行读取的是有延迟的表内支出）。遇到非预算错误（提供商宕机 / 密钥缺失）则跳过；如果预算始终未被强制执行则失败。聊天测试使用 `gpt-5.5`（参考 proxy 上拥有可用密钥的模型）；如果你的 proxy 不同，请替换该字面量。
