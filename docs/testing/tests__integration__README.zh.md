# 集成契约

这些测试使用一个运行中的网关、PostgreSQL 和 Redis，并配有一个自有的本地上游。CircleCI 拥有该套件，`.github/workflows/test-integration.yml` 会在 GitHub Actions 上针对 `run-ci` pull request 和定时 main 运行，通过 `run_integration.sh` 运行相同的分组。测试按行为分组，不自动重试测试，也不回退到付费提供商调用

`database/test_roi_observed.py` 中的 ROI 数据库契约在 CircleCI 的 `roi-database` Postgres 作业中，作为普通 pytest 在 `run_integration.sh` 之外运行。该作业使用 `roi-postgres` 标记上传覆盖率。这些契约拥有临时数据库，并且只对外部提供商传输做脚本模拟

`sdk/test_redis_cluster_iam_auth.py` 中的 Redis 集群 IAM 契约会启动自己的 `redis-server` 并模拟云凭证客户端，因此 CircleCI 的 `sdk` 分组会先安装 `redis-server` 再运行它们

`cost` 分组由 `cost_calculation/cases/<provider>.py`（由 `cost_calculation/catalog.py` 收集）下的 `CostTrackingTestCase` 字面量驱动，配合 `cost_calculation/cost_map.py` 中的脚本化成本映射。每个用例都有名称、契约 ID、成本映射模型、可选部署覆盖、请求体、带标记的响应以及精确或重新计数的期望。请求体使用 `$MODEL` 表示已注册的代理模型，响应使用 `$REQUEST_ID` 表示每次运行的场景 ID。要添加一个用例，当模型是新模型时添加成本映射条目，添加请求体和精确的提供商响应数据，并添加手工计算的期望值。上游会为 `/<scenario_id>` 下的任意路径提供每个已存储的响应，而测试自有的成本映射通过 `LITELLM_MODEL_COST_MAP_URL` 在回环上提供

使用 `tests/integration/run.py management`、`accounting`、`database`、`providers`、`extensions`、`mcp`、`sdk` 或 `cost` 来运行选定分组。分组到目录的映射是 `run.py` 顶部的 `GROUPS` 字面量；新目录需要在 `run.py` 中有 `GROUPS` 条目，并在 `_support/manifest.py` 中有 `OWNED_DIRECTORIES` 条目。将 `INTEGRATION_WORKERS` 设为大于 1，即可在 pytest-xdist 下运行某个分组。每个由多个工作进程运行的分组都会给每个工作进程分配私有数据库、Redis、脚本化上游进程、模拟提供商和代理，并在需要时配有对等端和只读数据库角色。在该模式下没有选择加入列表，也没有共享的代理、上游、数据库或 Redis：`run_integration.sh` 不会启动它们，也不会把它们的地址交给运行过程，因此测试只能访问自己工作进程的服务。pytest 控制器拥有这些服务，并在工作进程失败后关闭它们。它们的用例在 CircleCI 按时长拆分选中的文件内使用 pytest-xdist 负载组。模块和类夹具会自动分组，因此作者无需调度标记。函数夹具仍可独立调度。为每个用例拥有独立可变汇聚点的测试应使用函数夹具，这样共享的模块夹具就不会将它们串行化或共享待处理的观察结果。嵌套的运行框架探测会丢弃父级运行的分区、工作进程和结果设置，然后提供自己的选择。MCP 保留其显式负载组。自动分组后缀会从 JUnit 和执行记录中移除，以保留用例身份。自有代理辅助函数会等待每个已配置且存活的工作进程返回健康响应后才让出。串行运行保留所提供的部署，包括路由一致性运行。将 `INTEGRATION_PROXY_URL`、`INTEGRATION_UPSTREAM_URL`、`INTEGRATION_MASTER_KEY` 和 `DATABASE_URL` 设置为隔离的测试部署。当该部署运行多个代理工作进程时，将 `INTEGRATION_PROXY_WORKERS` 设置为相应数量，这样先写入模型再调用它的测试会等待配置重载间隔，这是线路上暴露的唯一跨工作进程收敛边界。运行器会显式选择新的域目录；旧版 OCI 和 sandbox 选择保持独立

Management、MCP 和 accounting 还需要 `INTEGRATION_PEER_URL`、`REDIS_HOST` 和 `REDIS_PORT`。在多个工作进程下，每个工作进程都会获得第二个直接寻址的代理，只共享该工作进程的存储；单工作进程运行则使用 `run_integration.sh` 启动的两个代理。仅用于测试的 CLI 包装器会提供企业路由权益，遵循现有行为套件的约定。它不具备许可证验证资格；请使用单工作进程且无 reload 运行它

生成的生命周期模型使用 20 个示例、8 个步骤、生成与收缩，每个示例都有隔离资源。HTTP 操作上限包含生成与收缩，但清理除外。本地资格验证默认使用种子 4106601 和规范顺序；CircleCI 从检出的修订和 workflow ID 派生探索与排序种子。排序种子会打乱文件、作用域夹具配置和每个配置内的用例。排序会在依赖允许的情况下保持共享的模块和类配置在一起。带有自身模块参数的依赖夹具仍可能重建外层配置，并且每个用例都会保留

CircleCI 使用其内置的 `circleci tests split --split-by=timings --timings-type=filename`，依据上传的 JUnit 时长分配测试文件。每个文件都留在单一节点上，保留其模块和参数化夹具。作业默认使用一个节点。并行时应使用能让完整作业（包括设置和清理）保持在二十分钟内的最小节点数。已经在单节点上达到该目标的分组继续保持单节点。Management、accounting、providers 和 management replica 目前使用四个节点。Extensions 使用八个节点；database 和 MCP 使用两个，快速套件使用一个。没有作业配置为超过八个节点。单个慢文件仍可能决定套件的运行时；请沿独立的夹具边界拆分该文件，而不是增加节点

每个节点在应用 CircleCI 分配的文件列表之前都会收集相同的候选文件。其执行记录保留候选清单以及选中、通过和跳过的用例。空的文件分配列表会产生空分片，而不是全套件回退。每个并行分组都有一个依赖的普查作业，用于拒绝空候选清单、缺失分片、遗漏用例和重复执行。标准运行和副本运行保留独立的工作区记录

未来基于变更的选择应放在按时长拆分之前。将选定分组的文件或节点 ID 传给 `run.py <group> --list` 以列出其文件，然后把这些文件名交给 CircleCI。在每个节点上使用 `--shard-files <CircleCI-output-path> --shards <count> --shard-index <index>` 运行相同的候选选择。普查会对比执行与候选清单，而全套件运行仍是默认。CircleCI 根据时长历史决定调度；时长数据从不选择或省略候选。使用 `--seed` 和 `--order-seed` 复现测试生成和顺序。已安装的 Hypothesis 版本、设置、种子和收集顺序会与执行清单一起记录

未来的选择器必须在没有候选适用时显式跳过某个分组；省略位置参数候选意味着运行完整分组。在默认分支和定时工作流上保留完整运行，并且当共享夹具、CI 配置或未知依赖发生变化时，选择完整的受影响分组

通过 `_support/upstream.py` 复用现有的罐装提供商处理器。它会拒绝内部请求字段，并暴露实际收到的请求以便独立断言。立即注册每个创建的资源以便清理，保持期望值独立于生产计算，并断言回读以及变更的运行时效果

自有代理默认禁用 `.env` 加载。测试 dotenv 行为的契约可以在其自有环境中显式设置 `PYTHON_DOTENV_DISABLED=0`。运行器会丢弃继承来的 `*_API_KEY` 变量，因此需要它的契约会在自有环境中设置合成值。显式的临时写入器数据库会丢弃具有不同数据库名的继承读取器；当契约需要配对读取器时，请同时传入两个数据库 URL。数据库中继在拆卸时关闭监听器、活动连接及其事件循环。上游启动失败会在返回失败之前回收子进程。自定义子进程、直接 SQL 和后台任务仍需要在测试中有明确的所有者

自有代理工作进程会在应用启动前配置一个 32 线程的执行器，同时保留额外的工作进程启动钩子。被持有的同步提供商调用不得在故障爆发的其余部分开始之前耗尽依赖 CPU 的执行器上限。代理入口点在 `main` 内部导入 LiteLLM，因此派生的工作进程会在导入应用之前开始监督。工作进程健康检查默认有五秒截止时间，所以 uvicorn 会杀掉暂停超过该时间的工作进程。测试绝不会自行向代理进程发信号。`OwnedProxy.kill_worker` 会向某个工作进程发送 SIGKILL，并在其替代进程以自身 pid 响应就绪后返回；`replacing_worker` 对必须发生在爆发中途的 kill 做同样的事；`suspended` 会暂停某个工作进程或监督进程，这仅对以 `healthcheck=WorkerHealthcheck.LENIENT` 启动的代理有效。`replacing_worker` 产出的 `kill()` 会在工作进程死亡后立即返回，因此测试可以立刻释放它仍在存活工作进程上持有的请求。Uvicorn 可能需要一个完整的工作进程健康检查才会注意到死亡，因此该阻塞会等待监督进程回收工作进程，并且只在其退出时等待替代进程。非代理的辅助进程通过 `stop_child`、`stop_processes` 和 `stop_process_group` 停止，并通过 `paused` 暂停。`scripts/check_test_quality.py` 规则 TQ010 拒绝在 `tests/integration` 下除 `_support` 之外的任何位置使用原始 `os.kill`、SIGKILL / SIGSTOP / SIGCONT、`.kill()`、`.terminate()`、`.suspend()` 或 `.send_signal()`，TQ011 拒绝用固定数字限制经过时间的断言。请改用 `_support/timing.py` 绑定时长，相对一个测量得到的对照或注入的延迟。`run.py` 会在启动 pytest 之前测量本机导入代理应用所需的时间，把它记录为结果旁的 `boot-calibration.json`，并导出为 `INTEGRATION_IMPORT_SECONDS`。就绪截止时间、优雅停止和默认单测试超时都是该测量值的倍数（`_support/budget.py`），因此较慢的机器会获得更长的预算，双工作进程代理的就绪截止时间会是单工作进程的两倍。就绪要求工作进程身份有响应且仍存活，并且有一个被明确识别的自有监听器。无法读取的 socket 记录不能用于确认所有权。崩溃测试用 `TaskGroup` 拥有自己的客户端任务，在 `finally` 中释放被持有的对等端，并验证目标工作进程确实死亡。要求两个工作进程都有流量的测试会显式准备该流量，而不是依赖操作系统负载均衡，例如在一个工作进程被暂停时发送每一半流量

运行框架在监听该端口的服务器启动之前挑选的任何端口都来自 `_support/ports.py` 中的 `allocate_port()`。这覆盖自有代理、脚本化上游、模拟提供商、OTLP 汇聚点、数据库中继和 Redis。自己绑定端口 0 并保持该 socket 的服务器（例如没有端口的 `wire_server`）无需分配。每个 pytest 进程通过持有系统临时目录中每个区块的独占锁文件，在 10000 到 32767 之间申领一个含 200 个端口的区块，因此同一台机器上的两次运行（例如并行 worktree）绝不会共享区块，并且进程退出时操作系统会释放锁。该范围高于固定服务端口，低于 Linux 和 macOS 的临时端口范围，因此端口 0 绑定或出站连接永远不会落入某个区块。区块内的端口按顺序发放，并且一次运行中绝不会重复发放；运行框架之外已经占用的端口会被跳过；用完区块的进程会申领下一个空闲区块。在同一端口上重启服务器的测试应提前分配该端口，而不是从第一个服务器读回。`scripts/check_test_quality.py` 中的 TQ012 拒绝在 `tests/integration` 下任何位置从端口 0 绑定读回端口

CircleCI 工作流会启动自己的数据库和 Redis，将测试阶段的出站流量限制到其自有服务，并写入 JUnit 和已执行节点清单。缺少设置、清理失败或选中的测试既没有通过调用也没有跳过，都会导致资格验证失败。被跳过的节点列在 `execution.json` 的 `skipped` 下，因此跳过原因同时就是未修复 bug 列表。`run.py` 中的 `GITHUB_FILES` 列出了从 `run_integration.sh` 选择中排除的文件

不存在手工维护的测试用例列表。位置参数是该分组中的一个文件或其中的 pytest 节点 ID（`path::test[param]`），因此参数化文件中的一个单元格可以单独运行。只有当 pytest 失败、收集出错或选中的文件收集到零个测试时，运行器才会失败。较旧的测试仍带有 `@pytest.mark.covers(...)` 装饰器；该标记保持注册以便它们能被收集，但 ID 不会与任何东西核对，新测试不应使用它。GitHub Actions 覆盖率普查会读取 `run.py` 中的 `GROUPS` 字面量，并把定时分组中每个 `tests/integration/<directory>/test_*.py` 文件视为由 CircleCI 拥有

提供商哨兵目前使用受控服务器，而不是实时录制。提供商分片还会针对变更的请求、耗尽的交互、遗留交互和无提供商连接运行现有的严格回放控制。未来的录制场景必须使用该仅回放实现；缺失录制不能回退到真实提供商。`GET /__observations` 返回自上次 `DELETE /__observations` 以来上游记录的所有请求，读取它不会清空它。一个 autouse 夹具会在每个测试前重置它，因此需要在阶段之间清空记录的测试会自行发送 DELETE。断言某个请求从未到达上游时，要在同一份读取上断言之后发送的请求确实到达了上游，这样“不存在”就不会因为日志为空或被重置而通过

`translation/` 中的翻译测试使用一个共享的模拟提供商，比较精确的提供商请求和 LiteLLM 响应；其规则见 `translation/README.md`

夹具只能包含合成数据。请将私人事件记录和源文档排除在代码、夹具、日志和 PR 描述之外

数据库用例拥有自己的临时 schema、角色、约束和代理进程。它们通过 PostgreSQL 锁观察证明读取器与写入器的执行差异，演练真实的事务等待限制，并在到达数据库失败后验证回滚

Accounting 用例会把持久化的输入和输出成本分量与字面量费率比较，包括零价和默认价格。缓存状态模型断言实际的上游调用、响应身份以及每一项持久化收费。生成的 accounting 测试有 180 秒的测试限制，以适应异步支出写入器

提供商契约使用合成凭证和本地协议对等端演练真实的 TCP 请求。S3 验证器使用独立实现的公式、已公布的已知答案向量、固定签名时钟以及故意无效的签名请求。Bedrock 用例会清除环境中的 AWS 凭证来源，并检查字面量模型路径、加载的角色引用、STS 请求和仅 bearer 的行为

CircleCI 使用其文件时长拆分器在四个隔离节点上运行 providers。每个节点拥有自己的服务。依赖的 providers 覆盖率作业会对照候选用例清单验证全部四份执行记录，并拒绝缺失、重复、失败或不完整的执行。节点分配到的文件名会保存在其执行记录旁的 `node-files.txt` 中

流式检查会发送真实的 HTTP 传输块，包括单字节分片、碎片化工具、不完整传输和取消屏障。它们断言有意义的文本、工具参数、最终用量和持久化成本。Redis 恢复用例拥有独立的数据库和 Redis 进程，使用受支持的一秒熔断器恢复设置，等待真实订阅者，并验证重启后 Redis 中的响应数据。CircleCI 为该额外进程复用现有的 Redis 镜像；测试期间绝不会拉取镜像

`messages_endpoint/` 目录包含 `/v1/messages` 端点契约：`providers/` 下的原生提供商后端（`anthropic`、`bedrock`、`gemini`）以及顶层的转换桥（`responses_bridge`、`chat_bridge`）。它在 providers 分片中运行；`run.py` 会在每个已调度目录下递归选择测试文件

sdk 分片让 SDK 自身的 HTTP 客户端直接对本地协议对等端运行，路径中没有网关，因此这里的用例只有在客户端库或其线路行为发生变化时才会失败。HTTP/2 用例会运行一个 hypercorn TLS 对等端，通过 ALPN 提供 h2 和 http/1.1，在关闭和开启 `LITELLM_HTTP2` 的情况下分别驱动同步和异步 httpx 处理器，并断言客户端和对等端在线路上观察到的版本。只有当测试不需要代理或数据库时才把它放在这里。CircleCI 像其他分片一样为该分片启动本地 Redis，因此需要真实 Redis 服务器的 SDK 侧缓存用例也属于这里；触及网关的用例应放在其他分片之一

extensions 分片使用内置的通用回调和防护栏传输。它检查回调关联和凭证排除、防护栏重写与拒绝、保留的 OpenAI 消费者以及 A2A 线路版本。CircleCI 在八个 xlarge 节点上运行它，使用其文件时长拆分器。每个节点用四个 pytest 工作进程运行分配到的文件，每个工作进程拥有自己的数据库、Redis、上游和代理。依赖的覆盖率作业会对照候选用例清单验证全部八份执行记录。测试绝不能假定存在一组特定的同级文件

security 分片在一台 xlarge 机器上使用四个 pytest 工作进程，与每个多工作进程分组一样，每个都有自己的隔离服务。路由扫描对每次调用使用新的 HTTP 客户端，只共享 TLS 校验上下文，因此认证和响应 cookie 不会在调用方之间交叉。canary 装置提供自有的 OpenAI 和 Anthropic 端点以及合成凭证，并拒绝任何外部出站尝试

两个 mcp 节点拥有各自独立的服务，并使用与 providers 和 extensions 相同的用例普查。两个节点完成后，它们的覆盖率数据会合并为一份 MCP 报告。每个节点都针对每个测试自有的 SDK 对等端运行 MCP 网关（`_support/mcp.py`）：streamable HTTP、SSE 和 stdio 对等端，一个 OpenAPI 规范应用，以及一个 OAuth 2.1 授权服务器模拟服务。每个对等端都会记录收到的请求，这样测试可以断言到达对等端的内容，而不仅仅是代理回答了什么。该分片在设置 `INTEGRATION_WORKERS` 和 `INTEGRATION_COVERAGE=1` 的情况下运行，这会在 `coverage run --parallel-mode` 下启动每个工作进程的代理和对等端，限定在 MCP 模块，并把 `coverage.txt` 和 HTML 报告与作业产物一起保存。`mcp_coverage.toml` 通过 `sys.monitoring` 测量代码行，因为分支测量所需的 CPython 3.12 追踪函数会让一个被覆盖的代理就绪时间大约变为四倍。因产品错误而失败的测试会用 `pytest.skip("BUG: <symptom>")` 跳过，这样 `execution.json` 中的跳过列表就是未修复的 MCP bug 列表

浏览器契约位于 `tests/e2e/ui/tests/integrationCritical`，并且只通过 `tests/e2e/ui/integration.config.ts` 运行。预期的浏览器结果列在该目录的 `expected.json` 中，并由 `.circleci/scripts/verify_integration_browser.py` 检查。CircleCI 浏览器分片会构建检出的仪表板，用该构建启动自有代理，并验证一个精确的浏览器结果，不重试也不跳过。默认的 Playwright 选择会排除该目录。聚焦的项目流程会断言提交后的创建和清除值、全新 SQL 状态，以及在保留模型限制的同时实际被阻止/恢复的服务

两个常开的 `-replica` CircleCI 作业（management、database）以副本模式运行各自分组，其中每个代理都通过真实的 `litellm_writer` 角色和真实的只读 `litellm_reader` 角色连接到同一个 PostgreSQL。那里不捕获任何内容：作业在测试通过时通过，而路由到只读读取器的写入会导致发出该写入的测试失败。更深入的检查按需作为 `routing_parity` 工作流运行，通过 CircleCI API v2 pipeline 端点在 PR 分支上触发，参数为 `{"parameters": {"routing_parity_base": "<40-hex merge-base sha>"}}`。该工作流会扇出到七个分组，每个 `routing-parity-<group>` 作业用同一个测试框架对各自分组运行两次，一次从 base 修订检出 `litellm/`、`enterprise/` 和 `litellm-proxy-extras/`，一次从 head 检出，并用一个 pytest 插件把两侧的 `pg_stat_statements` 快照保存为 `routing-observed.json`。随后 `check` 步骤比较两份观察结果并写入 `routing-diff.txt`：一条在两侧都出现的语句，如果其角色集合发生变化（全局或同一测试内），就会失败（xdist 下跳过按测试捕获），除非它列在 `tests/integration/routing/either_role.json` 中，其中每个条目给出语句名称和它合理地按任意请求角色运行的一行原因，并打印在 `== either role ==` 下。只出现在一侧的查询会被列出但绝不会导致失败，`pg_stat_statements` 的驱逐以及某个角色从未运行过语句都会被视为失败
