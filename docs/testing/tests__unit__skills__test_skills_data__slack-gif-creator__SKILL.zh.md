---
name: slack-gif-creator
description: Knowledge and utilities for creating animated GIFs optimized for Slack. Provides constraints, validation tools, and animation concepts. Use when users request animated GIFs for Slack like "make me a GIF of X doing Y for Slack."
metadata:
  internal: true
---

# Slack GIF 创建器

一个工具包，提供创建针对 Slack 优化的动图 GIF 所需的工具和知识。

## Slack 要求

**尺寸：**
- Emoji GIF：128x128（推荐）
- 消息 GIF：480x480

**参数：**
- FPS：10-30（越低文件越小）
- 颜色数：48-128（越少文件越小）
- 时长：Emoji GIF 保持在 3 秒以内

## 核心工作流

```python
from core.gif_builder import GIFBuilder
from PIL import Image, ImageDraw

# 1. Create builder
builder = GIFBuilder(width=128, height=128, fps=10)

# 2. Generate frames
for i in range(12):
    frame = Image.new('RGB', (128, 128), (240, 248, 255))
    draw = ImageDraw.Draw(frame)

    # Draw your animation using PIL primitives
    # (circles, polygons, lines, etc.)

    builder.add_frame(frame)

# 3. Save with optimization
builder.save('output.gif', num_colors=48, optimize_for_emoji=True)
```

## 绘制图形

### 处理用户上传的图片

如果用户上传了图片，请考虑他们想要：
- **直接使用**（例如"让这张图动起来"、"把它拆成多帧"）
- **作为灵感参考**（例如"做一个类似的东西"）

使用 PIL 加载和处理图片：
```python
from PIL import Image

uploaded = Image.open('file.png')
# Use directly, or just as reference for colors/style
```

### 从零开始绘制

从零开始绘制图形时，使用 PIL 的 ImageDraw 图元：

```python
from PIL import ImageDraw

draw = ImageDraw.Draw(frame)

# Circles/ovals
draw.ellipse([x1, y1, x2, y2], fill=(r, g, b), outline=(r, g, b), width=3)

# Stars, triangles, any polygon
points = [(x1, y1), (x2, y2), (x3, y3), ...]
draw.polygon(points, fill=(r, g, b), outline=(r, g, b), width=3)

# Lines
draw.line([(x1, y1), (x2, y2)], fill=(r, g, b), width=5)

# Rectangles
draw.rectangle([x1, y1, x2, y2], fill=(r, g, b), outline=(r, g, b), width=3)
```

**不要使用：** Emoji 字体（跨平台不可靠），也不要假设本技能中带有预打包的图形资源。

### 让图形更好看

图形应该看起来精致、有创意，而不是简陋。方法如下：

**使用更粗的线条** —— 轮廓和线条始终设置 `width=2` 或更高。细线（width=1）看起来断断续续且业余。

**增加视觉层次**：
- 背景使用渐变（`create_gradient_background`）
- 叠加多个形状以增加复杂度（例如一颗大星里面套一颗小星）

**让形状更有趣**：
- 不要只画一个普通圆形 —— 加上高光、圆环或图案
- 星星可以加光晕（在后面画更大、半透明的版本）
- 组合多个形状（星星 + 闪光、圆形 + 圆环）

**注意配色**：
- 使用鲜艳、互补的颜色
- 增加对比度（浅色形状用深色轮廓，深色形状用浅色轮廓）
- 考虑整体构图

**复杂形状**（心形、雪花等）：
- 组合使用多边形和椭圆
- 仔细计算点位以保证对称
- 添加细节（心形可以加一条高光曲线，雪花有精细的分支）

发挥创意，注重细节！一个好的 Slack GIF 应该看起来精致，而不是像占位图。

## 可用工具

### GIFBuilder（`core.gif_builder`）

组装帧并针对 Slack 优化：
```python
builder = GIFBuilder(width=128, height=128, fps=10)
builder.add_frame(frame)  # Add PIL Image
builder.add_frames(frames)  # Add list of frames
builder.save('out.gif', num_colors=48, optimize_for_emoji=True, remove_duplicates=True)
```

### 校验器（`core.validators`）

检查 GIF 是否满足 Slack 要求：
```python
from core.validators import validate_gif, is_slack_ready

# Detailed validation
passes, info = validate_gif('my.gif', is_emoji=True, verbose=True)

# Quick check
if is_slack_ready('my.gif'):
    print("Ready!")
```

### 缓动函数（`core.easing`）

让运动平滑而非线性：
```python
from core.easing import interpolate

# Progress from 0.0 to 1.0
t = i / (num_frames - 1)

# Apply easing
y = interpolate(start=0, end=400, t=t, easing='ease_out')

# Available: linear, ease_in, ease_out, ease_in_out,
#           bounce_out, elastic_out, back_out
```

### 帧辅助函数（`core.frame_composer`）

满足常见需求的便捷函数：
```python
from core.frame_composer import (
    create_blank_frame,         # Solid color background
    create_gradient_background,  # Vertical gradient
    draw_circle,                # Helper for circles
    draw_text,                  # Simple text rendering
    draw_star                   # 5-pointed star
)
```

## 动画概念

### 抖动/震动

用振荡偏移对象的位置：
- 将 `math.sin()` 或 `math.cos()` 与帧索引结合使用
- 加入小幅随机变化以获得自然感
- 应用于 x 和/或 y 位置

### 脉冲/心跳

有节奏地缩放对象大小：
- 使用 `math.sin(t * frequency * 2 * math.pi)` 实现平滑脉冲
- 心跳效果：两次快速脉冲然后停顿（调整正弦波）
- 在基础大小的 0.8 到 1.2 倍之间缩放

### 弹跳

物体下落并反弹：
- 落地时使用 `interpolate()` 配合 `easing='bounce_out'`
- 下落（加速）使用 `easing='ease_in'`
- 每帧增加 y 方向速度以模拟重力

### 旋转

让对象绕中心旋转：
- PIL：`image.rotate(angle, resample=Image.BICUBIC)`
- 摇摆效果：角度使用正弦波而非线性变化

### 淡入/淡出

逐渐出现或消失：
- 创建 RGBA 图像，调整 alpha 通道
- 或使用 `Image.blend(image1, image2, alpha)`
- 淡入：alpha 从 0 到 1
- 淡出：alpha 从 1 到 0

### 滑动

将对象从屏幕外移动到目标位置：
- 起始位置：画面边界之外
- 结束位置：目标位置
- 使用 `interpolate()` 配合 `easing='ease_out'` 实现平滑停止
- 需要过冲效果时使用 `easing='back_out'`

### 缩放

通过缩放和定位实现变焦效果：
- 放大：从 0.1 缩放到 2.0，裁剪中心区域
- 缩小：从 2.0 缩放到 1.0
- 可以增加运动模糊以增强戏剧感（PIL 滤镜）

### 爆炸/粒子迸发

创建向外辐射的粒子：
- 生成具有随机角度和速度的粒子
- 更新每个粒子：`x += vx`、`y += vy`
- 加入重力：`vy += gravity_constant`
- 随时间让粒子淡出（降低 alpha）

## 优化策略

仅在用户要求减小文件大小时，采用以下几种方法：

1. **减少帧数** —— 降低 FPS（用 10 代替 20）或缩短时长
2. **减少颜色数** —— 用 `num_colors=48` 代替 128
3. **缩小尺寸** —— 用 128x128 代替 480x480
4. **去除重复帧** —— 在 save() 中使用 `remove_duplicates=True`
5. **Emoji 模式** —— `optimize_for_emoji=True` 自动优化

```python
# Maximum optimization for emoji
builder.save(
    'emoji.gif',
    num_colors=48,
    optimize_for_emoji=True,
    remove_duplicates=True
)
```

## 理念

本技能提供：
- **知识**：Slack 的要求和动画概念
- **工具**：GIFBuilder、校验器、缓动函数
- **灵活性**：使用 PIL 图元自行编写动画逻辑

它不提供：
- 死板的动画模板或预制函数
- Emoji 字体渲染（跨平台不可靠）
- 技能内置的预打包图形库

**关于用户上传图片的说明**：本技能不包含预置图形，但如果用户上传了图片，请用 PIL 加载并处理 —— 根据他们的请求判断是想直接使用，还是仅作为灵感参考。

发挥创意！组合各种概念（弹跳 + 旋转、脉冲 + 滑动等），并充分利用 PIL 的全部能力。

## 依赖

```bash
pip install pillow imageio numpy
```
