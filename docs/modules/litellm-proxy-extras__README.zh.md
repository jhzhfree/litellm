代理的附加文件。用于减小主 litellm 包的体积。

目前仅存储 litellm-proxy 的 migration.sql 文件。

安装方法：

```bash
uv add litellm-proxy-extras
```
或者

```bash
uv tool install 'litellm[proxy]' # installs litellm-proxy-extras and other proxy dependencies
```

使用迁移的方法：

```bash
litellm --use_prisma_migrate
```
