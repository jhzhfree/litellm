## 目录内容

本目录包含在代码库多处使用的通用工具。

核心文件：
- `streaming_handler.py`：核心流式逻辑及流式相关辅助工具
- `core_helpers.py`：`types/` 中使用的代码 —— 例如 `map_finish_reason`
- `exception_mapping_utils.py`：将异常映射为 OpenAI 兼容错误类型的工具
- `default_encoding.py`：加载默认 Python 分词器和随附缓存的代码
- `get_llm_provider_logic.py`：根据给定模型名推断 LLM 提供商的代码
- `duration_parser.py`：解析时长的代码 —— 例如 "1d"、"1mo"、"10s"
- `api_route_to_call_types.py`：API 路由到对应 CallType 的映射（例如 `/chat/completions` -> [acompletion, completion]）

分词器工厂默认返回 Python 分词器对象。在构造分词器之前设置 `LITELLM_RUST=1` 或调用 `litellm.rust(True)`，即可通过 Rust 目录中的 `Route.TOKENIZER` 选择 Rust 后端。不受支持的原生特性会回退到 Python。已有的分词器对象保持其选定的后端。Rust 支持的分词器对象带有只读的 `tiktoken.Encoding` / `tokenizers.Tokenizer` 接口且不可变：`enable_padding`、`enable_truncation` 和 `add_tokens` 仍属于 Python 分词器。
