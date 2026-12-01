# LiteLLM 自定义 Semgrep 规则

在此添加自定义规则 YAML 文件。Semgrep 会加载此目录下所有 `.yml`/`.yaml` 文件。

**仅运行自定义规则（CI / 发现问题即失败）：**

```bash
semgrep scan --config .semgrep/rules . --error
```

**与 registry 规则一起运行：**

```bash
semgrep scan --config auto --config .semgrep/rules .
```

**布局：**

- `python/` —— Python 专用规则（安全、模式）
- 按需添加更多子目录（例如用于语言无关规则的 `generic/`）

参见 [Semgrep 规则语法](https://semgrep.dev/docs/writing-rules/rule-syntax/)。
