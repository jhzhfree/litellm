# 手动技能安全扫描

这个独立的适配器在单独的机器上运行 NVIDIA SkillSpector。它不会安装在 LiteLLM 代理中，也不需要共享的 Helm 或 Compose 部署

使用 Python 3.12 或更高版本以及 uv 启动它。该脚本固定了 SkillSpector 及其 HTTP 依赖项

```sh
export SKILL_SCANNER_API_KEY="$(openssl rand -hex 32)"
uv run server.py
```

对于另一台主机，请将 loopback 服务置于 HTTPS 反向代理之后，该代理转发 Authorization 请求头并强制实施 65 MiB 的请求限制。以非特权账号运行它，该账号具有可写的临时目录，且没有生产文件或凭据。扫描器主机需要 Git 以及对所请求来源和可选模型提供商的网络访问权限。对那些来源应用适当的网络出口限制

在网关环境中配置相同的扫描器密钥，然后将以下内容添加到 LiteLLM 的配置中

```yaml
general_settings:
  skill_scanner:
    endpoint: https://scanner.example.com/scan
    api_key_env: SKILL_SCANNER_API_KEY
    use_llm: false
    timeout_seconds: 180
```

该端点必须能从网关访问。客户的笔记本电脑只要能通过其网络、VPN 或经认证的 HTTPS 隧道访问即可。`localhost` 指的是网关机器，而不是管理员的浏览器。HTTP 仅接受用于 loopback 开发

以代理管理员身份打开 Skills、Submissions 和 Review。点击 **Scan for threats**，查看报告，然后独立批准或拒绝该提案。扫描是可选的，绝不会改变批准权限或阻止发布。报告显示发现项、位置、修复建议、风险评分、扫描器版本以及是否实际运行了语义分析。不完整的报告不能证明安全性

上传的 ZIP 会以其精确存储的字节私密发送给扫描器。仅元数据编辑会重用匹配的已存储归档。如果该归档缺失或已更改，请在扫描前提交新的 ZIP。显示的 SHA-256 标识该归档，扫描检查的是其中的文件，而不是提议的目录元数据。远程 URL 报告描述扫描时的来源，不会冻结其内容。支持 GitHub 分支/标签引用和显式引用子目录。其他引用/子目录组合需要 ZIP，以便适配器不会静默扫描错误的版本

最新扫描结果与提交一起保留。正在运行的扫描有截止时间。如果网关重启或扫描器变得不可用，该尝试会过期，管理员可以重试。重试会替换最新报告。在扫描期间批准或拒绝不会取消扫描，也不会改变决定

设置 `use_llm: true` 以请求语义分析，并使用 [SkillSpector 的提供商说明](https://github.com/NVIDIA/skillspector#llm-analysis)在扫描器机器上配置提供商。提供商凭据留在该机器上。静态分析还可以调用 OSV 进行依赖项检查

## HTTP 契约

网关向配置的端点发送经过认证的 `POST`。body 包含表单字段 `source`（JSON 来源描述符）、`use_llm`（布尔值）和 `expires_at`（带时区的 ISO 时间戳），当有字节时还包含 `file`（ZIP）。服务返回 HTTP 200 以及如下 JSON 结构

```json
{
  "scanner_version": "2.12.0",
  "complete": true,
  "scan_mode": "static-only",
  "risk_score": 70,
  "findings": [{
    "rule_id": "example-rule",
    "severity": "HIGH",
    "message": "Potential data exfiltration",
    "file": "SKILL.md",
    "start_line": 8,
    "explanation": "Instructions request sending local files to an external host",
    "remediation": "Remove the external upload instruction"
  }],
  "limitations": []
}
```

报告限制为 1 MiB 和 500 条发现项。扫描器上传允许 64 MiB，因为网关可以将压缩的技能上传展开为已存储的兼容性 ZIP。网关拒绝格式错误的报告、拒绝重定向并验证 TLS。只发送配置的扫描器凭据。超时、HTTP 错误或不完整的报告对审阅者仍然可见

捆绑的适配器最多并发运行两个子扫描。每个子进程及其后代都会在网关截止时间被终止，上限为 570 秒。请保持网关和扫描器的时钟同步。适配器直接客户端可以省略 `expires_at` 以使用上限。子进程绝不会执行提交的技能脚本。当语义分析需要时，可将网关截止时间提高到 600 秒，并将反向代理超时配置为与之匹配
