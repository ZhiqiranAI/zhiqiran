# 知其然 · 全站改版可实现方案

> 版本：v2「Moss & Sun / 苔与光」
> 范围：首页着陆页、学习路径（新增板块）、课程库、板块页、课程详情、课堂模式、404，以及全局导航 / 主题 / 设置 / 转场。
> 技术栈：Astro 7 + React 19 岛屿 + 原生 CSS 设计令牌 + GreatUI（复制粘贴组件）。

---

## 1. 改版目标

| 目标 | 落地方式 |
| --- | --- |
| 去 AI 感、建立辨识度 | 黏土质感 + 手作贴纸 + 错落版式 + 大号描边序号，替代通用玻璃拟态 |
| 绿色系、明亮有活力 | 草绿主色 + 柠檬 / 向日葵 / 珊瑚三枚高饱和点缀，奶油纸绿画布 |
| 新增功能板块 | 新增 `/paths` 学习路径，并在首页、导航、页脚、课程页入口串联 |
| 趣味性着陆页 | Hero 真实可交互「波长实验」，课程目录 tab 预览，学习进度仪表盘演示 |
| 与现有功能适配 | 复用内容集合、`zqr:completed` 进度、亮暗主题、字号、动效设置与百叶窗转场 |

设计关键词：**黏土、手作、生长、可试错、看得见**。

---

## 2. 视觉系统

### 2.1 设计原则

1. **黏土而非玻璃**：所有容器使用双层外阴影 + 顶部内高光，像压出来的软陶，而不是半透明玻璃。
2. **手作而非精密**：贴纸轻微旋转（-2° ~ 1.5°）、手绘下划线、点阵底纹、虚线分隔，允许「不完美」。
3. **错落而非栅格化**：Bento 4/2 栅格、路径卡跨列、封面大号幽灵序号，制造节奏差。
4. **内容即演示**：首屏滑块、目录筛选、进度记录都是真实可操作的，不是装饰图。

### 2.2 色彩令牌

文件：`src/styles/global.css`

| 令牌 | 亮色 | 暗色 | 用途 |
| --- | --- | --- | --- |
| `--bg-0` | `#f4faeb` | `#06170f` | 页面画布（奶油纸绿 / 夜苔） |
| `--bg-image` | 多层径向渐变 | 低饱和绿光晕 | 页面底层光斑 |
| `--text-1` | `#12321f` | `#ecf7e8` | 标题 / 主文字 |
| `--text-2` | `#46624f` | `#a9c4b1` | 正文 |
| `--text-3` | `#7b927f` | `#74907c` | 辅助信息 |
| `--brand` | `#1fae5b` | `#4ade80` | 主品牌绿 |
| `--brand-2` | `#3ed07a` | `#6ee7a0` | 品牌亮绿 |
| `--lime` | `#b6e84a` | 同 | 高亮、下划线、进度 |
| `--sun` | `#ffc93c` | 同 | 数学 / 提示 / 胶带 |
| `--coral` | `#ff7a59` | 同 | 强调贴纸、错误态 |
| `--sky` | `#55c8e8` | 同 | 计算机 / 物理语义色 |
| `--grape` | `#a78bfa` | 同 | 备用点缀 |
| `--clay-cream` | `#fff6dd` | — | 贴纸底色 |
| `--clay-edge` | `rgba(18,50,31,.09)` | `rgba(148,210,166,.12)` | 黏土描边 |
| `--grad-card` | 白 → 浅绿 | 深森林 | 卡片表面 |
| `--grad-brand` | 柠檬 → 亮绿 → 主绿 | 同 | 主按钮 / 大横幅 |

板块语义色（`src/data/sections.ts`）：物理 `#1fae5b`、数学 `#e0a800`、计算机 `#2fa8c4`、生物 `#7cb342`。

### 2.3 黏土阴影与圆角

```css
--clay-shadow:
  0 16px 0 -8px rgba(24, 96, 52, .16),      /* 底部厚边，压出体积 */
  0 30px 48px -30px rgba(18, 50, 31, .4),   /* 环境投影 */
  inset 0 3px 0 rgba(255, 255, 255, .95),   /* 顶部受光 */
  inset 0 -6px 0 rgba(18, 50, 31, .05);     /* 底部暗面 */
--clay-inset: inset 0 2px 6px rgba(18, 50, 31, .08);

--r-sm: 12px;  --r-md: 18px;  --r-lg: 28px;  --r-xl: 40px;
```

卡片 hover：`translateY(-6px) rotate(-0.4deg)` + 阴影加深；按钮 hover 上浮 3px，active 下压 2px。

### 2.4 字体与排版

- 显示字体：`Baloo 2`（Google Fonts，圆润几何感），中文回退 `PingFang SC → Hiragino Sans GB → Microsoft YaHei`。
- 正文字体：同族；等宽数字使用 `SFMono-Regular / JetBrains Mono`。
- 首页 H1：`clamp(32px, 4vw, 58px)`（移动端 32px 起，避免中文标点孤行）。
- 路径页 H1：`clamp(32px, 5vw, 66px)`。
- 正文：15–16px / 1.85；辅助 12–13px。
- 大号幽灵序号：`font-variant-numeric: tabular-nums`、低透明度品牌色。

### 2.5 图形语言

| 元素 | 规范 |
| --- | --- |
| 黏土 blob | `border-radius: 46% 54% 58% 42% / 48% 44% 56% 52%`，低饱和 accent 填充 |
| 贴纸 `.clay-sticker` / `.eyebrow` | 奶油底、2px 描边、`rotate(-1.2deg)`、底部硬阴影 |
| 手绘下划线 `.ink-underline` | 柠檬色 8px 高、圆角、略高于基线 |
| 点阵底纹 `.dot-field` | `radial-gradient` 1px 点，间距 18px，透明度 0.1 |
| 胶带 `.lab__tape` | 半透明向日葵色矩形、轻微旋转 |
| 封面序号 | 96–140px、`opacity: .1`、随 hover 提亮 |

---

## 3. 信息架构

```
/                     首页（着陆页）
/paths                学习路径（新增板块）
/learn                课程库（板块选择）
/learn/section/:slug  板块页（知识框架：K12 年级 / 学科模块，点开后再选单元或方向）
/learn/section/:slug/k12/:grade/:unit      学习路径关卡（K12 单元）
/learn/section/:slug/system/:module/:sub   学习路径关卡（学科体系方向）
/learn/:slug          课程详情（目录 + 正文 + 可视化 + 完成标记）
/classroom            课堂模式（预览占位）
/404                  错误页
```

导航（`FloatingNav.tsx`）：

- 主导航：首页 / 课程 / 学习路径 / 课堂模式（中英双行、编号 01–04）。
- 快速跳转：学习方式 `/#modes`、课程目录 `/#catalog`、学习进度 `/#progress`。
- 右侧常驻：主题切换、设置、菜单折叠。
- 展开面板 `openHeight = Math.min(596, viewportHeight - 40)`，保证 4 条链接不裁切。

---

## 4. 着陆页结构（`src/pages/index.astro`）

| # | 区块 | 内容 | 交互 |
| --- | --- | --- | --- |
| 1 | Hero | 主张「把为什么，捏成看得见的东西」；3 项统计 | 右侧黏土实验卡：波长滑块 400–700nm，实时改变天空颜色与散射强度（瑞利 1/λ⁴）；预设 440/480/530/650 |
| 2 | Ticker | 「先看见 · 再理解 · 再推演 · 讲给别人听」 | 无缝滚动，hover 暂停 |
| 3 | Modes `#modes` | 富媒体文本 / 课堂模式两张黏土卡 | 卡片 spotlight + 3D tilt |
| 4 | Catalog `#catalog` | 6 门课程预览 + tab 筛选 | tab 切换分类；空态提示「这个板块还在长」 |
| 5 | Progress `#progress` | 环形掌握度、连续天数、周格、课程行 | 无本地数据时展示「演示数据」；点击「记录今天」写入真实数据并切换到「本机数据」 |
| 6 | Paths `#paths` | 3 条路径横向预览 | 读取 `zqr:completed` 与 `/paths` 同步 |
| 7 | Features `#features` | Bento 工具箱 6 格（4/2 错落） | reveal 入场、spotlight |
| 8 | CTA | 绿色大横幅「今天，先问一个为什么」 | 主按钮进入 `/learn` |
| 9 | Footer | 学习 / 关于两组链接 | — |

### 4.1 Hero 波长实验实现要点

- 颜色插值：`stops = [400 紫, 450 蓝, 490 青, 530 绿, 580 黄, 620 橙, 680 红]`，线性插值得到 `rgb()`。
- 散射强度：`ratio = min(1, (460 / λ)^4)`，映射为强度条宽度三档文案（很强 / 中等 / 较弱）。
- DOM：`[data-wave-input]`、`[data-wave-label]`、`[data-scatter]`、`[data-wave-sky]`，样式通过 `--sky-top` 自定义属性驱动，避免整段 style 重写。
- 层级：`.hero__wash { z-index: 0 }`，`.hero__grid { z-index: 2 }`，防止光晕遮住文字。

### 4.2 学习进度仪表盘

```
存储键                 结构                   写入时机
zqr:days              ["2026-11-14", ...]     点击「记录今天」
zqr:completed         ["why-sky-is-blue", ...] 课程页「标记本章完成」
```

- 有任一真实数据 → `hasReal = true`，徽标显示「本机数据」；否则展示 3 天演示 + 1 门已完成，徽标「演示数据」。
- 环形进度：`circumference = 2π × 50`，`strokeDashoffset = circumference × (1 - percent / 100)`。
- 连续天数：从今天往前逐日检查，最多回溯 60 天；今天未记录不中断已有连续。
- 周格：周一为第 0 格，`is-done` / `is-today` 两个状态类。
- `pageshow` 事件重新计算，兼容 bfcache 返回。

---

## 5. 学习路径板块（新增）

文件：`src/data/paths.ts`、`src/pages/paths.astro`

| 路径 | accent | 站点 | 可读 |
| --- | --- | --- | --- |
| 好奇心入门 | `#1fae5b` | 天空为什么蓝 / 四季 / 排序 | 3 |
| 看见自然 | `#2fa8c4` | 天空为什么蓝 / 四季 / 折射与彩虹（编写中） | 2 |
| 算法启蒙 | `#e0a800` | 排序 / 复杂度 / 数据结构（后两者编写中） | 1 |

- 数据类型：`PathStep { title, slug?, note? }`、`LearningPath { id, title, en, tag, level, description, accent, steps }`。
- 状态：已完成 / 可读 / 编写中；`编写中` 不可点击。
- 进度条读取 `zqr:completed`，显示 `已完成数 / 总站点数`。
- 版式：≥1001px 三列，第 1 张与第 3 张跨两列，提示卡占第 3 列；≤1000px 两列；≤680px 单列。

### 5.1 数学知识地图

文件：`src/data/sections.ts`（`Section.domains`）、`src/pages/learn/section/[section].astro`

| 领域 | 对应 topics | 课程 |
| --- | --- | --- |
| 几何 Geometry | 几何 | 三角形内角和 |
| 代数 Algebra | 代数 | 负负得正 |
| 统计与概率 Probability | 概率 | 生日悖论 |

- 只有配置了 `domains` 的板块才渲染地图，目前为数学板块；其余板块保留原有筛选结构。
- 卡片展示领域序号、英文名、领域名、一句导语、课程数量与 topics；课程数按该板块内命中 `domain.topics` 的课程实时统计。
- 点击卡片：触发同值 `[data-topic]` 芯片，复用既有筛选与计数逻辑，并平滑滚动到 `.docs`（顶部偏移 92px）。
- 版式：三列黏土卡；≤980px 两列；≤680px 单列。

---

## 6. 组件规范

### 6.1 按钮 `.btn`

| 变体 | 表面 | 交互 |
| --- | --- | --- |
| `.btn--primary` | `--grad-brand` + 深绿底边 `0 6px 0 -1px #0d6b36` | hover 上浮 3px，active 下压 2px |
| `.btn--ghost` | 白底 + 2px 黏土边 | hover 浅绿底 |
| `.btn--sm` | 高度 38px、圆角 14px | 同上 |

### 6.2 课程卡 `CourseCard.astro`

- 结构：封面（blob ×2、幽灵序号、分类贴纸、章节数、叶形 SVG）→ 标题 → 简介 → 级别 / 时长 → 「详情与进度」。
- 封面底色：`color-mix(in srgb, var(--accent) 22%, #f7fcee)`，暗色自动降低明度。
- hover：卡片整体上浮 6px，封面序号提亮，右下角翻转图标旋转 180°。
- **3D 翻面**：卡片正面为按钮，点击后 `rotateY(180deg)` 展示背面；背面包含课程简介、章节 / 时长 / 难度、本机进度条与百分比、「打开这一课」链接和「翻回」按钮。
- 翻面状态：`.flip-card.is-flipped`；`aria-expanded` 同步；键盘 Enter / Space 翻转，Esc 翻回；鼠标点击不抢焦点，键盘操作自动聚焦背面主链接。
- 进度数据：翻面时读取 `zqr:completed`，命中则徽标「已完成」、进度 100%，否则显示「本机已完成 X / N 门课程」。

### 6.3 其他

| 组件 | 要点 |
| --- | --- |
| `.eyebrow` | 中英双语贴纸，旋转 -1.2° |
| `.tab` | 白底胶囊；选中态填充分类 accent，`aria-selected` 同步 |
| `.dash` | 仪表盘卡：环形 + 周格 + 课程行 + 按钮 |
| `.lp-card` | 路径卡：accent blob、编号、步骤时间线、底部进度条 |
| `.bento__tile` | 6 栅格；`--wide` 跨 4、`--slim` 跨 2 |
| `.stat-card` | 课程库统计：黏土卡 + 绿色大数字 |

### 6.4 内嵌可视化组件（`src/components/demos`）

统一容器配方，与课程卡同一套黏土语言：`padding 18px`、`2px solid var(--clay-edge)`、`var(--r-lg)` 圆角、`var(--grad-card)` 表面、`var(--clay-shadow)` 投影；内部舞台用 `var(--bg-0)` + `var(--clay-inset)`，形成「嵌进纸面的窗口」，替代此前的深色玻璃画布。

| 组件 | 课程 | 交互 |
| --- | --- | --- |
| `SkyColorDemo` | 为什么天空是蓝色的？ | 400–700nm 滑块 + 4 个预设；天空渐变、散射强度条随波长实时变化 |
| `AngleSumDemo` | 三角形内角和 | 三顶点可拖拽 + 3 个预设；角度楔形、读数与「180°」实时更新 |
| `NumberLineDemo` | 负负得正 | a / b 各 −3–3 滑块；数轴跳跃弧线按符号着色，结果与说明实时更新 |
| `BirthdayDemo` | 生日悖论 | 1–60 人滑块；概率曲线 + 面积填充 + 当前点，对比「按人数估算」与真实概率 |
| `SortDemo` | 排序，为什么这么难？ | 播放 / 暂停 / 打乱；16 根柱子实时比较、交换与归位 |

- 全部保留原有功能，只替换外观；颜色一律取设计令牌，暗色主题自动适配。
- **JS 动态创建的元素必须用 `:global(...)` 作用域**（如 `.sort__bars :global(.bar)`、`.numline__stage :global(.numline__arc)`），否则 Astro 的 `data-astro-cid-*` 不会落到这些节点上。
- 跨控件共享的派生颜色写在外层容器（如 `--wave-rgb` 设在 `[data-sky-demo]` 上），保证同层仪表可继承。
- 组件根节点带 `data-reveal`，与其他区块共享入场节奏；`html[data-motion="off"]` 时直接可见。

---

## 7. 交互逻辑与状态

### 7.1 全站脚本 `src/scripts/site.ts`

| 能力 | 触发 | 行为 |
| --- | --- | --- |
| 滚动入场 | `[data-reveal]` | IntersectionObserver，threshold 0.14，进入后加 `.is-visible` 并取消观察 |
| 卡片光斑 | `[data-spotlight]` | `pointermove` 写入 `--mx/--my` |
| 3D 倾斜 | `[data-tilt]` | 仅 `hover: hover and pointer: fine`；`perspective(1200px) rotateX/rotateY` |
| 旧版导航 | `#site-header` / `#nav-toggle` | 保留兼容，当前页面已由 FloatingNav 取代 |

### 7.2 主题、字号、动效

| 存储键 | 值 | 设置入口 |
| --- | --- | --- |
| `zqr:theme` | `light` / `dark`（默认 `light`） | 导航栏太阳/月亮；设置面板 |
| `zqr:font` | `sm` / `md` / `lg` | 设置面板，写入 `--reading-scale` |
| `zqr:motion` | `on` / `off` | 设置面板，写入 `html[data-motion="off"]` |
| `zqr:path` | `["why-sky-is-blue", ...]` | 设置面板「学习路径」，拖拽/箭头调整后自动保存 |

- `BaseLayout` 内联脚本在首帧前读取，避免闪烁；`SiteSettings` 保留「跟随系统」选项供用户主动选择。
- 主题切换通过 View Transitions + `clip-path: circle()` 从点击位置扩散（`zqr-circular-wipe`）。
- 动效关闭时：所有 `[data-reveal]` 直接可见，动画/过渡时长降为 0.001ms，百叶窗与遮罩禁用。

### 7.3 页面转场

- `PageTransition.tsx` 拦截站内链接，写入 `sessionStorage zqr:nav` 后跳转。
- `VenetianBlindsPageTransition.tsx` 以绿色叶片遮罩覆盖新页面，再收起；`startCovered` 时直接进入 `exiting`，避免首帧闪烁。
- `main { padding-top: 92px }` 预留悬浮导航高度。
- bfcache 返回时复位遮罩与导航状态。

### 7.4 课程完成标记

- 课程详情 `[data-complete]` 点击后把 `course.id` 写入 `zqr:completed`（去重）。
- 首页进度、课程卡翻面、`/paths` 进度、继续学习入口全部读取同一键，保持单一数据源。

### 7.5 设置面板 · 学习路径

- 入口：设置面板「学习路径」区块，列出全部课程（按 `order` 初始化）。
- 拖拽：HTML5 Drag & Drop，`dragover` 时按指针 Y 与条目中线比较实时插入；`dragend` 自动保存。
- 触屏 / 键盘：每条目提供上移 / 下移按钮，移动后焦点停留在原按钮，编号自动重排。
- 保存：`zqr:path` 存课程 id 数组，状态徽标「默认顺序 → 已保存 · 本机」；「恢复默认顺序」清除该键并还原 `order`。
- 应用：`/paths` 的「好奇心入门」按保存顺序重排步骤并重新编号，同时显示「我的顺序」贴纸；未保存时保持作者编排顺序。
- 共享工具：`src/lib/pathOrder.ts`（`readPathOrder` / `savePathOrder` / `clearPathOrder` / `sortByPathOrder`），并派发 `zqr:path-change` 事件供其他模块监听。

### 7.6 卡片 3D 翻面

- 触发：点击课程卡正面按钮；`.flip-card.is-flipped .flip-card__inner { transform: rotateY(180deg) }`，`0.72s` 弹性缓动。
- 层叠：正反面同占一个网格单元，`backface-visibility: hidden`；背面绝对定位铺满，装饰 blob 被裁切不外溢。
- 状态更新：翻面瞬间读取 `zqr:completed`，刷新徽标、进度条宽度、百分比与课程级汇总；`pageshow` 时对所有卡片重新同步。
- 交互细节：翻面后正面 `pointer-events: none`，背面接管点击；「翻回」与 Esc 复位；`prefers-reduced-motion` 下时长降为 0.001ms。

### 7.7 知识框架双模式与关卡路径

板块页在课程之上多了一层「分类板块」，同一批知识点有两种进入方式：

| 模式 | 第一层 | 第二层 | 路由 |
| --- | --- | --- | --- |
| K12 | 年级册次（小学 1–6、初中 7–9、高中必修 / 选必） | 教材单元 | `.../k12/:grade/:unit` |
| 学科体系 | `taxonomy.json` 的模块（代数 / 几何…） | 二级方向（方程 / 函数…） | `.../system/:module/:sub` |

- 数据：`src/data/curriculum/{math,physics,computer,biology}.ts`，`index.ts` 归一化、校验并提供查询；知识点 id 由「单元 id + 序号」自动生成。
- 切换组件 `KnowledgeBrowser.astro`：`.k-switch` 滑块 + 两个 `[data-kb-panel]`，切换只改 `hidden` 与根节点 `data-mode`，不重建 DOM。
- 状态：`?mode=` 优先 → `localStorage["zqr:knowledge-mode"]` 兜底；`#grade-*` / `#module-*` 会自动切到对应模式、展开学段并滚动定位。
- 关卡路径 `LearningPath.astro`：桌面为左右摆动的 S 形，平板（rail ≥660px）居中左右分列，移动端为微曲竖线；SVG `preserveAspectRatio="none"` + `vector-effect="non-scaling-stroke"`，节点用百分比定位。
- 节点状态由 `zqr:completed` 推导：`done / current / planned`；无 `slug` 的知识点显示「内容筹备中」。

---

## 8. 响应式

| 断点 | 调整 |
| --- | --- |
| ≥1200px | 容器 1200px；首页 Hero 左右分栏；Bento 6 栅格 |
| 1001–1200px | Hero 保持双栏，字号收敛 |
| ≤1000px | 路径页转两列；Bento 收为两列；仪表盘上下堆叠 |
| ≤900px | 首页 Hero 单列，实验卡置底；目录/路径卡单列 |
| ≤860px | 关卡页详情卡移到路径上方，路径换为居中/竖线版本 |
| ≤680px | 全部单列；标题 32px 起；统计横排可换行；贴纸缩小 |
| ≤420px | 按钮全宽；隐藏装饰性 blob，保证可点区域 |

移动端验证：390×844 下横向溢出为 0。

---

## 9. 无障碍与性能

- 所有交互元素保留 `:focus-visible` 焦点环；tab 使用 `role="tablist"` + `aria-selected`。
- 装饰图形 `aria-hidden="true"`；按钮具备明确 `aria-label`（菜单、主题、设置）。
- 尊重 `prefers-reduced-motion`，并提供站内「界面动效」开关。
- 地毯式渐变与阴影纯 CSS，无额外图片请求；字体仅 2 个字重。
- 暗色对比度：正文 `#a9c4b1` on `#06170f` ≈ 9:1；标题 `#ecf7e8` ≈ 15:1。

---

## 10. 验收清单

- [x] `/` 首屏可拖动波长滑块，天空颜色与散射强度实时变化
- [x] 课程目录 tab 可按物理/数学/计算机/生物筛选，无内容时显示空态
- [x] 「记录今天」写入 `zqr:days`，徽标切换为「本机数据」，连续天数 +1
- [x] `/paths` 三条路径、可读/编写中状态、进度条与 `zqr:completed` 同步
- [x] 课程卡点击 3D 翻面，背面展示详情与本机进度，Esc / 翻回可复位
- [x] 设置面板可拖拽或按钮调整课程顺序，自动保存到 `zqr:path`，刷新后保持
- [x] `/paths` 应用个性化顺序并显示「我的顺序」，可一键恢复默认
- [x] 导航含 4 条主导航与 3 条快速跳转，展开不裁切
- [x] 亮/暗主题切换（圆形扩散）与设置（字号、动效）均持久化
- [x] 百叶窗转场正常，返回 bfcache 不残留遮罩
- [x] 板块页可在「K12 年级 · 单元」与「学科体系 模块 · 方向」之间切换，刷新与分享保持
- [x] K12 与学科体系框架覆盖数学 / 物理 / 计算机 / 生物，单元与方向均可生成关卡页
- [x] 关卡页黏土路径节点可点击，当前关卡高亮，进度只统计路径内已完成课程
- [x] 数学新增几何 / 代数 / 概率三门课程，演示组件可交互
- [x] 五个内嵌演示统一为亮色黏土语言，暗色自动适配，功能保持不变
- [x] 拖动三角形顶点内角和恒为 180°，负数乘法与生日概率数值正确
- [x] 1440px / 1024px / 768px / 390px 均无横向溢出
- [x] `pnpm build` 317 个页面（含全部年级 / 单元 / 方向的关卡页）全部通过
- [x] 404、课堂模式、课程详情均已换肤为绿色黏土语言

---

## 11. 后续扩展建议

1. 新增课程只需在 `src/content/courses/<板块>/<模块>/<slug>.mdx` 添加 frontmatter（`level`、`duration`、`chapters` 等），分类、标签与主色从目录和 `taxonomy.json` 自动继承。
2. 新增知识点：在 `src/data/curriculum/*.ts` 对应单元 / 方向的数组里追加名称；要上线课程时补 `slug` 即可自动出现入口与课程卡。
3. 新路径在 `src/data/paths.ts` 追加对象即可，`slug` 留空时自动显示「编写中」。
4. 若接入账号体系，将 `zqr:completed` / `zqr:days` 抽象为 `ProgressStore` 接口，本地实现保持不变作为离线兜底。
5. 课堂模式落地时，可复用 `.lab` 黏土容器与 `hero` 的滑块交互模型，保持视觉连续。
