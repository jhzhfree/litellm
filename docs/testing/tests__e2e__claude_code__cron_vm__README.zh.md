# 用于 Claude Code 兼容性矩阵填充器的 Render cron 作业

填充器每天作为 Render cron 作业 `litellm-compat-matrix` 运行（Docker 运行时，由本目录中的 `Dockerfile` 构建），而非作为 GitHub Action 或在专用 VM 上运行。权衡如下：

- ✅ 无需保持机器开启或打补丁。每次推送到 `main` 且涉及 `tests/e2e/**` 时，Render 都会从此目录构建镜像，并按计划运行它。
- ✅ 凭据存放在 Render 环境变量和秘密文件中，作用域仅限此服务，而非放在 VM 文件系统上。
- ✅ 发布令牌仍使用 `mateo-berri` 账号，该账号是 `BerriAI/litellm-docs` 的协作者，因此无需配置具有 `pull-requests: write` 权限的 GitHub App。
- ⚠️ 磁盘是临时的，因此每次运行都从全新的（无 blob 的）litellm 克隆和冷启动的 `uv sync` 开始。这会在约 10 分钟的测试运行之上额外增加几分钟；作业的 12 小时上限远未达到。
- ✅ 每次运行都会选择受测的 Claude Code CLI（至少 3 天前发布的最新 npm 版本）并下载、校验校验和，因此矩阵会跟随 CLI 发布而无需 PR；有关固定某次运行的方法，请参阅注意事项。

## 布局

| 文件 | 用途 |
| --- | --- |
| `Dockerfile` | Render 构建的镜像：Debian bookworm-slim 加上固定版本、经校验和验证的 `gh` 和 `uv`，并将此 `tests/e2e/` 树复制到 `/opt/litellm/tests/e2e/`。以非 root 用户 `populator` 运行（uid/gid 1000，这也是 Render 秘密文件可读的权限）。 |
| `run_daily.sh` | 实际的 cron 作业。解析版本、克隆工作树、安装受测的 Claude Code CLI、启动代理、运行 pytest、构建 JSON、打开（或更新）文档 PR、清理陈旧的 compat-matrix PR。 |
| `install_claude_code.sh` | 从供应商的原生发布渠道下载一个 Claude Code 版本（`<version> <dest-dir>`），根据该版本 `manifest.json` 中的 sha256 进行验证，并拒绝 `--version` 不一致的二进制文件。由 cron 和 `compat-matrix-image` GitHub 工作流运行。 |
| `build_matrix.py` | 一个小型 Python CLI，封装 `claude_code.matrix_builder.build_from_paths`。它存在的唯一原因是 bash 脚本需要*某种*方式来渲染每个单元格的聚合结果，而构建器本身就是 Python。 |
| `check_regressions.py` | 一个小型 Python CLI，封装 `claude_code.matrix_builder.find_regressions`。将新构建的矩阵与当前发布的矩阵进行比较，如果任何单元格由绿变红，则以 `3` 退出，用于阻止自动合并。 |
| `litellm-compat-matrix.env.example` | 服务的环境变量，每行一个键，并说明各自的用途。 |

## `run_daily.sh` 的作用

1. **解析最新的 LiteLLM 最终版本标签**（最新的纯 `vX.Y.Z`，跳过 `-rc.N`/`-dev.N` 预发布版本），通过分页调用 GitHub Releases API（`curl | jq`）。
2. **克隆工作树**到 `~/litellm-cron-worktree/`（使用 `--filter=blob:none` 克隆，因此只获取所检出标签的 blob），`git checkout --force <tag>`，然后针对 uv 管理的 CPython 3.12 执行 `uv sync --frozen --no-install-project`，接着执行 `uv pip install --no-build litellm==<version>`，这样受测的代理是已发布的 PyPI wheel（用户安装的版本），而非源码构建：该标签会通过 maturin 构建 Rust 扩展，而镜像中不包含 C 或 Rust 工具链。然后**替换测试套件**：工作树中的 `tests/e2e/` 被镜像中整个目录树的副本替换，因此 cron 始终用*今天*的测试针对最新稳定代理运行，pytest 运行时将 `--confcutdir` 指向 `claude_code/`，从而永远不会加载该树的 EKS 工具链 `conftest.py`（其导入项未安装在稳定版 venv 中）。该标签自带的 `tests/e2e/` 被有意弃用。
3. **解析并安装受测的 Claude Code CLI**：`tests/e2e/cli_harness/npm_version_resolver.py`（在 venv 上运行，镜像自身没有 Python）选择至少 3 天前发布的最新 `@anthropic-ai/claude-code` npm 版本，与 PR 门禁使用相同的缓冲期，除非 `CLAUDE_CODE_VERSION` 固定了某个版本；`install_claude_code.sh` 将该版本的 `linux-x64` 二进制下载到本次运行的临时目录，并根据发布清单进行验证。
4. **启动代理**作为 `setsid` 后台进程，监听绑定到 loopback 的 `4100` 端口，然后轮询 `/health/liveliness` 直到其就绪。
5. **运行 pytest**，目标为 `tests/e2e/claude_code/`，该 CLI 位于 `PATH` 首位，`LITELLM_PROXY_URL` 指向代理，并设置 `COMPAT_RESULTS_PATH`，以便 conftest 钩子写入每个测试的结果产物。测试失败会变为 JSON 中的 `fail` 单元格，而非脚本错误。
6. **构建 `compatibility-matrix.json`**，方法是将产物和清单交给 `build_matrix.py`。
7. **打开或更新文档 PR**：将 `litellm-docs` 通过 `gh repo clone` 克隆到临时目录，使用确定性的头分支（`compat-matrix/<litellm-version>-<claude-code-version>-<UTC-date>`），`--force` 推送**直接推送到 `BerriAI/litellm-docs`**（`mateo-berri` 令牌具有写权限，因此这是同仓库分支，而非 fork），然后 `gh pr create`。同一天重新运行会快进现有分支，而 `gh pr create` 会无操作（"a pull request for branch ... already exists" 被视为成功）。如果 JSON 与 `main` 已发布的内容逐字节相同，则完全跳过推送。这些 PR 不经过第二次人工审核门禁。

   **自动合并受回归检查约束**：在启用自动合并之前，`check_regressions.py` 会将新矩阵与当前 `main` 上的矩阵进行比较。只有当**没有单元格由绿变红**时，才启用自动合并（`gh pr merge --auto --squash`）——即所有转换都是红→绿、绿→绿或红→红。预先存在的红色单元格（例如某个提供商 API 额度耗尽）是 `red→red`，**不会**阻塞；只有 `pass`→`fail` 的翻转才会。当检测到回归时，PR 仍会打开/更新（附带一个警告横幅，指出有问题的单元格），但自动合并保持**关闭**状态——并且同一天先前某次运行启用的任何自动合并都会被显式禁用——以便在公开表格生效前由人工审核。检查采用失败*关闭*策略：如果检查本身出错，则不授予自动合并。
8. **清理陈旧的 compat-matrix PR**：一旦当天的 PR 存在，发布账号从文档仓库自身分支打开的其他所有开放的 `compat-matrix/*` PR 都会被关闭（并删除其机器人拥有的分支），因此始终最多只有一个 compat-matrix PR 处于开放状态——即最新的那个。贡献者在该前缀下的 PR 永远不会被触碰。

## Render 服务

以下所有内容均为线上服务的设置；如需重建，请按相同值重新创建。

| 设置 | 值 |
| --- | --- |
| Workspace | Litellm（即已经构建其他 litellm 服务的那个） |
| Type | Cron 作业，Docker 运行时 |
| Repo / branch | `BerriAI/litellm` @ `main` |
| Dockerfile path | `tests/e2e/claude_code/cron_vm/Dockerfile` |
| Docker build context | `tests/e2e`（仓库根目录的 `.dockerignore` 排除了 `tests`，因此上下文必须从其下一级开始） |
| Build filter | included paths `tests/e2e/**` |
| Schedule | `0 6 * * *`（每天 06:00 UTC） |
| Plan / region | `4c-16g`（4 CPU、16 GB，即 dashboard 所说的 Pro Max；测试套件会扇出约 75 个并发 CLI 调用）/ Oregon |
| Env vars | `litellm-compat-matrix.env.example` 中的每个键 |
| Secret files | `github-token`（发布 PAT，一行）和 `vertex-service-account.json`（Vertex 服务账号密钥） |

Render 将秘密文件挂载到 `/etc/secrets/<name>`，环境变量示例中的 `CREDENTIALS_DIRECTORY` 和 `GOOGLE_APPLICATION_CREDENTIALS` 即指向该位置。Render 还会将环境变量作为构建参数传递给 `docker build`，这就是为什么 `Dockerfile` 没有声明任何可能被赋予秘密名称的 `ARG`。

通过 API 创建服务的命令如下（从环境示例和两个秘密中填写 `envVars` 和 `secretFiles`；`ownerId` 是从 `GET /v1/owners` 获取的工作区 id）：

```bash
curl -fsS https://api.render.com/v1/services \
  -H "Authorization: Bearer ${RENDER_API_KEY}" \
  -H 'Content-Type: application/json' \
  -d '{
    "type": "cron_job",
    "name": "litellm-compat-matrix",
    "ownerId": "<workspace id>",
    "repo": "https://github.com/BerriAI/litellm",
    "branch": "main",
    "autoDeploy": "yes",
    "buildFilter": {"paths": ["tests/e2e/**"], "ignoredPaths": []},
    "envVars": [{"key": "ANTHROPIC_API_KEY", "value": "..."}],
    "secretFiles": [{"name": "github-token", "content": "..."},
                    {"name": "vertex-service-account.json", "content": "..."}],
    "serviceDetails": {
      "runtime": "docker",
      "schedule": "0 6 * * *",
      "plan": "4c-16g",
      "region": "oregon",
      "envSpecificDetails": {
        "dockerfilePath": "tests/e2e/claude_code/cron_vm/Dockerfile",
        "dockerContext": "tests/e2e"
      }
    }
  }'
```

## 运维操作

```bash
# 立即触发一次真实运行（会向 litellm-docs 提交 PR）。该 id 是服务 id（`crn-...`），
# 可从 dashboard URL 或 `GET /v1/services` 获取。
curl -fsS -X POST "https://api.render.com/v1/cron-jobs/${CRON_ID}/runs" \
  -H "Authorization: Bearer ${RENDER_API_KEY}"

# 跟踪某次运行：服务的 Logs 选项卡，或通过 API。
curl -fsS "https://api.render.com/v1/logs?ownerId=${OWNER_ID}&resource=${CRON_ID}&limit=100" \
  -H "Authorization: Bearer ${RENDER_API_KEY}"

# 在涉及 tests/e2e/** 的合并后重建镜像（见下方的自动部署注意事项）。当状态为
# `live` 时部署完成；在此之前触发的运行仍使用旧镜像。
curl -fsS -X POST "https://api.render.com/v1/services/${CRON_ID}/deploys" \
  -H "Authorization: Bearer ${RENDER_API_KEY}" \
  -H 'Content-Type: application/json' -d '{"clearCache": "do_not_clear"}'
curl -fsS "https://api.render.com/v1/services/${CRON_ID}/deploys?limit=1" \
  -H "Authorization: Bearer ${RENDER_API_KEY}"

# 不会打开 PR 的运行（首次验证、用 CLAUDE_CODE_VERSION 固定的 CLI）：
# 在服务上设置 SKIP_PUBLISH=1，触发一次运行，然后移除它。
# 矩阵 JSON 会打印在运行日志的末尾（容器磁盘上没有任何内容能比运行存活更久），
# 对于本地 docker run，会保存到 ~/compatibility-matrix.json。
# PYTEST_K='basic_messaging_non_streaming and anthropic' 以同样方式将运行
# 缩小到单个单元格。

# 在本地构建并运行镜像（Apple silicon 上的 docker 需要平台标志；上下文是 tests/e2e，见上表）。
docker build --platform linux/amd64 \
  -f tests/e2e/claude_code/cron_vm/Dockerfile -t compat-matrix tests/e2e
docker run --rm --platform linux/amd64 \
  --env-file litellm-compat-matrix.env -e SKIP_PUBLISH=1 \
  -v "$PWD/secrets:/etc/secrets:ro" compat-matrix
```

## 注意事项

- **venv 固定为 Python 3.12（`CRON_PYTHON_VERSION`）。** e2e 套件使用 PEP 695 的 `type` 别名，镜像自带的 Debian Python 无法解析；`run_daily.sh` 让 uv 获取一个受管理的 CPython 到 `~/litellm-cron-worktree/.uv-python/`，并针对它同步 venv。
- **代理端口是 `4100`，而不是 `4000`。** 这是从 VM 时代保留下来的，这样开发者在本地运行脚本、旁边还有自己的 `:4000` 代理时不会冲突。可用 `PROXY_PORT=...` 覆盖。
- **`uv sync --frozen` 要求解析出的标签已在 GitHub 上打标签，wheel 安装则要求它已在 PyPI 上。** 如果最新稳定版本已发布但未推送 git 标签，`git checkout` 步骤会失败；推送标签后重新运行即可。到目前为止，PyPI 上每个稳定版本都比其 GitHub 发布早几天（1.102.0 于 2026-09-20 上传，2026-09-22 在 GitHub 发布），因此 `--no-build` 安装失败意味着 wheel 确实缺失，而不是尚未同步。
- **推送不会重新部署服务；必须手动部署。** 服务上的 `autoDeploy` 是 `yes`，但 Render 只通过其 GitHub app 获知推送，而该 app 未安装在 `BerriAI` 组织上（需要组织管理员操作），因此从未有任何针对该分支的推送启动过部署。在涉及 `tests/e2e/**` 下任何内容的合并之后，运行运维操作部分的部署命令（或 dashboard 上的 "Manual Deploy"），并等待 `live` 后再触发运行，否则下一次计划运行仍会执行旧镜像。
- **发布令牌轮换由您负责。** cron 不会刷新令牌；如果 `github-token` 秘密文件中 `mateo-berri` 的 PAT 过期，运行会在 `git push`/`gh pr create` 步骤失败，并报 401（"Bad credentials" / "Authentication failed"）。请铸造新的 PAT 并替换服务上的秘密文件。该令牌需要对 `BerriAI/litellm-docs` 具有写权限（经典 `repo` 作用域，或细粒度的 Contents:RW + Pull requests:RW）。它以文件而非环境变量的形式提供，因此 pytest、代理和 claude CLI 都不会继承它；手动运行时则改用导出 `GITHUB_TOKEN`。
- **Claude Code CLI 是每次运行选择的，而非固定的。** 每次运行都会测试至少 3 天前发布的最新 `@anthropic-ai/claude-code` npm 版本，从 `https://downloads.claude.ai/claude-code-releases/<version>/linux-x64/claude` 下载，并根据该版本的 `manifest.json` 中的 sha256 进行验证。某个破坏单元格的 CLI 版本会表现为绿→红翻转，从而阻止当天文档 PR 的自动合并以等待审核。要在某个特定 CLI 上重新运行矩阵，请在运行中设置 `CLAUDE_CODE_VERSION`。`gh` 和 `uv` 在 `Dockerfile` 中保持固定版本；升级时请分别在 PR 中使用其发布版的 `gh_<version>_checksums.txt` 和 tarball 的 `.sha256` 旁文件中的校验和。
- **在 Apple silicon 上的本地构建只能证明镜像可以组装。** 在 QEMU 下，Claude Code 二进制（一个 Bun 可执行文件）会因 `CPU lacks AVX support` 而崩溃，`gh` 也会在 Go 运行时中 panic，因此 CLI 下载和 `claude --version` 由 `compat-matrix-image` GitHub 工作流验证（x86 runner 在每个涉及此目录的 PR 上构建镜像并在其中运行 `install_claude_code.sh`），完整运行则由 Render 上带 `SKIP_PUBLISH=1` 的运行验证，而非本地。
- **两次运行之间没有任何内容持久化。** 失败的运行不会留下半安装的 venv，但也不会留下缓存：不要指望重新运行会比第一次更快。
