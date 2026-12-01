# Python 与 FastAPI

## 现有模式

- `litellm/models/user_banner.py` 中的 `UserBannerStore` 是横幅路由所调用的 Protocol
- `litellm/proxy/deps/database.py` 中的 `get_database` 从请求状态中读取由 lifespan 持有的句柄
- `litellm/proxy/deps/repositories.py` 中的 `get_user_banner_repository` 从该句柄构建横幅仓库
- 每个仓库的副本路由在其 provider 中只选择一次，绝不在调用点选择
- 处理器接收 `UserBannerStore | None`，绝不接收 Prisma 客户端或具体仓库
- `UserBannerRepository` 在结构上实现 `UserBannerStore`，保留现有的 Prisma 表、序列化和配置同步行为
- 横幅审计 provider 在请求时绑定旧版审计可调用对象，不执行审计 I/O
- 原生仓库以后可以实现同一个 Protocol，而无需更改处理器签名，参见[将仓库移植到 SQLx](../../.agents/skills/database-access/references/python-repository.md#porting-a-repository-to-sqlx)

## 依赖注入

- 在 `litellm/proxy/deps/repositories.py` 中为每个仓库添加一个 provider 和一个 `Annotated` 别名
- 用该功能的 Protocol 标注 provider 和别名，而不是具体仓库
- 路由只依赖其调用的仓库，因此请求永远不会构建它不使用的仓库
- 不要在 lifespan 时构建仓库一次，因为重新连接可能会替换它们所包装的 Prisma 客户端

```python
class UserBannerStore(Protocol):
    async def get_banner(self) -> UserBanner: ...

    async def save_banner(self, banner: UserBanner) -> None: ...
```

```python
async def get_user_banner_repository(database: DatabaseDep) -> UserBannerStore | None:
    return None if database is None else UserBannerRepository(database.prisma)


UserBannerRepositoryDep: TypeAlias = Annotated[UserBannerStore | None, Depends(get_user_banner_repository)]
```

- FastAPI 在请求内缓存每个 provider，因此路由和子依赖共享同一个实例
- 普通的辅助函数和作业接收显式参数，绝不使用未解析的 `Depends` 默认值
- 仍在读取 `prisma_client` 全局变量或内联构建仓库的路由，应切换到该仓库的 `...RepositoryDep`，同时保留其无数据库行为和错误优先级

```python
async def get_user_banner(banners: UserBannerRepositoryDep) -> UserBanner:
    if banners is None:
        return UserBanner()
    return await banners.get_banner()
```

## Lifespan 状态

- Prisma 启动负责连接设置、认证刷新、健康检查和迁移
- `Database` 持有已初始化的 Prisma 客户端和 `NativeDatabase` 句柄，不持有每个功能的字段
  - 原生句柄目前不打开连接池，其 `connect` 和 `close` 是空操作
- 代理 lifespan 使用 `Database.open` 构建句柄，在其退出栈上注册 `Database.aclose`，并将其发布到请求状态中
  - 调用方只需打开和关闭 `Database`，它会同时关闭 Prisma 和原生句柄，并且当原生连接失败时，`open` 会自行关闭 Prisma
- Starlette 会将 lifespan 状态浅拷贝到请求状态中，这与 `app.state` 不同
- 数据库模块绝不导入仓库；旧版全局变量借用其句柄，但不拥有关闭职责
- 在数据库拆除之前，先耗尽请求、作业、日志、支出和审计工作
- 退出栈在退出时关闭句柄，包括客户端创建后启动失败的情况
- 添加原生资源时，在服务进程中初始化它们，遵守运行时 fork 限制
- 等待原生关闭，而不是依赖 Python 垃圾回收
- 更改所有者时，应用[连接所有权规则](../../.agents/skills/database-access/SKILL.md#connection-ownership)

## 时序与错误

- FastAPI 在进入处理器之前解析依赖
- 处理器异常处理无法捕获依赖解析期间抛出的失败
- 一个通用的必需数据库依赖可能会覆盖授权和验证行为
- 无数据库时，横幅 GET 返回默认禁用横幅
- 横幅 PATCH 在返回现有的"缺少数据库"错误之前先检查管理员角色
- 存储中无效的横幅数据会回退到默认值，但存储失败仍会传播
- 横幅写入完成后，成功审计才会作为 FastAPI 后台任务排队
- 将响应后工作用 `BackgroundTasks` 排队，而不是裸的 `asyncio.create_task`，这样在数据库关闭前，进行中的任务耗尽会等待它完成
- 不要仅仅为了消除某个导入就将后台工作移入被 await 的 provider

## 验证

- 使用 `dependency_overrides` 对外部边界进行测试，实践真实的 FastAPI 处理器
- 保持生产环境的解析和持久化代码为真实代码
- 每次测试后恢复覆盖
- 对照基线验证完整的响应体、状态码和 OpenAPI
- 包含组合失败条件，以确定错误优先级
- 检查保存的值、新的修订版本、审计内容和写入失败行为
- 使用运行中的 lifespan 检查 lifespan 状态，而不仅仅是跳过启动的 TestClient
- 验证 provider 不会急切地连接、查询、断开连接或审计
- 更改持久化行为时，使用真实的 PostgreSQL 和活动的代理请求

## 范围

- 保留直接的 Python 调用点，或明确地迁移它们
- 迁移某个功能之前，先清点导入、状态写入、副作用和错误顺序
- 保留配置同步和序列化，并说明哪些旧版读取仍然存在
- 不要仅仅为了建立模式就迁移大型模块中的每个路由
- 不要为没有使用者的资源凭空创建 provider

## 框架参考

- [Lifespan 事件](https://fastapi.tiangolo.com/advanced/events/)和[Starlette lifespan 状态](https://starlette.dev/lifespan/)
- [`SessionDep` 风格的 `Annotated` 别名](https://fastapi.tiangolo.com/tutorial/sql-databases/#create-a-session-dependency)，`DatabaseDep` 和 `UserBannerRepositoryDep` 遵循该风格
- [依赖组合与缓存](https://fastapi.tiangolo.com/tutorial/dependencies/sub-dependencies/)
- [后台任务与带 `yield` 的依赖](https://fastapi.tiangolo.com/advanced/advanced-dependencies/#background-tasks-and-dependencies-with-yield-technical-details)
- [依赖覆盖](https://fastapi.tiangolo.com/advanced/testing-dependencies/)
- [测试 lifespan](https://fastapi.tiangolo.com/advanced/testing-events/)
