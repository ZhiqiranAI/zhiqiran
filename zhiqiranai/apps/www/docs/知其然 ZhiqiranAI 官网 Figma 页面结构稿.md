# 知其然 ZhiqiranAI 官网 Figma 页面结构稿

版本：
V1.0 官网视觉设计规范

设计目标：

打造一个“会展示理解过程”的 AI 教育品牌官网。

核心体验：

用户不是浏览一个 AI 工具介绍页面，而是在体验：

问题 → 理解 → 推导 → 表达 → 验证 → 沉淀

这一完整知识形成过程。

---

# 1. Figma 基础规范

# 1.1 Desktop Frame

## 主设计尺寸

```
1440 × Auto Height
```

推荐：

```
Frame Width:
1440px

Content Max Width:
1200px
```

---

# 1.2 Grid 栅格

Desktop:

```
Columns:
12

Margin:
120px

Gutter:
24px
```

结构：

```
|120|----|----|----|----|----|----|----|----|120|
```

---

# 1.3 Tablet

```
1024px
```

Grid:

```
8 columns

Margin:
48px

Gutter:
24px
```

---

# 1.4 Mobile

Frame:

```
390 × Auto
```

Grid:

```
4 columns

Margin:
20px

Gutter:
16px
```

---

# 1.5 页面基础间距系统

采用 8pt System。

```
8
16
24
32
48
64
80
120
160
```

---

# 2. 全局组件规范

---

# 2.1 Header

## Frame

高度：

```
80px
```

布局：

```
Logo          Nav             Button
```

---

## Logo组件

尺寸：

Desktop:

```
160×40
```

结构：

```
图标
+
知其然
+
ZhiqiranAI
```

---

## 导航

字体：

16px

颜色：

#4B5563

菜单：

```
首页
产品
学科能力
关于我们
合作
```

---

Hover:

文字颜色：

#2563EB

底部：

2px 蓝色线条动画。

---

## Header CTA

按钮：

```
120×40
```

文案：

```
立即体验
```

圆角：

20px

效果：

Hover:

Scale 1.05

阴影：

0 8px 24px rgba(37,99,235,.25)

---

# 3. Page 01 Hero 首屏

Frame:

```
1440 × 900
```

背景：

深蓝渐变。

---

# Layout

左右结构：

```
600px          600px


文字区域       AI演示区域
```

Gap:

80px

---

# 左侧内容

## Label

位置：

顶部

组件：

```
AI EDUCATION PLATFORM
```

字体：

14px

颜色：

#1F7A8C

---

## H1

尺寸：

72px

行高：

88px

文案：

```
知其然
见其所以然
```

---

文字效果：

第一行：

Blur(10px)

↓

Clear

第二行：

SVG路径书写动画。

---

## Subtitle

尺寸：

24px

文案：

```
不止回答问题，
更把知识讲明白。
```

---

## Description

尺寸：

16px

宽：

480px

文案：

```
面向初高中的多模态 AI 教育助手。
通过文本讲解、手写公式、
交互图形和动画视频，
把答案转化为真正适合学习的内容。
```

---

## Buttons

布局：

横排。

Button Primary:

```
144×48
```

文案：

立即体验

Button Secondary:

```
144×48
```

文案：

观看演示

---

# 右侧 Hero Demo

Frame:

```
600×600
```

---

中心组件：

AI Knowledge Canvas

尺寸：

```
520×520
```

---

内部结构：

## Question Card

尺寸：

320×100

内容：

```
为什么函数图像这样变化？
```

出现：

Fade Up

---

## Thinking Path

节点：

```
题目理解

↓

知识点识别

↓

方法选择
```

组件：

Node Card

尺寸：

160×48

---

## Output Card

尺寸：

400×260

包含：

```
公式
图形
总结
```

---

动画：

滚动进入：

节点依次点亮。

---

# 4. Page 02 品牌价值区

## Frame

高度：

800px

---

# 页面标题

位置：

顶部居中

字号：

48px

文案：

```
不只是给答案，
而是把答案讲明白
```

---

# 横向滚动区域

高度：

420px

三个 Card 横排。

---

## Card Component

尺寸：

360×360

圆角：

24px

背景：

White

阴影：

0 20px 60px rgba(0,0,0,.08)

---

## Card 01

Title:

```
理解问题
```

Icon:

放大镜

内容：

```
先知道问题是什么，
再开始解决问题。
```

---

## Card 02

Title:

```
展开过程
```

Icon:

路径节点

内容：

```
展示每一步为什么成立。
```

---

## Card 03

Title:

```
验证结果
```

Icon:

Check

内容：

```
让答案可检查，
让学习更可信。
```

---

滚动效果：

Vertical Scroll

↓

Horizontal Translate

---

# 5. Page 03 多模态能力展示

Frame:

```
1440×1100
```

---

标题：

```
用多模态表达，
把知识变成可理解内容
```

---

中心：

3D Knowledge Object

尺寸：

600×600

---

周围五个能力节点：

采用环形布局。

```
       文本

公式       图形


动画       分享
```

---

Node Component:

尺寸：

160×160

结构：

Icon

Title

Description

---

节点进入动画：

Scale:

0.8 → 1

Opacity:

0 → 1

Delay:

100ms

---

# 6. Page 04 Scroll Story 页面

核心展示页面。

Frame:

高度：

2000px

---

Sticky Container:

```
position:
sticky

top:
120px
```

---

左侧：

固定标题。

右侧：

内容变化。

---

左：

```
一次讲解，
如何变成一次学习？
```

---

右侧步骤：

## Step 01

问题

## Step 02

理解

## Step 03

推导

## Step 04

验证

## Step 05

沉淀

---

滚动：

每滚动400px：

切换一个状态。

---

# 7. Page 05 学科矩阵

Frame:

900px

---

标题：

```
不同学科，
拥有不同表达方式
```

---

Cards:

横向 Carousel。

---

Card:

400×500

---

## 知其文

颜色：

#B45309

视觉：

文字展开。

---

## 知其数

颜色：

#2563EB

视觉：

公式+坐标。

---

## 知其理

颜色：

#0891B2

视觉：

物理模型。

---

## 知其化

颜色：

#16A34A

视觉：

分子结构。

---

## 知其史

颜色：

#CA8A04

视觉：

时间线。

---

# 8. Page 06 差异化比较

Frame:

1000px

---

左右Split。

Left:

传统AI

Right:

知其然

---

Left Card:

灰色。

流程：

```
问题

↓

答案
```

---

Right Card:

蓝色。

流程：

```
问题

↓

理解

↓

推导

↓

表达

↓

验证

↓

复用
```

---

动画：

右侧路径逐步点亮。

---

# 9. Page 07 内容资产

Frame:

800px

---

标题：

```
一次讲解，
成为长期学习资产
```

---

中心：

Knowledge Card Stack

尺寸：

600×400

---

卡片：

```
生成

↓

保存

↓

分享

↓

复习
```

---

动画：

卡片层叠展开。

---

# 10. Page 08 About

Frame:

900px

---

背景：

#1D3557

---

中心文字：

```
AI不只是会回答，
更应该会教学。
```

字号：

56px

颜色：

White

---

背景动画：

知识节点流动。

---

# 11. Page 09 CTA

Frame:

600px

---

标题：

```
从知道答案，
到真正理解答案
```

---

正文：

```
和知其然一起，
让每一次提问，
都成为一次真正有收获的学习。
```

---

Button:

```
立即体验
```

尺寸：

160×52

---

# 12. Footer

高度：

300px

背景：

#14243D

---

结构：

```
Logo


导航


联系方式


Slogan
```

---

Slogan:

```
知其然 · 见其所以然
```

---

# 13. Figma Component Library

建立：

## Button

Variants:

```
Primary
Secondary
Ghost
```

---

## Card

Variants:

```
Knowledge Card

Subject Card

Feature Card

Story Card
```

---

## Icon

统一：

24px

48px

64px

---

## Motion Components

命名：

```
Motion/FadeUp

Motion/PathDraw

Motion/CardExpand

Motion/HorizonScroll

Motion/NodeGlow
```

---

# 14. Prototype 页面连接

Figma Prototype:

---

Hero

↓

Scroll

↓

Brand Value

设置：

```
Smart Animate

800ms

Ease Out
```

---

Card Hover:

```
Scale 1.03

Shadow Increase
```

---

Horizontal Scroll:

```
Scroll Behavior:
Horizontal
```

---

# 15. 最终设计目标

整个官网应该形成：

第一屏：

“这是 AI 教育品牌”

第二屏：

“它不是普通 AI”

第三屏：

“它会用不同方式教学”

第四屏：

“它展示知识如何形成”

第五屏：

“它覆盖完整学科体系”

最后：

“它正在重新定义 AI 教学表达”

最终品牌印象：

> 知其然不是一个回答问题的 AI，而是一套让理解过程被看见的 AI 教育基础设施。
