# 数据库 crate

将每条静态查询放在 `queries/` 中，并通过带类型的 SQLx 查询函数调用它。Rust 不负责创建或迁移数据库。

- 在 `src/` 中拥有可复用的行投影，并导出那些被其他 crate 或集成测试消费的投影
- 对行类型应用 `#[macro_rules_attribute::apply(crate::db_row)]` 以获得共享的 derive，但不要自动添加序列化或 schema 的 derive
- 对写入输入应用 `#[macro_rules_attribute::apply(crate::db_input)]`，仅在支持的地方添加 `Default`
- 函数测试内联放在其所属的查询模块中，并复用 `test_support` 中严格的数据库 fixture
- `begin` 中的事务本地设置是静态查询文件规则的批准例外
- 写入输入与存储的行保持分离，且不要把仅用于测试的断言放进公开类型
- `FromRow` 支持运行时读取，但生产环境的静态读取仍使用 `query_file_as!` 以进行编译时检查

数据库集成测试默认被忽略，但仍会在 workspace 检查中编译。请针对一个已由 Prisma 迁移好的本地数据库显式运行它们。缺失或无效的数据库配置必须使所选测试失败：

```sh
DATABASE_URL=postgresql://... cargo test -p litellm-db --locked -- --include-ignored
```

修改查询后，从此目录刷新受检的查询元数据：

```sh
SQLX_OFFLINE=false cargo sqlx prepare
```

测试使用事务并保持未提交状态，以便每个测试结束时 fixture 行会回滚。
