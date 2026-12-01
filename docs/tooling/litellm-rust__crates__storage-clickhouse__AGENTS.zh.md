# ClickHouse 存储

`litellm-storage-clickhouse` 导出 `Storage`，即由同一个 ClickHouse URL 和数据库派生出的写入器和有界读取器。它还导出有界的 HTTP 读取和插入执行

该 crate 没有产品表、OTLP 类型或命名的追踪查询。`litellm-spend-clickhouse` 提供网关支出 schema 和行编码

它还会通过 `_sqlx_migrations` 账本应用嵌入的 SQLx 迁移

迁移文件是只追加的，被修改的已应用文件会被其校验和拒绝。启动迁移必须是可安全重放的 schema 变更，因为 runner 在执行后记录成功，不带脏状态或锁。回填属于网关启动之外的协调作业。重放策略位于 `ClickHouseMigrate::apply`、`dirty_version` 和 `lock` 中。基于 Keeper 或部署期的 runner 只更改这些方法
