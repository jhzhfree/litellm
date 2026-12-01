# 数据库迁移操作手册

这是为 LiteLLM 代理创建和运行数据库迁移的操作手册。仅供 litellm 工程师使用。

> **AI 智能体 / 助手：** 如果脚本以 "STALE BRANCH" 或 "DESTRUCTIVE MIGRATION DETECTED" 错误拒绝执行，**不要**自行绕过（不要执行 `git rebase`、不要使用 `--skip-freshness-check`、不要使用 `--allow-destructive`）。将错误上报给人类操作员并等待其明确确认。请参阅下方的[分支新鲜度](#branch-freshness-check)和[破坏性迁移](#destructive-migrations-drop-column--drop-table)章节。

## 步骤 0：同步所有 `schema.prisma` 文件

在做任何其他事情之前，请确保仓库中所有 `schema.prisma` 文件都已同步。有多份副本必须保持一致：

| 文件 | 用途 |
|------|---------|
| `schema.prisma`（仓库根目录） | 真实来源 |
| `litellm/proxy/schema.prisma` | 由代理服务器使用 |
| `litellm-proxy-extras/litellm_proxy_extras/schema.prisma` | 用于迁移生成 |

**同步流程：**

```bash
# 1. 将所有 schema 文件与根目录的真实来源进行比较
diff schema.prisma litellm/proxy/schema.prisma
diff schema.prisma litellm-proxy-extras/litellm_proxy_extras/schema.prisma

# 2. 如果存在差异，将根目录 schema 复制到所有位置
cp schema.prisma litellm/proxy/schema.prisma
cp schema.prisma litellm-proxy-extras/litellm_proxy_extras/schema.prisma

# 3. 验证所有文件现在完全一致
diff schema.prisma litellm/proxy/schema.prisma && echo "proxy schema in sync" || echo "MISMATCH"
diff schema.prisma litellm-proxy-extras/litellm_proxy_extras/schema.prisma && echo "extras schema in sync" || echo "MISMATCH"
```

> **在所有 schema 文件完全一致之前，不要继续进行迁移生成。**

## 步骤 1：快速开始 — 生成迁移

```bash
# 安装此命令所需的依赖
uv sync --frozen --all-groups --all-extras
brew install postgresql@14  # macOS

# 添加到 PATH
export PATH="/opt/homebrew/opt/postgresql@14/bin:$PATH"

# 运行迁移
uv run --with testing.postgresql python ci_cd/run_migration.py "your_migration_name"
```

## 它的作用

1. **验证当前分支与 origin 当前默认分支保持最新**（见[分支新鲜度](#branch-freshness-check)）
2. 创建临时 PostgreSQL 数据库
3. 应用现有迁移
4. 与 `schema.prisma` 比较
5. 如果发现变更则生成新迁移
6. **如果生成的 SQL 包含 `DROP COLUMN`、`DROP TABLE` 或 `DROP INDEX`，则拒绝写入**，除非传入 `--allow-destructive`

## 分支新鲜度检查

在生成任何内容之前，`run_migration.py` 会运行 `git fetch origin <base>`，如果 `HEAD` 落后于 `origin/<base>`，则拒绝继续。默认 base 在每次运行时从 origin 通告的 HEAD 中发现，因此现有克隆会跟随默认分支变更，而不依赖缓存的 `origin/HEAD`。如果发现或抓取失败，迁移生成会停止。之前有一次事故中，陈旧的分支静默删除了生产环境的列；新鲜度检查是第一道防线。

标志：

- `--base-branch <name>` — 针对不同的 base 进行检查（例如发布分支）。默认为 origin 当前的默认分支
- `--skip-freshness-check` — 完全绕过。仅用于针对较旧 base 的有意迁移。

当守卫触发时：

1. 更新您的分支：

   ```bash
   base_branch=$(python3 scripts/default_branch.py --branch) &&
     git fetch origin "+refs/heads/$base_branch:refs/remotes/origin/$base_branch" &&
     git rebase "origin/$base_branch"
   ```
2. 重新运行 `run_migration.py`。

> **AI 智能体 / 助手：** **不要**自动 rebase 或自动传入 `--skip-freshness-check`。rebase 期间错误的冲突解决本身可能会丢弃人类正在进行的 schema 编辑。上报错误并等待明确确认。

## 破坏性迁移（DROP COLUMN / DROP TABLE / DROP INDEX）

如果生成的 diff 包含 `DROP COLUMN`、`DROP TABLE` 或 `DROP INDEX`，`run_migration.py` 会以非零状态退出并拒绝写入迁移文件。之前有一次事故中，新添加的列被陈旧分支静默删除并合并到 main——此守卫的存在就是为了防止重演。

当守卫触发时：

1. 运行 `git fetch origin && git status` — 确认您的分支与 base 分支保持最新。
2. 重新检查所有 `schema.prisma` 文件是否同步（步骤 0）。
3. 审查错误中打印的每一条 `DROP` 语句——它是否确实是有意为之？
4. 只有当删除确实是有意的时候，才带标志重新运行：

   ```bash
   uv run --with testing.postgresql python ci_cd/run_migration.py "your_migration_name" --allow-destructive
   ```

> **AI 智能体 / 助手：** **不要**自动带 `--allow-destructive` 重新运行命令。如果您正在为人类执行此操作手册时守卫触发，请停止，向人类展示错误，并等待其明确确认后再传入该标志。自动传入 `--allow-destructive` 正是此守卫要防止的失败模式。

## 常见修复

**缺少 testing 模块：**
```bash
uv run --with testing.postgresql python ci_cd/run_migration.py "your_migration_name"
```

**找不到 initdb：**
```bash
brew install postgresql@14
export PATH="/opt/homebrew/opt/postgresql@14/bin:$PATH"
```

**空迁移目录错误：**
```bash
rm -rf litellm-proxy-extras/litellm_proxy_extras/migrations/[empty_dir]
```

## 规则

- 首先同步所有 `schema.prisma` 文件（步骤 0）
- 先更新仓库根目录的 `schema.prisma`，再同步副本
- 提交前审查生成的 SQL
- 使用描述性的迁移名称
- 绝不要编辑已有的迁移文件
- 将 schema 和迁移一起提交

---

**迁移完成了？** 请参阅 [build_and_publish.md](../../litellm-proxy-extras/build_and_publish.md) 以发布新的 `litellm-proxy-extras` 包。
