# 操作手册

## litellm_http 中的新失败类型

假设媒体下载必须拒绝允许列表之外的 `Content-Type`

1. 添加一个带类型化事实和消息的 `Repr` 变体，`#[error("media type {0:?} is not allowed")] DisallowedMediaType(String)`
2. 在检查失败处返回它，`return Err(Repr::DisallowedMediaType(content_type.to_owned()).into())`
3. 在每个谓词的穷尽 `match` 中添加一个分支，编译器会列出它们，参照邻近的 `DownloadTooLarge` 如何回答。媒体下载发生在提供商调用之前，因此它不在 `dispatched()` 中。调用方选择了 URL，因此它在 `is_request()` 中
4. 两处边界都不要改动。有了这些回答，网关会返回 400，Python 会抛出 `ValueError`
5. 用一个返回 `Content-Type: application/x-msdownload` 的模拟服务器测试它，并断言 `error.is_request()`

## 特定提供商的失败类型

第二个 OCR 提供商需要一个缺少密钥的错误，其文本要指出环境变量名称及设置方法

1. 寻找现有的提供商中立变体，看其模板是否合适。`litellm_auth::Error::MissingApiKey { provider, environment_variable }` 会渲染为 `Missing {provider} API Key - Set ...`
2. 如果没有合适的，找出发生同类失败的提供商之间有何不同，此处是环境变量和破折号后的指引，然后添加一个以这些为字段的中立变体，`#[error("Missing {environment_variable} - {guidance}")] MissingCredential { environment_variable: &'static str, guidance: &'static str }`
3. 从提供商的转换中传入该提供商的值。下一个提供商传入自己的值，无需添加变体，且 `is_missing_credential()` 只需列出一次 `MissingCredential { .. }`

## 在 litellm_inference 中包装新的下层 crate

假设路由开始调用 `litellm_cache`，且其错误必须暴露出来

1. 添加一个变体，`#[error(transparent)] Cache(#[from] litellm_cache::Error)`
2. 在每个谓词的 `match` 中扩展一个分支，该分支转发调用缓存错误自身的谓词，如果缓存错误没有对应谓词，则在那里添加一个
3. 不要将缓存错误的变体复制到 `litellm_inference::Error` 中

## 需要上下文的外部错误

读取文件失败并产生 `io::Error`，且消息必须指出文件名

1. 使用一个带上下文和原因的变体，`Read { path: PathBuf, source: io::Error }`，并带 `#[error("could not read {}", path.display())]`
2. 用 `map_err(|source| Repr::Read { path: path.clone(), source })` 构建它，而不是用 `From<io::Error>`
3. 如果错误必须是 `Clone`，则该 crate 的错误是不透明的，或者该字段是 `litellm_error::Source`

## 迁移字符串化错误

调用点形如 `Error::Network(error.to_string())`、`Error::Request(format!(...))` 或 `.map_err(|_| Error::Unavailable)`

1. 列出字符串变体的每个调用点，并按实际失败原因分组
2. 每组变成一个持有类型化原因或事实的变体。调用方无法区分的组共享一个变体
3. 在外部错误被字符串化且周围带有分类逻辑的地方，将该逻辑移入 `From`，并将调用点改为 `?`
4. 删除字符串变体。如果暂时无法删除，则不得有任何新代码构造它
5. 重新运行边界测试，因为客户端看到的消息可能会改变

## 将 crate 迁移到源链

某个变体写作 `#[error("invalid JSON: {0}")] Json(#[from] serde_json::Error)`，或存储 `cause` 并渲染 `{cause}`

1. 从模板中去掉原因，`#[error("invalid JSON")]`
2. 将原因设为 source，使用 `#[from]`、`#[source]` 或名为 `source` 的字段
3. 找出为他人渲染此错误的地方，使其使用 `litellm_error::Report`
4. 更新那些在 `to_string()` 中断言原因的测试，改为在报告中断言

## 让公开枚举变得不透明

下游 crate 匹配嵌套变体，或某个变体需要一个非 `Clone` 的原因

1. 将枚举重命名为 `pub(crate) enum Repr`，并添加带有 `#[error(transparent)]` 和 `From<Repr>` 的 `pub struct Error(Arc<Repr>)`
2. 对于每个下游 `match`，找出它询问的问题并添加一个谓词。用该谓词替换 `match`
3. 对于每个下游构造，添加一个接收类型化数据的构造函数，或将失败移入本 crate
4. 将测试断言改为谓词，并为 crate 内测试添加 `#[cfg(test)] repr()` 访问器
5. 仅当包装枚举的 derive 需要时，才用 `Arc::ptr_eq` 实现 `PartialEq`
