# 构建并发布 `litellm-proxy-extras`

本运行手册涵盖构建和发布 `litellm-proxy-extras` PyPI 包新版本的流程。仅供 litellm 工程师使用。

## 前置条件

- 所有 `schema.prisma` 文件保持同步（参见 [migration_runbook.md](../../litellm-proxy-extras/migration_runbook.md) 第 0 步）
- 迁移已生成并提交
- 你当前位于 `litellm-proxy-extras/` 目录中

## 第 1 步：提升版本

### 方案 A：自动提升版本（推荐）

使用 commitizen 自动提升所有文件中的版本：

```bash
cd litellm-proxy-extras
cz bump --increment patch
```

这会自动：
- 提升 `pyproject.toml` 中的版本（`[project].version` 和 `[tool.commitizen].version` 两处）
- 更新 `../pyproject.toml`（根目录）中的版本
- 创建一个包含版本提升的 git commit

然后跳到第 3 步（清理旧产物）。

### 方案 B：手动提升版本

更新 `pyproject.toml` 中的版本：

```bash
cd litellm-proxy-extras

# 检查当前版本
grep 'version' pyproject.toml
```

编辑 `pyproject.toml` 并提升版本（`[project].version` 和 `[tool.commitizen].version` 两处）。

#### 第 2 步：更新根包元数据中的版本（仅限手动方式）

在 `litellm-proxy-extras/pyproject.toml` 中提升版本后，你**必须**同时更新根 `pyproject.toml` 中的版本引用：

| 文件 | 要更新的行 |
|------|---------------|
| `pyproject.toml`（根目录） | `[project.optional-dependencies].proxy` 中的 `litellm-proxy-extras==X.Y.Z` |

```bash
# 从仓库根目录执行 —— 将 OLD 替换为新版本
sed -i '' 's/litellm-proxy-extras==OLD/litellm-proxy-extras==NEW/' pyproject.toml
```

> **不要跳过这一步。** 主 `litellm` 包固定了 extras 的版本 —— 如果你不更新这些，用户将安装旧版本。

## 第 3 步：清理旧产物

```bash
rm -rf dist/ build/ *.egg-info
```

## 第 4 步：构建包

```bash
uv build
```

这会在 `dist/` 目录中创建 `.tar.gz` 和 `.whl` 文件。

验证构建输出：

```bash
ls -la dist/
```

## 第 5 步：上传到 PyPI

```bash
uv tool run --from 'twine==6.2.0' twine upload dist/*
```

系统将提示你输入 PyPI API 令牌：

```
Enter your API token: pypi-...
```

> 用户名使用 `__token__`，密码使用你的 PyPI API 令牌。

## 快速参考（可直接复制粘贴）

```bash
cd litellm-proxy-extras
rm -rf dist/ build/ *.egg-info
uv build
uv tool run --from 'twine==6.2.0' twine upload dist/*
```

---

## 是否要构建并发布新的 `litellm-proxy-extras` 包？(y/n)

如果选 **是**，请按顺序运行以下命令：

```bash
cd litellm-proxy-extras
rm -rf dist/ build/ *.egg-info
uv build
uv tool run --from 'twine==6.2.0' twine upload dist/*
```

当 `twine upload` 运行时，输入你的 PyPI 凭证：
- **用户名：** `__token__`
- **密码：** *（粘贴你的 PyPI API key）*

如果选 **否**，那就完成了 —— 无需发布包。
