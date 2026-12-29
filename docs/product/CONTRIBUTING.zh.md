# 为 AI-SecurityGw 做贡献

感谢您有兴趣为 AI-SecurityGw 做贡献！我们欢迎各种形式的贡献——从错误修复和文档改进，到新功能和新集成。

## **提交 PR 前的检查清单**

以下是提交给 AI-SecurityGw 的任何 PR 的核心要求：

- [ ] **签署贡献者许可协议（CLA）**——[查看详情](#contributor-license-agreement-cla)
- [ ] **保持范围独立**——您的更改每次应只解决一个具体问题
- [ ] **证明其端到端可用**——如果您的更改会影响代理或 SDK 的行为，请在 PR 中粘贴您针对运行中代理执行的命令及其输出——[查看详情](#proving-your-change-works-end-to-end)

#### 代理（后端）PR

- [ ] **添加测试**——至少添加 1 个测试是硬性要求——[查看详情](#adding-testing)
- [ ] **确保您的 PR 通过所有检查**：
  - [ ] [Lint / 格式检查](#running-linting-and-formatting-checks)——`make lint`
  - [ ] [覆盖您更改的测试](#running-unit-tests)通过，例如 `uv run pytest tests/unit/<your_test_file>.py -v`。CI 会运行完整的单元测试矩阵，因此您无需在本地运行整个测试套件

#### UI PR

- [ ] **确保 UI 构建成功**——`npm run build`
- [ ] **确保所有 UI 单元测试通过**——`npm run test`
- [ ] **为新组件或新逻辑添加测试**——如果您要添加新组件或新逻辑，请添加相应的测试

## **贡献者许可协议（CLA）**

在为 AI-SecurityGw 贡献代码之前，您必须签署我们的[贡献者许可协议（CLA）](https://cla-assistant.io/BerriAI/litellm)。这是所有贡献合并到主仓库的法律要求。

**重要提示**：我们强烈建议在开始贡献工作之前审阅并签署 CLA，以避免 PR 流程出现任何延误。

## 快速开始

### 1. 设置本地开发环境

```bash
# Fork the repository on GitHub (click the Fork button at https://github.com/BerriAI/litellm)
# Then clone your fork locally
git clone https://github.com/YOUR_USERNAME/litellm.git
cd litellm

# Create a new branch for your feature (see "Commit and Branch Conventions" below)
git checkout -b litellm_your_feature

# Install development dependencies
make install-dev

# Install git hooks that enforce commit conventions (one-time, opt-in)
make install-hooks

# Verify your setup works
make help
```

就这样！您的本地开发环境已准备就绪。

## 提交与分支约定

提交遵循[约定式提交（Conventional Commits）](https://www.conventionalcommits.org/en/v1.0.0/)。内部贡献者使用 `litellm_` 前缀且不含 `/` 来命名分支，fork 分支可以使用任意名称。每个克隆运行一次 `make install-hooks` 以启用强制执行提交约定的本地钩子。详情请参阅[贡献者文档](https://docs.litellm.ai/docs/extras/contributing_code#commit-and-branch-conventions)

### 2. 开发工作流

以下是进行修改的推荐工作流：

```bash
# Make your changes to the code
# ...

# Format your code (auto-fixes formatting issues)
make format

# Run all linting checks (matches CI exactly)
make lint

# Run the tests covering your change (CI runs the full suite)
uv run pytest tests/unit/<your_test_file>.py -v

# Commit your changes (must follow Conventional Commits — see above)
git add .
git commit -m "feat(scope): your descriptive commit message"

# Push and create a PR
git push origin litellm_your_feature
```

## 添加测试

**对所有 PR 而言，至少添加 1 个测试是硬性要求。**

### 在哪里添加测试

将您的测试添加到 [`tests/unit/` 目录](https://github.com/BerriAI/litellm/tree/main/tests/unit)。

- 该目录的结构与 `litellm/` 目录一一对应
- **只添加模拟测试**——该目录中不得有真实的 LLM API 调用
- 对于使用真实 API 的集成测试，请使用相应的测试目录

调用 `litellm.register_model` 或更改 `litellm.model_cost` 的测试应使用 `tests/unit/conftest.py` 中的 `local_model_cost_map` fixture。它提供一个全新的目录并恢复之前的映射，从而防止定价和能力覆盖泄露到后续测试中

### 文件命名约定

`tests/unit/` 目录与 `litellm/` 结构相同：

- `litellm/proxy/caching_routes.py` → `tests/unit/proxy/test_caching_routes.py`
- `litellm/utils.py` → `tests/unit/test_utils.py`

### 测试示例

```python
import pytest
from litellm import completion

def test_your_feature():
    """Test your feature with a descriptive docstring."""
    # Arrange
    messages = [{"role": "user", "content": "Hello"}]

    # Act
    # Use mocked responses, not real API calls

    # Assert
    assert expected_result == actual_result
```

## 运行测试与检查

### 运行单元测试

运行覆盖您更改的测试：
```bash
uv run pytest tests/unit/test_your_file.py -v
```

`tests/unit` 包含数千个测试，因此在本地运行全部测试需要很长时间。CI 会在更高配置的机器上运行并行矩阵（`make test-unit-llms`、`make test-unit-proxy-core` 以及其他 `test-unit-*` 目标），因此如果出于某种原因您必须运行整个套件，最好依赖 CI 来完成。

如果您要运行更广泛的测试套件、代理测试，或任何涉及 PostgreSQL 支持的 fixture/插件的测试，请先安装完整的本地测试环境：

```bash
make install-test-deps
```

这会同步整个仓库使用的锁定测试环境，包括 `psycopg` v3 及 `psycopg-binary`、`psycopg2-binary`（部分代理 E2E 测试使用），以及为数据库支持的代理测试生成的 Prisma 客户端，因此 pytest 启动时会与 CI 保持一致，无需手动安装软件包。

### 运行 Lint 和格式检查

运行所有 lint 检查（与 CI 完全一致）：

```bash
make lint
```

单独的 lint 命令：
```bash
make format-check       # Check ruff format formatting
make lint-ruff          # Run Ruff linting
make lint-basedpyright  # Run basedpyright type checking
make check-circular-imports    # Check for circular imports
make check-import-safety       # Check import safety
```

应用格式化（自动修复问题）：
```bash
make format
```

> **格式在 CI 中强制执行。** 所有 PR 必须通过 `ruff format --check` 步骤。
>
> - **AI 编码代理**（Claude Code、Copilot、Cursor 等）：遵循 `AGENTS.md`，并在提交前运行 `make format`。
> - **VS Code 用户**：安装 [Ruff 扩展](https://marketplace.visualstudio.com/items?itemName=charliermarsh.ruff)并启用保存时格式化：
>   ```json
>   {
>     "[python]": {
>       "editor.defaultFormatter": "charliermarsh.ruff",
>       "editor.formatOnSave": true
>     }
>   }
>   ```

### CI 兼容性

为确保您的更改能通过 CI，请在本地运行完全相同的检查：

```bash
# This runs the same checks as the GitHub workflows
make lint
make test-unit
```

为了实现完全一致的 CI 兼容性（像 CI 一样锁定 OpenAI 版本）：
```bash
make install-dev-ci     # Installs exact CI dependencies
```

## 可用的 Make 命令

运行 `make help` 查看所有可用命令：

```bash
make help                       # Show all available commands
make install-dev               # Install development dependencies
make install-proxy-dev         # Install proxy development dependencies
make install-test-deps         # Install the full local test environment
make format                    # Apply ruff format code formatting
make format-check              # Check ruff format formatting (matches CI)
make lint                      # Run all linting checks
make test-unit                 # Run unit tests
make test-integration          # Run integration tests
make test-unit-helm            # Run Helm unit tests
```

## 代码质量标准

AI-SecurityGw 遵循[Google Python 风格指南](https://google.github.io/styleguide/pyguide.html)。

我们的自动化质量检查包括：
- **Ruff**：用于格式化、lint 和代码质量
- **basedpyright**：用于静态类型检查
- **循环导入检测**
- **导入安全性验证**

所有检查必须通过，您的 PR 才能合并。

## 常见问题与解决方案

### 1. Lint 失败

如果 `make lint` 失败：

1. **格式问题**：运行 `make format` 自动修复
2. **Ruff 问题**：检查输出并手动修复
3. **basedpyright 问题**：添加适当的类型提示
4. **循环导入**：重构导入依赖关系
5. **导入安全**：修复任何未受保护的导入

### 2. 测试失败

如果 `make test-unit` 失败：

1. 检查是否破坏了现有功能
2. 为新代码添加测试
3. 确保测试使用模拟，而非真实 API 调用
4. 检查测试文件命名约定

### 3. 常见开发技巧

- **使用类型提示**：basedpyright 要求适当的类型注解
- **编写描述性的提交信息**：帮助审阅者理解您的更改
- **保持 PR 聚焦**：每个 PR 只做一个功能/修复
- **测试边界情况**：不要只测试正常路径
- **更新文档**：如果更改了 API，请更新文档

## 证明您的更改端到端可用

测试是必需的，但它们并不能证明您的更改对用户确实有效。一个更改了代理或 SDK 行为的 PR，必须在其“Screenshots / Proof of Fix”部分展示一次真实运行，即您向运行中代理发送的确切命令以及返回的响应，且是针对真实提供商 API 而非模拟。`pytest` 输出不算作证明，因为通过的测试只能说明代码按照其模拟所期望的方式运行。仅更改文档或 CI 的 PR，则应展示渲染后的页面或 CI 运行记录

一份合格的证明应如下所示：

1. 使用 `make install-proxy-dev` 安装代理依赖，然后用包含您所更改模型的配置从您的分支启动代理：`uv run litellm --config your_config.yaml --detailed_debug`
2. 使用 `curl` 发送用户会发送的请求，并粘贴命令和响应。当涉及成本或路由时，请包含响应头，因为 `x-litellm-response-cost` 是用户看到的内容
3. 对于错误修复，请执行两次：一次在 BerriAI/litellm 主分支的合并基线上（`git merge-base origin/main HEAD`，在 fork 克隆中将 `origin` 替换为指向 BerriAI/litellm 的远程），以展示错误；一次在您分支的最新提交上，以展示修复。请写出两个提交的哈希值
4. 如果您的更改可从多个端点访问（`/v1/chat/completions`、`/v1/responses`、`/v1/messages`），请分别展示每个端点
5. 如果请求可以流式传输，也请展示一次 `"stream": true` 的运行，因为流式处理通过不同路径构建用量和成本。流式响应在用量产生之前就发送了响应头，因此请展示最后一个数据块上的 `usage.cost`：当请求带有 `"stream_options": {"include_usage": true}` 时，`/v1/chat/completions` 会发送该值；其他端点则在 `litellm_settings` 下设置 `include_cost_in_streaming_usage: true` 时发送；或者，当代理带有数据库时，展示 Admin UI 的 Logs 页面中该请求的行，或 `GET /spend/logs`
6. 对于 UI 更改，请添加更改前后的截图并注明页面名称
7. 如果用户通过编码工具（如 Claude Code 或 Codex）使用您的更改，请像用户一样驱动该工具，并添加该工具更改前后的截图，因为仅靠 `curl` 或无头运行无法展示用户所见

```bash
curl -sD - http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "your-model", "messages": [{"role": "user", "content": "hi"}]}'
```

当提供商报告其自身的用量或支出数字时，请在证明中将代理的数字与之对比

## 贡献 LLM 提供商集成

提供商相关的工作（新提供商、新参数、新的用量或成本字段）是最常见的贡献类型，也是 PR 最常被要求返工的地方。请遵循以下规则

**保留零价格。** 在 [`model_prices_and_context_window.json`](../../model_prices_and_context_window.json) 中，显式的 `0.0` 表示该计价操作是免费的。字段缺失或为 `null` 表示未指定费率，因此相关计算器可能使用回退值。例如，当未配置批量输入费率时，批量缓存写入会使用 `cache_creation_input_token_cost`（如果已设置），否则使用普通输入费率，然后应用批量折扣。普通输入费率为零，并不会使单独计价的缓存读取或写入变为免费。在替换回退值之前先测试 `rate is None`，因为 `row.get("cache_creation_input_token_cost") or fallback` 会丢弃有效的零值。即使字符费率为零，语音也保持按字符计价优先于按词元计价。如果两个费率都未配置，语音成本计算会抛出错误。其模型查找保留未设置的费率，而不是将兼容性默认值当作显式零价格。Perplexity 保留已配置的旧版搜索费率优先于当前搜索费率，包括零值。注册自定义价格时，`None` 表示保持现有费率不变，`0.0` 表示覆盖它

**在添加管道之前先寻找现有机制。** AI-SecurityGw 已经有通用路径，用于在端点、提供商转换和成本跟踪之间传递数据。为同一数据再手工打造第二条路径，是提供商 PR 在合并前被重写的一个常见原因。[`ARCHITECTURE.md`](../../ARCHITECTURE.md) 展示了各层所在位置，[`docs/adrs/`](../adrs/AGENTS.md) 中的决策记录解释了它们为何如此设计。例如，[关于提供商用量字段的 ADR](../adrs/adr_001_provider_usage_fields_ride_as_usage_extras.md) 介绍了提供商特定的用量字段如何到达成本跟踪。如果您找不到所需的机制，请在 PR 中说明，或在构建之前先在 [#pr-review on Slack](https://join.slack.com/t/litellmossslack/shared_invite/zt-3o7nkuyfr-p_kbNJj8taRfXGgQI1~YyA) 中询问

**从用量对象计费新的提供商用量字段。** 将该字段作为额外字段保留在用量对象上，并在该提供商的 `cost_calculator.py` 中读取它。没有该文件的提供商需要新增一个 `cost_calculator.py`，并在 `cost_per_token`（`litellm/cost_calculator.py`）中为其添加一个分支，该函数按提供商选择计算器。如果提供商的转换从命名字段构建 `Usage`，如 Anthropic、Gemini 和 Bedrock Converse 所做的那样，请也在那里传递新字段。流式请求会在 `ChunkProcessor.calculate_usage`（`litellm/litellm_core_utils/streaming_chunk_builder_utils.py`）中重建用量，该方法目前尚不像 Responses-to-chat 桥接那样复制额外字段（减去一个简短的排除列表），因此在它支持之前，请通过在那里命名该字段来为流式请求计费，就像 Anthropic 的 `inference_geo` 那样。对于自行报告请求费用的提供商，如 OpenRouter 在 `usage.cost` 中所做的那样，在任何计算器运行之前，从 `_hidden_params` 按该费用计费，除非部署设置了自己的价格。当该字段统计的是内置工具（如网络搜索）时，请将提供商添加到 `litellm/llms/__init__.py` 中的 `get_cost_for_web_search_request`，并且仅在现有闸门都不触发时，才在 `litellm/litellm_core_utils/llm_cost_calc/tool_call_cost_tracking.py` 中添加一个闸门。然后在证明中展示该字段在每个到达的端点上的成本，包括流式

**不要为了让内部实现更容易而改变调用方所见。** 每个端点都保持其所模拟 API 的 schema。`/v1/responses` 的调用方得到 `input_tokens`，`/v1/chat/completions` 的调用方得到 `prompt_tokens`，无论提供商发送了什么，也无论成本跟踪需要什么。作为额外键出现的提供商用量字段是可以的，因为它只是增加了一个键，但重命名、删除或改造端点定义的键则不行。为供给内部消费者而改造公共响应，会破坏该端点的所有用户

如果您的更改产生了架构决策，例如新的横切机制或有意与提供商 API 形态不同，请在同一个 PR 中向 [`docs/adrs/`](../adrs/AGENTS.md) 添加一份 ADR

## 本地构建与运行

### AI-SecurityGw 代理服务器

要在本地运行代理服务器：

```bash
# Install proxy dependencies
make install-proxy-dev

# Start the proxy server
uv run litellm --config your_config.yaml
```

### Docker 开发

如果您想自行构建 Docker 镜像：

```bash
# Build using the non-root Dockerfile
docker build -f docker/Dockerfile.non_root -t litellm_dev .

# Generate a master key. Requests send it as the bearer token
export AI_SECURITYGW_MASTER_KEY="sk-$(openssl rand -hex 32)"

# Run with your config
docker run \
    -v $(pwd)/proxy_config.yaml:/app/config.yaml \
    -e AI_SECURITYGW_MASTER_KEY \
    -p 4000:4000 \
    litellm_dev \
    --config /app/config.yaml --detailed_debug
```

## UI 开发

### 1. 设置本地 UI 开发环境

```bash
# Clone the repo (if you haven't already)
git clone https://github.com/YOUR_USERNAME/litellm.git
cd litellm

# Navigate to the UI dashboard directory
cd ui/litellm-dashboard

# Install dependencies
npm install

# Start the development server
npm run dev
```

### 2. 添加 UI 测试

如果您要添加**新组件**或**新逻辑**，必须添加相应的测试。

### 3. 运行 UI 单元测试

```bash
npm run test
```

### 4. 构建 UI

提交 PR 前请确保 UI 构建成功：

```bash
npm run build
```

本地 lint 和预算检查以 origin 当前的默认分支为基准。它们会从远程刷新该分支，而不是信任缓存的 `origin/HEAD`。若要有意与另一个分支或提交比较，请使用 `make check BASE_REF=<ref>` 或独立闸门的 `--base <ref>` 选项。显式指定的 ref 在本地获取后也可离线使用。如果没有覆盖值，远程元数据不可用会中止检查

## 提交您的 PR

1. **推送您的分支**：`git push origin your-feature-branch`
2. **创建 PR**：前往 GitHub，针对仓库当前的默认分支发起拉取请求。运行 `python3 scripts/default_branch.py --branch` 查看其名称
3. **填写 PR 模板**：清晰描述更改内容
4. **等待审阅**：维护者将审阅并提供反馈
5. **处理反馈**：进行要求的更改并推送更新
6. **合并**：一旦获批，您的 PR 将被合并！

## 获取帮助

如果您需要帮助：

- 💬 [加入我们的 Discord](https://discord.gg/wuPM9dRgDw)
- 💬 [加入我们的 Slack](https://www.litellm.ai/support)
- 📧 给我们发邮件：ishaan@berri.ai / krrish@berri.ai
- 🐛 [创建 issue](https://github.com/BerriAI/litellm/issues/new)

## 贡献什么

正在寻找灵感？请查看：

- 🐛 [适合新手的 issue](https://github.com/BerriAI/litellm/labels/good%20first%20issue)
- 🚀 [功能请求](https://github.com/BerriAI/litellm/labels/enhancement)
- 📚 文档改进
- 🧪 测试覆盖率改进
- 🔌 新的 LLM 提供商集成

感谢您为 AI-SecurityGw 做贡献！🚀
