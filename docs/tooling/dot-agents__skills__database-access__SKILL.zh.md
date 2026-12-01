---
name: database-access
description: Organize database repositories and proxy dependency wiring, manage connection ownership, or port Prisma operations to Rust and SQLx without expanding migration scope
metadata:
  internal: true
---

# 数据库访问

## 适用场景

- 向仓库添加查询或操作，请阅读[添加查询](../../.agents/skills/database-access/references/python-repository.md#adding-a-query)
- 将已有的 Prisma 调用移到仓库之后，请阅读[迁移已有访问](../../.agents/skills/database-access/references/python-repository.md#moving-existing-access-into-a-repository)
- 将仓库从 Prisma 移植到 Rust 和 SQLx，请阅读[移植到 SQLx](../../.agents/skills/database-access/references/python-repository.md#porting-a-repository-to-sqlx)
- 将仓库注入路由，请阅读 [Python 与 FastAPI](../../.agents/skills/database-access/references/python-fastapi.md) 或 [Rust 与 Axum](../../.agents/skills/database-access/references/rust-axum.md)

## 添加新的数据库访问

- 将 Python 数据库访问放在 `litellm/repositories` 中的某个操作之后
- 为每个仓库提供自己的 FastAPI provider，这样路由只构建它实际使用的仓库
- provider 借用已有句柄，在构造期间不执行任何数据库 I/O
- 将路由调用的操作定义为 `litellm/models/<feature>.py` 中的 Protocol，与其领域类型放在一起
  - Protocol 接受和返回领域类型，绝不返回 Prisma 模型、原始行或序列化后的载荷
  - 存储值的解析与序列化放在仓库中
  - 当某个仓库获得 provider 时才添加 Protocol，而不是预先为每个仓库都添加
- 将查询执行保持在仓库内部，每个仓库一个实现，不做后端切换或回退
- 一个仓库要么全部使用 Prisma，要么全部使用原生实现，绝不混用
- Prisma 用于实现没有问题，添加查询并不需要移植到 Rust
- 原生 Rust 调用方直接使用 `litellm-rust/crates/db`

## 框架接线

- Python 路由接收按仓库划分的依赖，例如 `UserBannerRepositoryDep`，并调用其操作，例如 `banners.get_banner()`
- `DatabaseDep` 位于 `litellm/proxy/deps/database.py`，仓库 provider 位于 `litellm/proxy/deps/repositories.py`
  - provider 返回该特性的 Protocol，因此路由永远看不到是哪个后端实现的
  - 只被一个特性使用的依赖，例如 banner 审计绑定，留在该特性的路由旁边
- 仓库绝不导入 FastAPI，这样任务和辅助程序无需请求即可使用它们
- 使用带 `Annotated[..., Depends(...)]` 的命名 FastAPI provider，普通辅助程序和任务则接收显式参数
- 保留每条路由的无数据库行为、授权优先级和后台任务调度
- 有关 provider 示例、lifespan 状态和路由验证，请阅读 [Python 与 FastAPI](../../.agents/skills/database-access/references/python-fastapi.md)
- 向 Rust handler 添加数据库访问时，请阅读 [Rust 与 Axum](../../.agents/skills/database-access/references/rust-axum.md)

## 连接所有权

- 将连接建立和关闭与仓库分开，仓库不拥有任何连接池
- 复用已有句柄，绝不要按请求连接，也不要从仓库操作中断开连接
- 每个连接池只有一个负责建立和关闭的所有者，借用的句柄绝不关闭它
- 在关闭连接之前完成请求、任务和已排队的数据工作
- 清理启动失败之前已打开的资源，不要有第二次断开连接的回退
- 为现有生命周期所有者添加一个后端，并且只把它的句柄传给需要它的仓库
- 跨原生桥保留取消、超时、错误和事务语义

## 更改所有权或重新加载资源

- 将初始化、重新加载、测试、后台任务和关闭放在一起盘点
- 更改权威存储时迁移所有写入方，仅仅把一个可替换的全局量复制进状态是不够的
- 冻结的仓库并不会使它的调用方不可变
- 决定每个请求是捕获某一代资源，还是在处理过程中再次读取它
- 在发布替换资源之前先构建并验证它们，失败时保留旧的一代
- 串行化重新加载，并协调发布与关闭
- 在退役旧资源之前排空流和后台使用者；保留每一代都会增加资源占用
- 多工作进程的协调要单独定义，与进程内替换区分开
- 只有在定义了发布、捕获和退役之后，再选择 `ArcSwap` 之类的机制

## 迁移背景与边界

- 长期方向是将 Python 数据库访问集中到仓库中，然后逐个仓库把它们的 Prisma 实现替换为 Rust API
- 过渡期间 Prisma 和原生仓库共存，无关的已有调用可以保持原样
- Prisma 和 SQLx 连接 PgBouncer 时使用各自独立的客户端池，PgBouncer 负责池化到 PostgreSQL 的连接
  - 两层要一起规划容量，并保留读写路由和池化模式兼容性
- PgBouncer 不会在 Prisma 和 SQLx 之间共享事务，每个原子工作单元都要留在同一个后端和事务上
- 当失败的 Rust 写入可能已经提交时，绝不要通过 Prisma 重试
- 目前 schema 迁移由 Prisma 负责；未来 SQLx 接管迁移以及移除 Prisma 是独立的计划步骤，不属于某次查询移植
