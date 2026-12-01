# Python 仓库

## 添加查询

当某个功能需要仓库尚未提供的读取或写入时使用，包括在现有仓库上再增加一个操作

### 开始之前

- 在 `litellm/repositories` 中搜索已经拥有该表的仓库，扩展它而不是新增第二个
- 检查 `litellm/models/<feature>.py` 中是否有现成的 Protocol 和领域类型
- 决定未配置数据库时路由的行为，以及该检查相对于授权和校验的位置

### 步骤

1. 在 `litellm/models/<feature>.py` 中定义领域类型和 Protocol
   - Protocol 接受和返回领域类型，绝不返回 Prisma 模型、原始行或序列化后的有效载荷
   - Protocol 与 provider 一起添加，不要为没有注入任何东西的仓库添加
2. 在 `litellm/repositories/<feature>_repository.py` 中定义仓库
   - 用 Prisma 实现该操作，不要求移植到 Rust
   - 组合 Prisma 客户端，并用 `prisma_protocols.py` 中的 `TableActions` 为它触碰的表标注类型，绝不继承 `PrismaTableRepository`
   - 在此处解析和序列化存储的值，使调用方只看到领域类型
   - 绝不导入 FastAPI、连接、断开连接或按调用选择副本
3. 在 `litellm/proxy/deps/repositories.py` 中定义 provider 和 `Annotated` 别名，参见[依赖注入](../../.agents/skills/database-access/references/python-fastapi.md#dependency-injection)
4. 路由接受 `<Feature>RepositoryDep`，用上面决定的行为处理 `None`，并调用该操作
5. 需要该操作的任务和辅助函数将仓库作为显式参数接收，由其调用方从已持有的句柄构建

### 完成条件

- 处理器测试通过 `dependency_overrides` 和真实的仓库代码驱动真实路由，参见[验证](../../.agents/skills/database-access/references/python-fastapi.md#verification)
- 测试覆盖无数据库路径、错误优先级以及实际存储的内容
- 持久化变更通过运行中的代理对照真实 PostgreSQL 检查

### 不在范围内

- 将该查询移植到 Rust，参见[将仓库移植到 SQLx](#porting-a-repository-to-sqlx)
- 移动同一模块中不相关的直接 Prisma 调用

## 将现有访问移入仓库

当代码通过 `prisma_client.db.<table>` 或辅助函数直接调用 Prisma，而这些调用应放在仓库之后时使用。后端仍然是 Prisma

### 开始之前

- 列出要移动的每次调用、其调用方，以及它所在的事务或批次
- 列出模块的导入、全局状态写入者、审计和配置同步等副作用，以及错误顺序
- 记录当前的返回值、抛出的错误和响应体，这些是变更必须保留的内容

### 步骤

1. 将现有 Prisma 代码移入 `litellm/repositories` 中的相关仓库，不重写查询
2. 当路由将注入该仓库时，在 `litellm/models/<feature>.py` 中添加领域类型和 Protocol
3. 将每次直接调用替换为仓库操作，路由通过 provider，任务和辅助函数通过显式参数，参见 [Python 与 FastAPI](../../.agents/skills/database-access/references/python-fastapi.md)
4. 共享一个事务的调用在一次变更中移入同一个仓库或工作单元
5. 当变更没有移动所有遗留读取时，说明哪些遗留读取保留以及原因

### 完成条件

- 聚焦的回归测试固定保留的返回值、错误和事务行为
- 响应体、状态码和 OpenAPI 与基线一致
- 配置同步和序列化行为相同，包括无效的存储数据

### 不在范围内

- 切换后端，即使存在等效的 Rust 查询
- 仅为建立模式而转换模块中的其他路由
- 与所移动调用无关的清理

## 将仓库移植到 SQLx

状态：TBD。目前还没有仓库被移植。`database.native` 是来自 `crates/python-bridge/src/db.rs` 的 `NativeDatabase`，其 `connect` 和 `close` 是不打开任何连接池的空操作（noop），PyO3 仓库接口还不存在。真正的连接池需要带类型的写入器/读取器设置和一个令牌提供程序（token provider），绝不使用 Prisma 的 `DATABASE_URL`，后者带有仅 Prisma 的参数和轮换的 IAM 令牌。下面的约束已确定，步骤只是一个草案，在首次移植落地后需要修订

仅在明确要求移植时使用。仓库提取不要求移植

### 何时不移植

- 存在等效的 Rust 或 SQLx 查询并不是切换 Prisma 调用方的理由
- 除非明确要求集成，否则保持现有后端选择不变
- 绝不移植仓库的一部分，它要么全部是 Prisma，要么全部是原生

### 开始之前

- 确定仓库的输入、输出、错误和事务边界
- 列出与其共享事务的仓库，它们要一起移动
- 检查 `litellm-rust/crates/db` 中是否有等效查询，并在行为匹配时复用它

### 步骤

1. Rust 查询，遵循 `litellm-rust/crates/db/AGENTS.md`
   - `queries/` 中的静态 SQL，用 SQLx 做编译期检查，`src/` 中带类型的输入和行投影
   - 动态过滤和排序键变为选择静态 SQL 的封闭 Rust 枚举，每个值都绑定
   - SQL 更改后刷新 SQLx 查询元数据
2. PyO3 接口暴露带类型的操作，绝不暴露来自 Python 的 SQL 文本、表名或列名。TBD：它位于何处以及句柄如何到达它
3. 在 `litellm/repositories` 中实现同一 Protocol 的原生仓库
   - 将带类型的 PyO3 结果转换为领域类型，保留默认值、无效数据处理和存储错误
   - Python 转换留在桥接层，而不是 `crates/db` 中
4. 在 `litellm/proxy/deps/repositories.py` 中切换 provider，Protocol 和路由保持不变

```diff
 async def get_user_banner_repository(database: DatabaseDep) -> UserBannerStore | None:
-    return None if database is None else UserBannerRepository(database.prisma)
+    return None if database is None else NativeUserBannerRepository(database.native)
```

5. 在同一次变更中删除 Prisma 仓库并切换每个调用方，包括任务和辅助函数

### 完成条件

- 行为已对照真实 PostgreSQL 验证，覆盖 null 处理、冲突、排序、错误和事务语义
- `DATABASE_URL=... cargo test -p litellm-db --locked -- --include-ignored` 针对已做 Prisma 迁移的数据库通过
- 运行中的代理请求显示响应未变。TBD：Python 侧的真实 PostgreSQL 测试框架

### 回滚

- 回滚发布，绝不确定性的原生写入通过 Prisma 重试

### 不在范围内

- SQLx 拥有 schema 迁移，以及移除 Prisma
- 将不相关的路由转换为依赖注入
