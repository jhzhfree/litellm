# Batches 测试覆盖矩阵

Batches API 的实时 e2e 覆盖，基于真实代理、真实提供商密钥和真实成本。主要是同步层级：一个批次的完成窗口是 24 小时，因此生命周期矩阵从不等待 `completed`。它断言代理接受、路由、检索、取消和列出批次；创建的所有内容在拆卸时都会被删除。例外是 `TestBatchTerminalState`，它通过跨运行标记接力（设计见下文）覆盖完成状态和成本回写。

## 提供商 x 操作

仅测试支持的单元格。`capabilities.py` 中的能力表为每个支持的（提供商，场景）对保存一行，因此参数化运行中没有跳过的单元格。缺少提供商凭据或上游故障是硬性测试失败（见 `tests/e2e/AGENTS.md`）。GovCloud 在其基础设施就绪之前被显式跳过，不计入合格覆盖。

| Provider  | create | retrieve | cancel | list | content download | file backing |
|-----------|--------|----------|--------|------|------------------|--------------|
| OpenAI    | yes | yes | yes | yes | yes (lifecycle + terminal output) | OpenAI Files |
| Azure     | yes | yes | yes | yes | yes (byte-verbatim) | Azure Files |
| Vertex AI | yes | yes | yes | yes | yes (provider-transformed) | GCS (`gcs_bucket_name` / `GCS_BUCKET_NAME` on model) |
| Bedrock   | yes (unified only) | yes | yes | yes (unfiltered managed list) | yes (provider-transformed) | S3 (`s3_bucket_name` + `aws_*` + `AWS_BATCH_ROLE_ARN` on model) |
| Bedrock GovCloud (`us-gov-west-1`) | yes (unified only) | yes | no | no | yes (provider-transformed) | S3 (`s3_bucket_name` + `aws_*` on model, resolved from `AWS_GOVCLOUD_ACCESS_KEY_ID` / `AWS_GOVCLOUD_SECRET_ACCESS_KEY` / `AWS_GOVCLOUD_BATCH_S3_BUCKET` / `AWS_GOVCLOUD_BATCH_ROLE_ARN`) |
| Bedrock split S3 identity | no | no | no | no | yes (file upload, content, delete) | S3 signed with `s3_access_key_id` / `s3_secret_access_key` (`AWS_S3_ONLY_ACCESS_KEY_ID` / `AWS_S3_ONLY_SECRET_ACCESS_KEY`, object rights on `AWS_BATCH_S3_BUCKET` only) while `aws_*` is `AWS_BEDROCK_ONLY_ACCESS_KEY_ID` / `AWS_BEDROCK_ONLY_SECRET_ACCESS_KEY`, an identity with no S3 rights on that bucket |

Bedrock 的取消映射到 `StopModelInvocationJob`，返回 `cancelling`；生命周期断言的方式与 OpenAI 和 Azure 相同（`_CANCEL_ASSERTED_PROVIDERS`）。Bedrock 没有提供商侧的列表功能，因此 list 是代理的 DB 支撑的托管视图：统一生命周期使用普通的 `GET /v1/batches` 列出，批次必须出现在其中。两者在 LIT-5730 之前一直被门禁关闭，直到 LIT-4774 落地取消支持。如果某个批次在取消前的 2 秒窗口内完成，则跳过取消断言（这是针对取消单元格的有文档说明的空通过，与 OpenAI 相同）；列表断言无论哪种情况都会运行。Bedrock 文件上传要求请求中带有模型（仅限 `encoded` / `unified` 场景）；`model_param` 和 `provider_fallback` 被省略，因为 `POST /bedrock/v1/files` 没有无模型的透传路径。

对于每个后端，`GET /v1/files/{id}/content` 会在 `test_unified_file_content_downloads` 中针对统一上传路径进行测试。Azure 逐字存储 JSONL，因此其下载被断言与上传逐字节相等。Vertex（GCS）和 Bedrock（S3）在上传时转换行，因此它们改为断言 200 且含非空可解析的 JSON 行。Gemini（非 Vertex）对文件内容抛出 `NotImplementedError`，在此没有单元格。

## 路由场景（按 `litellm/proxy/batches_endpoints/endpoints.py`）

每个支持创建的提供商都会运行全部四种场景。测试断言返回的文件 id 和批次 id 带有该场景必须产生的形状（`matches_id_shape`）：

| 场景 | 批次的路由方式 | 文件 id | 批次 id |
|----------|-------------------------|---------|----------|
| `encoded` | 使用 `?model=` 上传 -> 模型编码的文件 id -> 仅用该 id 创建 | model-encoded | model-encoded |
| `unified` | 使用 `target_model_names=` 上传 -> 统一托管文件 id -> 用该 id 创建 | managed | managed |
| `model_param` | 原始文件（提供商回退上传）-> 在 body 中带 `model` 创建 | raw | model-encoded |
| `provider_fallback` | 原始文件 -> `POST /{provider}/v1/batches`，使用环境凭据，无模型 | raw | raw（原生提供商形状） |

"managed" id 经 base64 解码后包含一个 `litellm_proxy` 标记；"model-encoded" id 保留提供商前缀并对 `litellm:<id>;model,<model>` 进行 base64 编码；"raw" id 是提供商的原生 id。断言这些可捕获代理在本应管理 id 的地方返回原始 id，或反之的情况。除 id 形状外，路由到错误提供商也会导致创建失败（文件 id / 模型不属于那里），并且 `provider_fallback` 的原始批次 id 还会额外按提供商的原生形状进行检查（`raw_id_matches_provider`）。

## 密钥模型限制

`test_batch_key_model_access_denied` 铸造一个限制为单一模型的密钥（`resources.key(models=[...])`），并证明当该密钥为不允许的模型上传文件（files 端点）以及为不允许的模型创建批次（batches 端点）时，代理都返回 403 `key_model_access_denied`。

## 每个端点的输出断言

每个端点的完整响应都会被验证，而不仅仅是 id。文件上传断言 `object=="file"`、`purpose=="batch"`、正的 `bytes`、一个状态以及创建时间。批次创建 / 检索断言 `object=="batch"`、`endpoint=="/v1/chat/completions"`、`completion_window=="24h"`、非空的 `input_file_id` 以及创建时间；检索还会交叉检查 `id` 和 `input_file_id` 与所创建批次匹配。取消断言相同的 id、`object=="batch"` 以及 cancelling/cancelled 状态。列表断言 `object=="list"` 信封，且所创建批次作为批次存在。文件删除断言 `object=="file"` 和 `deleted==True`。

## 本套件的文件

| 文件 | 覆盖内容 |
|------|--------|
| `batch_client.py` | 通过共享 ProxyClient 进行类型化的文件上传/下载 + 批次创建/检索/取消/列表/删除；通过 /model/new 在运行时注册批次模型；拒绝辅助函数 |
| `capabilities.py` | 提供商 x 场景矩阵 + 每个提供商的 /model/new 参数 + id 形状分类器 + 每个提供商的原始 id 断言 |
| `conftest.py` | 会话级的批次部署注册与拆卸 |
| `test_batches_e2e.py` | 带每个端点输出断言的参数化生命周期、文件上传/删除输出、密钥-模型访问拒绝、按后端的内容下载、失败路径、第二跳路由、终端状态 + 成本 |
| `test_managed_files_enforcement_e2e.py` | require_managed_files 强制执行固定用例；除非设置了 `E2E_MANAGED_FILES_STACK`，否则取消选择（见下文） |

## require_managed_files 强制执行（独立栈阶段）

`litellm_settings.require_managed_files` 是一个启动时模块全局变量，没有按密钥或运行时覆盖，开启后缺少 `target_model_names` 的每次上传都会返回 400，包括上面通过 files_settings 路由的 `provider_fallback` 场景。因此它的固定用例不能与本套件的其余部分共用同一个代理：`test_managed_files_enforcement_e2e.py` 带有 `managed_files` 标记，除非设置了 `E2E_MANAGED_FILES_STACK`（与 `weekly` 标记相同的模式），否则取消选择，PR 门禁在主套件之后的顺序阶段中运行它，针对的是以该标志重新部署的同一个临时栈。固定用例：不带 `target_model_names` 的上传是 400，带 `model` 参数的上传是 400，检索时原始提供商文件 id 是 400，另一个用户的托管统一 id 是 403，而所属用户仍能检索它。

## 失败路径

`TestBatchFailurePaths` 固定了面向客户的错误契约。格式错误的输入文件上传时是 400，并指出有问题的内容。JSONL 中某行的 url 与批次端点矛盾，会通过创建（提供商异步验证）并驱动批次进入 `failed`，带有结构化的 `errors.data`（code/line/message）、null 的 `output_file_id`，以及以 `{batch_id}_batch_cost` 为键的 $0 支出行（LIT-4852：失败的批次记账 $0，而不是让成本跟踪崩溃）。取消该失败批次是 409，并指出终端状态。为某个部署编码的文件 id 在创建时优先于冲突的 `model` 参数：批次按文件中嵌入的模型路由并重新编码（外来 id 优先）。

## 第二跳（两个链式网关）

`TestBatchSecondHop` 注册一个 `litellm_proxy/<inner model>` 部署，指向代理自身的基础 URL，并使用新铸造的虚拟密钥，因此统一上传和创建会遍历 网关 -> 网关 -> OpenAI（LIT-5347，PR #36240）。固定用例：第二跳时 `target_model_names` 被重写为内部部署，嵌套的托管 id 可以往返检索。这种自链式只需要代理能访问其自身的 `PROXY_BASE_URL`，这在本地和 e2e 阶段都成立。

## 清理

批次拆卸在删除其输入文件和密钥之前会先取消活动批次。`model_param` 和 `provider_fallback` 上传产生的原始文件 id 在删除时使用上传时的提供商。模型编码和托管文件 id 自行路由

文件删除和批次取消会检查其响应，并将短暂失败重试最多三次。拆卸在将失败报告为测试错误之前会尝试每一项已注册的清理。已删除的文件和处于终端状态的批次可以安全地再次清理。托管批次取消在输入删除前会轮询最多两分钟。两分钟后仍处于 `cancelling` 的托管批次会留给提供商完成，其输入文件也会保留，因为 LiteLLM 拒绝删除非终端批次引用的文件。这两者都报告为 `UserWarning` 并指出其 id，而不是让测试失败。任何其他状态或错误仍会失败 已接受的取消在提供商更新状态时仍可能报告 validating 或 in_progress。原始和模型编码的批次在输入删除前会轮询直到 cancelling 或终端状态。OpenAI 和 Azure 的生命周期清理还会删除终端批次返回的输出文件和错误文件。Bedrock 删除使用签名的 S3 DELETE，且仅限于配置的存储桶和托管文件前缀。低 RPM 测试使用其受限密钥提交，并使用测试管理员密钥清理

托管删除会转发部署的可信存储桶配置，即使存储的输出元数据带有提供商 id，也会返回所请求的托管文件 id

Azure 输入上传请求 `expires_after`，以 `created_at` 为基准，`seconds=1209600`，生命周期测试会检查返回的过期时间。这是针对中断运行的回退措施：立即删除仍是常规清理方式。Azure 支持的最短原生过期时间是 14 天，因此无法通过其 Files API 请求三天过期时间

`files_settings` 中的 Azure 条目必须使用 `api_version: 2025-04-01-preview`，原始上传才会遵守过期时间，这与批次部署的 API 版本一致

## 终端状态 + 成本回写（跨运行标记接力）

24 小时的完成窗口排除了一次运行内提交并等待的做法，因此 `TestBatchTerminalState` 跨运行分摊。每次运行提交一个单行标记批次（稳定的元数据键/值加上一个按运行字段），并有意从不取消或删除它或其输入文件：该标记就是下一次运行接力的接力棒（OpenAI 文件约 30 天后自行过期）。轮询仅使用列表，最多 5 分钟，因为检索非终端批次会记下一行 $0 支出，其 request_id 随后会阻止真正的成本行（`skip_duplicates`）；单次检索只在存在已完成的标记后才发生。断言目标是来自*任意*运行的最新已完成标记：运行作用域的部署名称意味着列表会以新的编码 id 重新编码先前运行的批次，因此它们的支出键是全新的，先前运行的标记可由本次运行计费。在 6 小时的阶段节奏下，完整断言因此从第 2 次运行起就是确定性的。在冷启动情况下（轮询预算内没有已完成的标记），测试仅凭提交断言通过：这是有文档说明的空通过，而不是跳过。超过 24 小时窗口的标记（25h-73h 区间，在最新的 100 条列表页内）必须是终端状态。

成本断言是 LIT-5730 的重点：检索已完成的模型编码批次必须写入一行正的支出，call_type 为 `aretrieve_batch` 且带有词元用量。在 `litellm/batches/batch_utils.py` 修复之前，检索端点在排队日志工作器运行之前就地重新编码了响应的 `output_file_id`，该工作器将该编码 id 发送给 OpenAI，得到 404，支出行从未落库。

## 范围外（有意）

统一（托管）批次成本由每小时的 `CheckBatchCost` 轮询器负责，且终端 DB 状态会短路这些 id 的检索，因此终端状态单元格使用编码路径；轮询时机不适合 e2e 门禁，应属于 `tests/unit/proxy/` 下的 DI-stubbed 代理集成测试。Gemini（非 Vertex）文件内容在上游抛出 `NotImplementedError`，不是一个覆盖单元格。
