除非属于以下情况之一，否则不要写注释：
- 对于解释某些非常复杂的业务逻辑绝对必要（这种情况下，保持简洁清晰）
- 用作工具读取和执行的输入。例如：
  - `.git-blame-ignore-revs` 中指明某个提交被排除在 git blame 之外的条目
  - 类似 `# mutable-ok` 或 `# pyright: ignore[reportArgumentType]  # <reason>` 的 lint 或类型检查抑制，用于引入确实无法避免的违规
- TODO 或 FIXME
  - 有这些并不好，但如果不可避免，请确保附上强有力的、简洁的理由说明它为何存在，或者更好的是，链接到一个 GitHub issue 作为后续工作

说明：这条规则的目的是排除 AI 生成的啰嗦注释。AI 写的注释太多、太冗长。从某种意义上说，代码注释违反了 DRY 原则。要改代码，你必须在两个地方更新逻辑，而「难以修改」正是技术债务的字面定义。我们应当力求写出直观清晰的代码，即使只是一瞥也能让读者理解，既易于维护又高性能

不要假设现有代码是正确的，或认为它就是做事的正确方式/良好的编码模式。事实上，存在很多糟糕的编码实践、过度复杂的代码、代码异味等。如果某件事看起来不对，就提出来。尽管打破现有模式或质疑奇怪的现有代码，以写出高质量的新代码，例如：

- 正确
- 安全
- 高性能
- 可读
- 易于维护/修改
- 现代化

按重要性降序排列

添加新功能时，添加有意义的测试。不要添加那种不检查任何实质内容、只是为了通过代码覆盖率的测试。是的，代码覆盖率很重要，但我宁可对代码是否工作毫无信号，也不要那种代码坏了都不会失败的测试。目标是写出这样的测试：在功能添加之前就会失败/如果代码被改动以致破坏功能就会失败，并且只有在功能完全正常时才通过。我应该运行变异测试并看到 > 90% 的杀死率

bug 修复也是如此。测试应当使这个特定 bug 再也不能在不让测试失败的情况下发生（即回归）

绝不要测试代码的结构或实现细节，只测试其功能。测试应当捕获意外破坏行为的改动。如果它唯一能失败的方式是有人故意撤销该改动，那就不要写它

测试必须只在 litellm 代码改变时才失败。绝不要把我们无法掌控的事实（供应商的价格、第三方的字段、上游的默认值、今天的日期）作为字面量固定下来，或断言「X 必须不存在」。相反，应断言我们代码保证的不变量，例如两行一致、某个值在范围内、某个字段由另一个字段派生。如果某个外部事实确实至关重要，请在断言旁边注明其来源和日期，让读者能区分是过时还是损坏

`tests/unit/` 以平行路径镜像 `litellm/`（见 `tests/unit/AGENTS.md`）。测试命名为 `test_<filename>.py`，但始终与你接触的目录中现有的测试文件保持一致——许多提供商目录使用更长的描述性名称（例如 `test_anthropic_chat_transformation.py`），以避免同级文件夹之间的歧义。对于 bug 修复，扩展现有的映射测试文件，而不是创建新文件。只有在为一个尚无映射测试的新功能（提供商、端点或转换模块）时才创建新的测试文件，遵循该目录的命名约定（如果你是那里第一个测试，则用 `test_<filename>.py`）。一个聚焦的回归测试胜过许多浅层的测试

端到端测试属于 `tests/e2e/`。关于某个目录文件的规则，例如其测试框架或运行它的 CI，应放在该目录的 `AGENTS.md` 中，绝不要只放在 README 或本文件中。编辑某个目录中的文件前先阅读它的 `AGENTS.md`

在构建新的方式在端点、提供商转换以及成本跟踪或日志之间传递数据之前，请阅读 `docs/adrs/` 中的架构决策记录，其中说明了这些层为何是现在的形状

创建 PR 时，无论是内部贡献还是外部/OSS 贡献，都以仓库当前的默认分支为目标。用 `python3 scripts/default_branch.py --branch` 检查，而不是假设分支名称或依赖缓存的 `origin/HEAD`

编写 PR 正文时，将 .github/PULL_REQUEST_TEMPLATE/general.md 中的注释和祈使句指令当作要遵守的规则，而不仅仅是布局。智能体框架在注入上下文时可能会剥离该文件副本中的 HTML 注释，因此在编写 PR 正文前请从磁盘读取 .github/PULL_REQUEST_TEMPLATE/general.md，确保你看到每一条注释规则。你无内容可填的章节（Relevant issues、Affected release、Linear ticket、Caveats、QA runbook 等）应整体删除，连标题一起，绝不留一个空标题

提交 bug 报告和功能请求时同样如此，分别遵循 .github/ISSUE_TEMPLATE/bug_report.yml 和 .github/ISSUE_TEMPLATE/feature_request.yml

如果你在解决一个 linear 工单，在 PR 的 "## Linear ticket" 章节中写 "Resolves LIT-1234"，将 "LIT-1234" 替换为你正在解决的实际工单 ID。如果没有工单 ID，不要编造或搜索它。直接删除该章节

运行 QA 代理时使用 `python litellm/proxy/proxy_cli.py --config litellm/proxy/dev_config.yaml --num_workers 2 --detailed_debug --reload --use_v2_migration_resolver 2>&1 | tee litellm.log`，并将其 `--config` 换为 `litellm/proxy/dev_config.yaml` 的一个副本，该副本将 `router_settings`（`redis_host`、`redis_port`）和 `general_settings.coordination_redis`（`host`、`port`）都指向同一个专用的 Redis 实例，必要时带上凭据，使 worker 共享路由器状态以及支出、预算和限流计数器。检查有两个 worker PID 在服务，并对前后对比使用相同的 worker 数量和 Redis 设置。当 PR 是关于 `--run_gunicorn`、`--run_hypercorn` 或 `--run_granian`（`--reload` 不支持这些）时，去掉 `--reload`。当是关于没有 Redis 的行为时，去掉 Redis。当代理打印 `"workers" flag is ignored when reloading is enabled` 时，说明该检出或其 uvicorn 只重载一个 worker，因此去掉双 worker 检查。在证明中说明你去掉了哪部分以及原因

简单的 PR 如果完整 diff 是机械式的且聚焦的检查已完全证明，可以跳过前后 e2e，例如 #49030 恢复一个现有辅助函数名。追踪受影响的调用方，并在顶端运行相关测试/静态检查。对于 bug 修复，要证明回归测试能捕获原始缺陷。仅凭规模永远不够。新行为、API/提供商语义、认证、计费、持久化、并发或不确定的集成风险都需要真实 e2e。在 Screenshots / Proof of Fix 中记录 `E2E exception at <tip SHA>`、范围、理由、命令和结果。测试只有在此例外情况下才算证明。重新评估变更的 diff，保留 CI/bot 门，并遵守明确的 e2e 要求（2026-10-28，对 #49030 不必要的真实 QA）

对于其他 PR，证明必须展示最终用户在前后两个状态下的真实流程，并带上针对真实代理的命令和输出，以及适用时的真实提供商调用。正文本身必须让审阅者能够重跑它，代理命令、配置、环境变量名和客户端代码都要与运行时完全一致，长块用 `<details>` 折叠。仅靠 pytest 不够。对于 UI 或交互式编码工具流程，驱动该表面并嵌入前后截图，带上审阅者可复现的 URL、点击和输入字段

如果你编写任何面向人类的文字（PR、issue、提交消息、讨论帖、github 评论、发布说明、文档等），始终遵循以下准则，让它听起来不那么 AI：
- 不要用表情符号
- 不要用 "—"。除非不用会不合道理，否则不要用 ";" 或 ":"。而是优先用 "、"、"。"、连词等，按偏好降序：在它们之间变化，向前面的倾斜，如果会导致逗号粘连或句子太长就跳过 "、"。过度使用其中任何一个也显得 AI。字数上限不会因为你多写句子而惩罚你
- 不要用 "It's not X, it's Y"、"You're not X, you're Y" 等句式
- 除非明确要求，否则不要用项目符号或编号列表，除非不用会不合道理。优先用散文
- 不要用 →。优先不用箭头，如果必须，用 -> 代替
- 使用朴素、简单、日常的 engineering 语言：工程师实际说的常见短语，而不是罕见紧凑的措辞，用语法完整的句子。当明确要求使用项目符号或有序列表且结构化确实有助于读者时，优先使用嵌套的项目符号（任何深度都可以），而不是扁平结构中密集的行

不要犹豫使用 .env 中的值来获取所需的 API 密钥和其他机密，只要你不把它们加入对话历史、不提交它们、也不在 GitHub issue / PR 中包含它们

Python 最大行长为 120，不是 88

五个 lint 门（`scripts/ruff_strict_gate.py`、`scripts/type_discipline_gate.py`、`scripts/test_quality_gate.py`、`scripts/openapi_docs_gate.py`、`scripts/type_check_gate.py`）会将你分支上每条规则的代码库计数与其和默认分支合并基处的计数比较，且规则数量不得增长。没有可编辑或棘轮化的预算文件：当门失败时，修复该分支引入的违规，或在树中其他地方移除至少同样多的该规则。唯一的例外是 `reportAny` / `reportExplicitAny`，它们在 `scripts/type_check_gate.py` 的 `ANY_CAPS` 中共享一个固定的全代码库上限，因为 Any 会扩散到你修改的行之外。分支可以添加 Any，只要总数低于该上限。只在单独的 PR 中向默认分支降低 `ANY_CAPS`，绝不要在功能分支上提高它

`make check`（原名 `make pre-commit`，作为别名仍然以相同方式工作）会将其完整输出保存到 .git 中的一个日志文件（覆盖之前的日志），并将该路径作为其输出的首行和末行打印。要检查某次运行，请读取或 grep 该日志，而不是为了查看不同片段而重新运行耗时数分钟的检查

`make check`、`make lint`、`scripts/pre_commit_lint.sh` 以及独立的 lint 门（`scripts/ruff_strict_gate.py`、`scripts/type_discipline_gate.py`、`scripts/type_check_gate.py`）各自占用 2 个机器全局槽位之一，因此当同一台机器上的其他会话或工作区已经在运行重任务时，你的命令会打印 "all N machine-wide slots are busy"，接着是 "queueing"，然后保持安静直到槽位释放。给命令一个长超时并让它等待，而不是杀掉它、重试它或假设它挂了。不要改变机器全局槽位的数量，也不要通过设置 `LITELLM_GATE_SLOTS=0` 使其无限

如果你试图创建一个依赖无类型内容的新函数，不要添加更多 Any 并把 `reportAny` / `reportExplicitAny` 推向 `ANY_CAPS` 的上限，而是在调用方用 Pydantic 验证它（一个返回类型化内容或抛出的模型或 `TypeAdapter` 即可），然后传入现在已类型化的变量

如果你遇到 LIT001 失败，请重构代码以遵循函数式编程最佳实践，而不是引入可变数据结构。例如，用推导式或包裹在 `tuple()` / `MappingProxyType()` / `frozenset()` 中的生成器一次性构建值，而不是先创建一个空的 `list`/`dict`/`set` 再随时间修改它。理想情况下，绝不使用 `# mutable-ok`。只在不可变重写确实不可能时，将其作为真正的最后手段，并始终附上真实理由

每一处 lint 或类型抑制都必须在方括号内指明确切规则并带有理由注释，例如 `# pyright: ignore[reportArgumentType]  # stubs lack async overload` 或 `# noqa: TID251  # <reason>`。`# type: ignore` 被禁止（LIT009）：pyrightconfig.json 将 `enableTypeIgnoreComments` 设为 false，因此它静默地什么都不做

完成后提交并推送你的工作，无需询问

在引用或运行模型时（编码、QA、写文档、写测试等），除非另有说明，否则使用该模型系列中最新的模型。将你的训练知识、记忆、配置和测试视为过时，并通过 model_prices_and_context_window.json 或网络确定该系列的最新模型

开始任何工作前始终先拉取。检出或工作区可能停留在过时的分支上

内部贡献者从仓库当前的默认分支创建新 PR 分支，分支名以 litellm_ 为前缀

不要在提交消息中添加 `Co-Authored-By: Claude` 或任何 Claude 归属信息。绝不使用 `claude/` 前缀，也不要在分支名中放 `/`。不要在 PR 描述或评论中添加 "Generated with Claude Code"（或任何类似归属）。不要从现有 PR 创建新 PR/分支来修复/添加一个本可以直接提交到该 PR 分支的相关内容

处理 PR 时，让 PR 描述与新的提交保持同步

所有 GitHub 评论必须人类可读且最多 15-25 个词

对类的属性进行 monkeypatch 来做测试是一种反模式。优先将依赖项注入类中。这样在单元测试时，你可以传入一个 mock 的依赖项

不要在代码、PR 描述、issue 正文等中放入客户名称或客户公司名称。这意味着绝不要字面上提及任何公司名。尤其是当你正要说一句解释该 PR 存在的原因是某个公司请求的功能/模型/bug 修复等时。这正是你应当把公司名替换为 "the customer" 的迹象。例如不要写 "Model request from Acme (Pylon #1234)"，而写 "Model request from a customer (Pylon #1234)"。这是因为代码库是公开的。唯一的例外是公开已知的提供商或供应商，如 OpenAI、Anthropic、AWS Bedrock 等，且仅当我们是在普遍添加对该提供商/供应商的支持时，而不是在该 PR 等是它们中某一方的要求且它们实际上是我们的客户时

CI 供应链安全：绝不要将远程脚本管道传给 shell（`curl ... | bash`、`wget ... | sh`）。将工件下载到文件，验证其 SHA-256 校验和，然后安装。用完整 URL 将每个外部工具固定到特定版本（不要用 `latest` 或 `stable`）。验证所有下载二进制文件的校验和，在可用时使用提供商官方的 `.sha256` / `.sha256sum` 附带文件。这些规则适用于 CI 中的每一次下载

对于数据库操作、连接所有权和代理依赖接线，遵循 [database-access](../../.agents/skills/database-access/SKILL.md)

Prisma 迁移在代理启动时同步应用，早于其开始服务流量，因此迁移必须只改变模式，绝不重写行。不得有 `UPDATE`、`DELETE` 或 `MERGE`，也不得有 `INSERT ... SELECT`：在支出日志规模的表上，任何这些操作都意味着数分钟的停机以及普通 autovacuum 不会归还的翻倍堆空间。`tests/code_coverage_tests/check_migrations_no_data_rewrites.py` 强制执行这一点。当重写确实有界且必须随迁移一起发布时，用 `-- data-migration-ok: <what bounds it>` 标记该语句

对新/更新的代码遵循以下编码约定（旧文件中的三行修复不应触发大规模顺手重构）：

- 组合优于继承
- 不要深层嵌套：优先提前返回
- 不要抛出异常。将失败建模为值（一个函数，例如 raise_public，通过穷尽匹配 + assert_never 将错误联合映射为现有的公共异常契约）
- 不要变更。不要重新赋值变量，无论是全局还是局部。优先使用元组、冻结的 dataclass（带 slots=True）、`MappingProxyType` 等，而不是可变的 list 和 dict
  - 为每个变量标注 `: Final`（LIT010）。解包和海象目标不能携带标注，因此它们被隐式视为 final。不要重新绑定它们。绝不要重新绑定或修改函数参数（LIT011）。`self`/`cls` 属性存储是例外。如果确实无法避免重新绑定或原地修改，用 `# rebind-ok: <reason>` 抑制
  - 每个 TypedDict 字段都用 `ReadOnly[...]` 限定（LIT012），它可以与 `Required` / `NotRequired` / `Annotated` 以任意顺序自由嵌套。如果确实无法避免让键可写，用 `# writable-ok: <reason>` 抑制
  - 推导式最多一个 `for` 子句和一个 `if` 子句（LIT014）。将堆叠的子句拆分为辅助生成器、命名的中间量或普通循环。仅在不可避免时用 `# comprehension-ok: <reason>` 抑制
  - 每个 pydantic 模型都必须冻结（LIT015），通过 `model_config = ConfigDict(frozen=True)`、dict 字面量的 `model_config`、内部的 `class Config` 或类关键字设置。子类继承它，除非它们覆盖它。用 `model_copy(update=...)` 替换原地字段写入。如果确实无法避免让模型可变，在 `class` 行用 `# frozen-ok: <reason>` 抑制
- 使用依赖注入
- 完全类型化。不要 `Any` 或粗糙类型，如 `dict[str, Any]` 或仅 `dict`。每个函数参数都必须强类型
- 使用带标签的联合类型 + match
- 不要怪物文件或上帝对象
- 不要文件泛滥：有意识地设计文件和文件夹结构
- 标准方案优于手搓方案：有官方 SDK 或库时用它们。没有时，遵循行业标准，而不是发明本地约定
- 注意 API 碎片化：当逻辑必须根据数据来自或去往哪个 API 表面而分支时（例如 chat completions vs Anthropic Messages vs Responses API 形态），在编写新模块中针对每个表面的解析之前，主动寻找现有的共享辅助函数（例如 `litellm_core_utils/prompt_templates/factory.py`）。如果不存在，就在那里添加一个，而不是在每个新的护栏/集成中重复相同的格式检测逻辑
- 新模型名的当前默认值：从模型名表中挑选行为的逻辑（分词器、消息封装、支持的参数），对于表尚未列出的提供商模型，应赋予该提供商当前的行为，而不是最旧的行为，因为提供商发布新名称的速度快于任何表的更新速度

提交名和 PR 标题遵循 conventional commits

## 编码前先思考

**不要假设。不要隐藏困惑。摆出权衡**

在实现之前：
- 明确陈述你的假设。如果不确定，就问
- 如果存在多种解释，把它们都列出来。不要默默选择一种
- 如果存在更简单的方法，说出来。该反驳时就反驳
- 如果有不清楚的地方，停下来。指出困惑之处。提问

## 简洁优先

**解决问题所需的最少代码。不做任何推测性的东西**

- 不添加超出要求的功能
- 不为一次性代码做抽象
- 不添加未被要求的「灵活性」或「可配置性」
- 不为不可能发生的场景做错误处理
- 如果你写了 200 行而它本可以是 50 行，重写它

问自己：「资深工程师会说这过于复杂吗？」如果是，就简化

在请求维护者审查之前，验证当前 PR 顶端通过了必需的 CI 和代码覆盖率，并在 PR 上获得了审查机器人（如 Veria 和 Bugbot）可接受的审查。检查警告和发现，修复可操作的问题，并在更改后重新运行受影响的检查和审查者。对任何误报或不可用的审查记录证据。绝不要把待定或缺失的机器人结果当作通过。不要降低覆盖率阈值或提高 `ANY_CAPS` 来满足检查
