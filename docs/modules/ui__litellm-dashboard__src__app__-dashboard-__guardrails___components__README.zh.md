# 护栏配置组件

本目录包含可复用的 React 组件，用于在 LiteLLM 仪表板中配置各种护栏类型。

## Azure 文本审核配置

### 概览

Azure 文本审核配置组件允许用户配置 Azure Content Safety 设置以进行文本审核。它为以下操作提供直观界面：

- **类别选择**：选择要监控的内容类别（Hate、Sexual、SelfHarm、Violence）
- **全局严重性阈值**：为所有类别设置默认严重性级别阈值
- **按类别设置阈值**：覆盖特定类别的全局阈值（高级）

### 组件

#### `AzureTextModerationConfiguration`

主配置组件，渲染 Azure 文本审核设置的完整 UI。

**Props：**

```typescript
interface AzureTextModerationConfigurationProps {
  categories: string[]; // Available categories
  selectedCategories: string[]; // Currently selected categories
  globalSeverityThreshold: number; // Global threshold (0, 2, 4, 6)
  categorySpecificThresholds: { [key: string]: number }; // Per-category overrides
  onCategorySelect: (category: string) => void; // Category selection handler
  onGlobalSeverityChange: (threshold: number) => void; // Global threshold handler
  onCategorySeverityChange: (category: string, threshold: number) => void; // Per-category handler
}
```

#### `AzureTextModerationExample`

展示如何将配置组件与状态管理集成的完整示例。

### 使用示例

```tsx
import React, { useState } from "react";
import { AzureTextModerationConfiguration, AZURE_TEXT_MODERATION_CATEGORIES } from "./guardrails";

const MyComponent = () => {
  const [selectedCategories, setSelectedCategories] = useState<string[]>(["Hate", "Violence"]);
  const [globalSeverityThreshold, setGlobalSeverityThreshold] = useState<number>(2);
  const [categorySpecificThresholds, setCategorySpecificThresholds] = useState<{ [key: string]: number }>({});

  const handleCategorySelect = (category: string) => {
    setSelectedCategories((prev) =>
      prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category],
    );
  };

  const handleSave = () => {
    const config = {
      categories: selectedCategories,
      severity_threshold: globalSeverityThreshold,
      severity_threshold_by_category: categorySpecificThresholds,
    };
    // Save to backend...
  };

  return (
    <AzureTextModerationConfiguration
      categories={AZURE_TEXT_MODERATION_CATEGORIES.map((c) => c.name)}
      selectedCategories={selectedCategories}
      globalSeverityThreshold={globalSeverityThreshold}
      categorySpecificThresholds={categorySpecificThresholds}
      onCategorySelect={handleCategorySelect}
      onGlobalSeverityChange={setGlobalSeverityThreshold}
      onCategorySeverityChange={(category, threshold) =>
        setCategorySpecificThresholds((prev) => ({ ...prev, [category]: threshold }))
      }
    />
  );
};
```

### 严重性级别

该组件支持 Azure 的严重性级别：

- **级别 0（Safe）**：内容合适且安全
- **级别 2（Low）**：内容在某些上下文中可能不合适
- **级别 4（Medium）**：内容不合适，应予过滤
- **级别 6（High）**：内容有害，应予屏蔽

### 内容类别

支持四个预定义类别：

1. **Hate**：基于受保护特征攻击或使用歧视性语言的内容
2. **Sexual**：描述性活动或其他性内容的内容
3. **SelfHarm**：宣扬、鼓励或描绘自残行为的内容
4. **Violence**：描绘死亡、暴力或身体伤害的内容

### 配置输出

该组件生成与 Azure Text Moderation 护栏兼容的配置对象：

```json
{
  "categories": ["Hate", "Violence"],
  "severity_threshold": 2,
  "severity_threshold_by_category": {
    "Hate": 4,
    "Violence": 2
  }
}
```

## PII 配置

现有的 PII 配置组件提供类似功能，用于配置 PII 实体检测和动作（MASK/BLOCK）。

### 文件

- `azure_text_moderation_types.ts` - TypeScript 接口和常量
- `azure_text_moderation_configuration.tsx` - 主配置组件
- `azure_text_moderation_example.tsx` - 使用示例
- `pii_configuration.tsx` - PII 配置组件
- `pii_components.tsx` - PII UI 组件
- `types.ts` - PII TypeScript 接口
