# 安全扫描

## 运行的扫描：

- 对 `./docs/` 的 Trivy 扫描（HIGH/CRITICAL/MEDIUM）
- 对 `./ui/` 的 Trivy 扫描（HIGH/CRITICAL/MEDIUM）
- 对 `Dockerfile.database` 的 Grype 扫描（CRITICAL 时失败）
- 对主 `Dockerfile` 的 Grype 扫描（CRITICAL 时失败）
- 对主 `Dockerfile` 的 Grype CVSS ≥ 4.0 扫描（任何 CVSS ≥ 4.0 的漏洞均失败）
