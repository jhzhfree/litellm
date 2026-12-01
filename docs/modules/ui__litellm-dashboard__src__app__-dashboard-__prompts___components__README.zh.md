# 提示词组件

该组件提供一个只读界面，用于在 LiteLLM dashboard 中查看提示词，类似于防护栏组件。

## 组件

### PromptsPanel（`prompts.tsx`）

- 显示提示词列表的主组件
- 使用 `getPromptsList` API 调用获取提示词
- 处理加载状态和错误处理

### PromptTable（`prompt_table.tsx`）

- 显示提示词数据的表格组件
- 使用 Tanstack Table 进行排序和筛选
- 显示：Prompt ID、Created At、Updated At、Type
- 支持点击提示词 ID 打开详细视图

### PromptInfoView（`prompt_info.tsx`）

- 单个提示词的详细视图组件
- 显示全面的提示词信息，包括元数据和参数
- 三选项卡界面：**Overview**、**Details**（仅管理员）和 **Raw JSON**
- **Overview**：显示格式化后的提示词信息及关键细节
- **Details**：显示所有提示词数据的结构化明细（仅管理员用户）
- **Raw JSON**：显示 API 返回的原始内容，并支持复制到剪贴板
- 包含提示词 ID 和原始 JSON 的复制到剪贴板功能
- 结构与 GuardrailInfoView 组件类似

## 用法

该组件集成到主应用中，位置如下：

- **导航**：位于左侧边栏 "Experimental" > "Prompts" 下（需要管理员角色）
- **路由**：可通过 `?page=prompts` URL 参数访问
- **API**：使用 `networking.tsx` 中的 `getPromptsList` 和 `getPromptInfo` 函数
- **详细视图**：点击任意提示词 ID 查看详细信息

## Props

```typescript
interface PromptsProps {
  accessToken: string | null;
  userRole?: string;
}
```

## 数据结构

该组件期望提示词具有以下结构：

```typescript
interface PromptItem {
  prompt_id?: string;
  prompt_name: string | null;
  prompt_info: Record<string, any>;
  created_at?: string;
  updated_at?: string;
}
```

## 集成

该组件已完全集成到主应用中：

1. **左侧导航**：已添加到 `leftnav.tsx`，使用 `FileTextOutlined` 图标
2. **主路由**：已添加到 `page.tsx`，带有正确的路由逻辑
3. **权限**：仅限于管理员角色（与防护栏相同）

## 未来增强

- ✅ 添加提示词详细视图（类似 GuardrailInfoView） - **已完成**
- 添加创建/编辑/删除功能
- 添加批量操作
- 添加搜索和筛选功能
- 添加导出功能
