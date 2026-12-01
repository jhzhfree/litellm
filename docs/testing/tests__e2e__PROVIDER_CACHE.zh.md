# 共享的提供商响应缓存

`E2E_PROVIDER_CACHE=1` 会在 live E2E 模式下启用自动响应复用。在测试内部进行的、或者由模块级或类级 fixture 为其测试设置的标准 OpenAI 和 Anthropic 模型注册，会使用提供商边缘层；自身不携带 AWS 身份的 Anthropic-on-Bedrock 注册也是如此。由会话级 fixture 进行的注册，或在任何测试之外进行的注册，或者使用 `provider_live=True` 的注册，会保留其真实的提供商路径。现有的自定义 API base、命名凭据、mock 模型和 realtime WebSocket 部署保留其既有路由。其他提供商协议保持 live

该边缘层在 OpenAI 和 Anthropic 挂载点上缓存 `/v1/chat/completions`、`/v1/messages`、`/v1/embeddings` 和 `/v1/responses` 的完整成功 POST 响应（包括 SSE 流），以及 Bedrock 挂载点上的 `/model/{id}/converse` 和 `/model/{id}/invoke`。不支持的端点直接透传。每个端点族都有自己的完整性规则，因此被截断的 embedding 或从未到达 `response.completed` 的 Responses 运行不会被存储

Bedrock 的流式端点 `converse-stream` 和 `invoke-with-response-stream` 也会缓存。AWS 将这些帧格式化为二进制的 `vnd.amazon.eventstream` 而非 SSE，因此 botocore 自身的解析器读取这些帧并校验两个 CRC，然后每个端点都要接受其终止语法的检验。这比端点数量所暗示的更重要：Claude Code 兼容矩阵单元驱动真实的 CLI，而 CLI 总是流式传输，因此流式传输占据了该套件 Bedrock 流量的大部分

在修改该规则之前，值得了解其中两个细节。ConverseStream 以 `metadata` 而非 `messageStop` 结束，而 `metadata` 帧携带 litellm 据此为调用定价的词元用量，所以该规则要求它存在：在两者之间被截断的流仍会给出停止原因，但重放时会变成一次免费调用。此外，连接中断对解析器不可见，它会产出已收到的帧并静默丢弃末尾不完整的帧，因此还要根据响应体声明的帧长度来校验响应体。短一个字节的流可以干净地解析，只能通过这种方式捕获

## 请求身份

一次录制属于一个测试，而测试由部署来命名，而非由进程命名。从测试内部注册的部署，会在缓存边缘层的挂载 URL 后追加一段测试段：`{edge}/{mount}/t/{slug}`，其中 slug 是注册该测试的 node id 的 `slug_for_test`；边缘层在转发前会从每个请求中读取该段。由模块级或类级 fixture 设置的部署则归属于该模块或类：其中的每个测试共享该部署，`--dist loadfile` 让这些测试留在同一个 worker 中，而下方的 slot 索引让它们的调用彼此分开。会话级 fixture 会在每个 worker 中运行，因此其部署没有归属者并保持 live；`quota_management/spend_tracking/conftest.py` 中的 `driver_models` 就是主要例子。归属者从 `fixture_mode.registration_owner` 中的 fixture request 读取，绝不从进程的 `PYTEST_CURRENT_TEST` 读取，因为在共享 fixture 的设置期间，后者命名的是恰好第一个发起请求的那个测试。键是对该 slug、方法、上游 URL、有效的出站请求头（包括认证和 HTTP 库默认值）、请求体是否存在以及请求体字节所做的带键摘要，其中有一项规范化：一段 12 位十六进制字符串（即 `unique_marker()` 铸造的形状）在 URL 和 UTF-8 请求体中都被替换为占位符。除此之外不做任何其他规范化。不会重写提示词、JSON 值或凭据，并且该规则与 `fixture_canonical.py` 已经用于录制/重放的规则相同，因此对于什么是 marker 只有一个定义

因此，仅在 marker 上不同的请求共享一个规范化身份，这使得缓存可以跨构建复用：每个 e2e 测试都会重新为提示词加盐，因此按精确字节生成的键在每次调用时都会未命中。在同一个测试中，共享规范化身份的调用仍然通过追加到键上的 FIFO slot 索引分别录制和重放。这很重要，因为重放的响应携带录制时的提供商响应 id，`LiteLLM_SpendLogs.request_id` 就是该 id，而一个共享录制回答两次调用会将两条支出行合并为一条

两个不同的测试绝不共享一次录制。到达边缘层但没有测试段的请求会被 live 转发且永不缓存，并且边缘层绝不会用自己进程的 `PYTEST_CURRENT_TEST` 来命名测试。它曾经这样做过，而当调用测试与服务进程不同时，这是错误的：网关是一个独立的 pod，在 xdist 下，Claude Code 兼容矩阵从每个 worker 注册其共享别名，每个都指向该 worker 的边缘层，因此路由器会把一个 worker 的调用散布到所有 worker 上，而每次调用都按服务 worker 当时所在的测试来生成键。e2e 流水线的构建 234 和 235（相同 commit）有 92% 的情况将同一个 Bedrock 请求记到了无关的测试名下，这就是那个挂载点从未收敛的原因

Claude Code 兼容矩阵单元不会被缓存。它们的别名在每个 worker 会话中只注册一次并由所有单元共享，因此对它们的调用不属于某一个测试，而该矩阵的存在就是为了用真实提供商验证真实 CLI；`claude_code/conftest.py` 用 `provider_live=True` 注册它们。driver 仍然固定 CLI 的配置目录、工作目录、设备 id 和会话 id（`tests/e2e_harness/claude_code/test_request_determinism.py` 保存了这些内容），因此由一个测试注册的 CLI 驱动部署会发送稳定的字节。相反，在键中规范化这些值会掩盖一类真实缺陷，因为规则无法区分客户端自身的变动与测试有意断言的值

提供商的 `Set-Cookie` 请求头在校验前被丢弃且永不录制：边缘层本来就会对网关隐瞒它们，而 OpenAI 响应总是携带 Cloudflare 的 bot-management cookie

一次合格的未命中会调用提供商。即使后续测试断言失败，完整成功的响应也会立即存储。提供商错误、格式错误的响应、被截断的流和被取消的捕获不会被存储。缓存读取、写入和租约失败都会回退到正常的提供商行为；它们不会引入提供商重试。已经开始发送的响应在交付失败后无法重新开始

## Bedrock

以前无法挂载 Bedrock，因为 SigV4 会对 `Host` 请求头签名，因此重写后的 `api_base` 在提供商处会签名校验失败。现在边缘层会重新签名：它丢弃网关的签名请求头，使用运行 pod 通过其 EKS Pod Identity 关联获得的 AWS 身份对上游请求签名，然后转发。签名请求头被排除在键之外，因为 `x-amz-date` 是时间戳，对它生成键会让每次 Bedrock 调用都成为永久未命中

该套件中几乎每个 Bedrock 部署都将其 region 声明为 `os.environ/AWS_REGION`，而只有网关能解析它，运行 pod 不共享该环境。`us.` 推理配置会散布到美国各区域，从其中任何一个区域都可访问，因此无论网关解析成什么，这些都会路由到默认挂载点。非跨区域且以这种方式声明 region 的模型会保留其直接路径，而不会被发送到一个它可能不存在的区域

只有自身不携带 AWS 身份的部署才会路由到边缘层。带有 `aws_role_name`、`aws_access_key_id`、`api_base` 或 `aws_bedrock_runtime_endpoint` 的部署保留其直接路径，因为重新签名会悄悄替换掉该测试正是要证明的那条凭据链

哪些模型会路由，是 `provider_cache_routing.py` 中的一个显式白名单，它镜像了 runner 角色的 IAM 策略，后者逐一列出了模型。这种耦合是有意的：边缘层使用运行 pod 的身份重新签名，因此该角色无法调用的模型会从 Bedrock 返回 403，而不是回退。未列出的模型保留其直接路径，只是失去缓存，因此向套件中添加一个 Bedrock 模型绝不会让它变红。向边缘层添加模型则是在 litellm-ops 中修改策略，并在此处加一行

Vertex 和 Gemini 没有挂载，原因各不相同。litellm 只有在 `api_base` 自身没有路径时，才会把默认 Vertex 路径嫁接到它上面，因此带路径前缀的 Vertex 挂载反而变成 `{api_base}:{endpoint}`，丢失了 project、location 和 model。Vertex 需要一个在独立端口上的根挂载边缘层，或者需要修改 litellm

Gemini 完全可以到达带路径前缀的挂载点，并且曾被挂载过一个构建，随后又回退了，因为 litellm 的两个 Gemini 端点对 `api_base` 的含义存在分歧。Chat 组合 `{api_base}/models/{model}:{endpoint}`，并将 `api_base` 默认为 `https://generativelanguage.googleapis.com/v1beta`，因此版本号必须放在其中。文件上传组合 `{api_base}/upload/v1beta/files`，并默认为主机根目录，因此版本号必须放在其外。一个 `api_base` 无法同时满足两者，而部署在注册时不会给出它将用于何种用途的信号，因此挂载 Gemini 导致 `TestGeminiFiles::test_gemini_file_upload` 在构建 227 中变红。任何将 litellm 的 Gemini 提供商指向 AI 网关或公司代理的人都会遇到同样的问题；这是 litellm 的 bug，而非缓存限制，修复之后挂载 Gemini 只需一行

录制内容通过专用 Redis 在 worker 和构建之间共享，与候选实现自身的缓存分离。它们从捕获开始起 86400 秒后过期，基于 Redis 时间。读取不会延长过期时间。没有定时重新捕获：下一次未命中会再次调用提供商。有界的协调可减少重复的并发调用，但缓慢或失败的捕获可能在等待到期后导致额外的 live 调用

## 配置

受信任的 runner 会收到：

- `E2E_PROVIDER_CACHE`：`1` 表示启用，`0` 表示使用正常的 live 路径
- `E2E_PROVIDER_CACHE_REDIS_URL`：经过认证的专用 Redis URL
- `E2E_PROVIDER_CACHE_HMAC_KEY`：包含至少 32 字节的专用密钥
- `E2E_PROVIDER_CACHE_NAMESPACE`：共享环境命名空间，与构建和候选修订无关
- `E2E_PROVIDER_CACHE_METRICS_DIR`：可选的逐进程计数器产物目录

不要将缓存凭据提供给候选部署。计数器产物不包含录制的载荷或凭据。Hits 统计共享缓存响应；upstream attempts 统计边缘层实际转发的次数。一次拒绝还会统计其原因，取值为 `rejected_cut_short`（消费者在捕获中途离开）、`rejected_error_status`（提供商已应答，但带有错误）、`rejected_incomplete`（响应体完整到达且状态为成功，但未通过其端点的规则）或 `rejected_unreachable`（完全无法连接到提供商）。一个挂载点的拒绝几乎全是一种原因，与几乎全是另一种原因，是两个不同的问题，而扁平计数无法区分它们。每个计数器都会输出两次，一次作为扁平总数，一次在 `mount:{mount}:` 下，因此可以按提供商读取命中率，而非仅看聚合值。现有的应用缓存观测仍会计数到达边缘层的请求，包括共享缓存命中

需要真实提供商时序、限制或状态的测试使用 `@pytest.mark.provider_live`。该标记让新注册的模型保持在 live 路由上，而不削弱其断言。提供商提示词缓存测试带有该标记，因为重放的 priming 响应报告的是缓存创建而非缓存读取

还有一类测试需要它，这是规范化 marker 的代价。一个测试铸造新 marker、发送它，然后断言提供商的回答包含该确切值，这是在针对 marker 断言，而不是将其用作盐。键将这样两个请求视为同一身份，因此陈旧的录制会命中，并用录制它的那次运行中的 marker 来回答。`TestOpenAIMessagesToolContinuation` 是当前套件中的这样一个例子：它通过工具结果发送一个新铸造的收据，并断言模型逐字回显它。如果你添加一个断言提供商回显了你自己唯一值的测试，它应放在 live 路径上。普通的断言失败仍会导致 E2E 失败。共享缓存不会修改提供商响应 id，也不会让网关感知重放

## 录制响应的语义

重放会保留原始响应 id、用量和端到端请求头。因此，网关在存储支出日志行时可以对重复的提供商 id 去重，就像实时上游两次返回同一 id 时所做的那样。对于相同的录制响应，不保证每次调用都有一行支出日志。支出对账保留其不同 id 和行数断言：其提示词不仅有 marker 还有索引差异，因此在 marker 规范化后仍然不同，而在同一测试中规范相同的调用无论如何都会占用不同的 FIFO slot 和不同的录制。会计测试不会被自动排除在缓存之外

提供商剩余配额请求头描述的是被捕获的响应。从它们派生出的指标在缓存命中时是历史值，而不是对当前提供商容量的测量。网关生成的 API 密钥配额请求头是另一份契约。测试提供商的新配额或时序必须使用 live-provider 策略；重放仍可演练网关如何处理录制的请求头

## 资质验证

`tests/code_coverage_tests/test_provider_cache.py` 演练本地 HTTP 提供商和一次性的真实 Redis，包括 marker 规范化键、FIFO slot 索引、逐测试隔离、无论服务进程运行什么都能从部署的测试段进行归因、针对本地上游的 SigV4 重新签名，以及每个端点的完整性规则。CI 与现有的提供商边缘层和重放框架测试一起运行这些检查。这些组件检查并不证明 Buildkite 部署、全套件跨构建复用或真实的 24 小时过期观测；这些需要单独的运行时证据
