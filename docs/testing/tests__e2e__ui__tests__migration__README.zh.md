# App Router 迁移冒烟测试

这是一套不断增长的 E2E 冒烟测试，面向从旧的 `?page=` 开关迁移到 App Router 路径路由的页面。对每个页面，它会按可访问名称点击侧边栏链接，验证目标页面的内容，重新加载，然后访问 Virtual Keys 并返回。它会在默认挂载路径和非根路径的 `SERVER_ROOT_PATH` 挂载下运行

链接选择不依赖 `href` 的格式。URL 断言会比较 origin 和 pathname，允许末尾斜杠、查询字符串和片段，但会拒绝其他路由或挂载路径。重新加载必须返回成功的文档，且每次旅程都不能出现未捕获的浏览器错误

## 添加页面

在 `tests/e2e/ui/fixtures/migratedPages.ts` 中添加一个条目，以旧页面 ID 作为键。指定其路由片段、可访问的链接名称、侧边栏分组（如果已折叠），以及有辨识度的可见内容（例如标题或标签页）。让期望与应用的路由表保持独立，这样目标错误时测试就会失败。两个导航套件都使用这个 fixture

对于仅授权页面，`unlicensedText` 描述预期的升级提示。已认证会话的许可证声明决定应该渲染哪些内容

## 运行

先将 UI 构建进 proxy 并启动 proxy（该套件针对 `http://localhost:4000` 运行）。

默认挂载路径：

```
npm run e2e:migration
```

非根挂载路径（使用相同的根路径构建并启动 proxy，例如 `/litellm`）：

```
SERVER_ROOT_PATH=/litellm npm run e2e:migration:root
```

`globalSetup` 每个角色只登录一次；这些测试会复用 admin 的存储状态。在非根挂载路径下，它会在 `${SERVER_ROOT_PATH}/ui/login` 登录

`tests/navigation/sidebar.spec.ts` 还会针对实时 dashboard 中等价的链接格式，以及包含查询字符串和片段的深层链接，检查导航辅助函数。链接格式用例只改变渲染出的 `href` 属性，以检验定位器契约；目标页面和 API 仍然是实时的
