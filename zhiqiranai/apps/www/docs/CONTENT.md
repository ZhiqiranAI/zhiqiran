# 内容目录与分类规范

> 适用范围：`src/content/courses` 下的全部 `.md` / `.mdx`
> 分类事实来源：**目录结构 + `src/content/taxonomy.json`**
> 校验入口：`pnpm check:content`（构建时也会强制校验）

---

## 1. 目录结构

文章按「板块 → 内容模块 → 文章」三级归档，文件名即文章 slug。

```text
src/content/
├── taxonomy.json                       # 分类配置：板块 / 模块 / 知识点
└── courses/
    ├── physics/                        # 板块：物理
    │   ├── optics/                     # 模块：光学
    │   │   └── why-sky-is-blue.mdx
    │   └── astronomy/                  # 模块：天体与季节
    │       └── four-seasons.mdx
    ├── math/                           # 板块：数学
    │   ├── geometry/                   # 模块：几何
    │   │   └── triangle-angle-sum.mdx
    │   ├── algebra/                    # 模块：代数
    │   │   └── negative-times-negative.mdx
    │   └── probability/                # 模块：统计与概率
    │       └── birthday-problem.mdx
    ├── computer/                       # 板块：计算机
    │   └── algorithms/                 # 模块：算法与复杂度
    │       └── sorting-algorithms.mdx
    └── biology/                        # 板块：生物（暂无文章）
```

规则：

- 目录层级**必须恰好三层**：`<板块>/<模块>/<slug>.mdx`，多一层或少一层都会在构建时报错。
- 目录名使用小写英文短横线，必须与 `taxonomy.json` 中的键完全一致。
- `slug` 取文件名（去掉扩展名），全局唯一，直接决定路由 `/learn/<slug>`。
- 调整文章所在目录不会改变 URL，但会改变它所属的板块与模块。

---

## 2. 三级分类维度

| 层级 | 物理位置 | 命名来源 | 自动推导出的信息 |
| --- | --- | --- | --- |
| 板块 Section | `courses/<section>/` | `taxonomy.sections` 的键 | `category`、板块页、板块主色、面包屑第一级 |
| 内容模块 Module | `courses/<section>/<module>/` | `taxonomy.sections.*.modules` 的键 | 学科体系一级模块、模块名称 / 英文名 / 导语、默认 accent、面包屑第二级 |
| 知识点 Knowledge | 模块 `topics` + 文章可选 `topics` | `taxonomy.json` 中模块的 `topics` | 课程卡标签、板块页类别芯片、筛选与搜索 |

对应到现有文章：

| 板块 | 内容模块 | 知识点 | 文章 |
| --- | --- | --- | --- |
| 物理 | 光学 | 光学、散射 | 为什么天空是蓝色的？ |
| 物理 | 天体与季节 | 天体、地球 | 四季，真的是因为离太阳更近吗？ |
| 数学 | 几何 | 几何、三角形 | 三角形内角和，为什么是 180°？ |
| 数学 | 代数 | 代数、数轴 | 负负得正，是一条规定吗？ |
| 数学 | 统计与概率 | 概率、随机 | 23 个人里，就有一半的机会同一天生日 |
| 计算机 | 算法与复杂度 | 算法、复杂度 | 排序，为什么这么难？ |

---

## 3. 分类配置 `taxonomy.json`

```jsonc
{
  "version": 2,
  "sections": {
    "math": {                          // ← 目录名
      "category": "数学",              //   展示用板块名（用于 category 字段）
      "name": "数学",
      "en": "Mathematics",
      "accent": "#e0a800",             //   板块默认主色
      "modules": {
        "geometry": {                  // ← 目录名 / 学科体系一级模块键
          "name": "几何",              //   模块标题
          "en": "Geometry",
          "summary": "从图形的直觉出发……",
          "order": 1,                  //   模块展示顺序
          "accent": "#e0a800",         //   模块主色（文章默认继承）
          "topics": ["几何", "三角形"] //   该模块的知识点
        }
      }
    }
  }
}
```

- 新增**模块**：在对应板块的 `modules` 中加一项，并创建同名文件夹。
- 新增**板块**：在 `sections` 中加一项；同时在 `src/data/sections.ts` 补充标题、描述、字形与规划中的类别（分类、名称、英文、主色均自动从 JSON 读取），再到 `src/data/curriculum/` 补充该板块的知识框架。
- 模块的 `order` 决定板块页「学科体系」面板中的模块顺序，不影响首页课程排序（后者由文章 frontmatter 的 `order` 决定）。

---

## 4. 自动识别逻辑

```text
文件路径 src/content/courses/math/geometry/triangle-angle-sum.mdx
        │
        ├─ ① 拆路径      → sectionKey = "math", moduleKey = "geometry", slug = "triangle-angle-sum"
        ├─ ② 查配置      → 板块「数学」、模块「几何」、知识点 ["几何","三角形"]
        ├─ ③ 推导主色    → 模块 accent ?? 板块 accent
        └─ ④ 合并进 data → category / topics / accent / taxonomy
```

实现位置：

| 文件 | 职责 |
| --- | --- |
| [`src/content.config.ts`](../src/content.config.ts) | 扫描 `**/*.{md,mdx}`，`generateId` 只取文件名，保证 `/learn/<slug>` 稳定 |
| [`src/lib/taxonomy.ts`](../src/lib/taxonomy.ts) | `resolveCourseTaxonomy()` 解析路径并校验 |
| [`src/lib/courses.ts`](../src/lib/courses.ts) | `getCourses()` 读取集合，把分类字段合并进 `data`，并检查 slug 重复与 category 冲突 |
| [`src/data/sections.ts`](../src/data/sections.ts) | 从 `taxonomy.json` 读取板块分类、名称、主色，页面无需重复声明 |

页面通过 `getCourses()` 拿到的 `course` 额外带有：

```ts
course.taxonomy.sectionKey     // "math"
course.taxonomy.moduleKey      // "geometry"
course.taxonomy.knowledge      // ["几何", "三角形"]
course.taxonomy.breadcrumb     // ["数学", "几何"]
course.data.category           // "数学"（自动）
course.data.topics             // ["几何", "三角形"]（自动）
course.data.accent             // 模块或板块主色（自动）
```

### 构建期会直接失败的情况

| 情况 | 报错信息关键词 |
| --- | --- |
| 层级不是三层 | `路径不符合规范` |
| 板块目录未登记 | `未登记的板块目录` |
| 模块目录未登记 | `未登记的模块目录` |
| 两个文件同名 | `slug 重复` |
| frontmatter 的 `category` 与目录不符 | `与目录推导…不一致` |

这样可以保证「分类识别结果与文件实际内容一致」，而不是静默归错类。

---

## 5. 新增一篇文章

1. 选择板块与模块目录，例如 `src/content/courses/math/algebra/`。
2. 新建 `<slug>.mdx`，写入 frontmatter：

```yaml
---
title: 方程，为什么可以「移项」？
tagline: 一句话说明这篇文章想解决什么疑问。
description: 用于卡片与搜索的完整描述。
level: 入门 # 入门 | 进阶
duration: 12 分钟
chapters: 4
order: 7 # 首页目录排序
featured: false
---
```

3. 正文中如需引入组件，注意目录深度已变为四层：

```mdx
import SomeDemo from "../../../../components/demos/SomeDemo.astro";
```

4. 运行 `pnpm check:content` 确认归类，再 `pnpm build`。

> 不需要写 `category`、`topics`、`accent`——它们会从目录自动继承。

---

## 6. 可选覆盖项

以下字段只在确有需要时填写：

| 字段 | 作用 | 约束 |
| --- | --- | --- |
| `category` | 与目录做交叉校验（兼容旧文件） | 必须与目录推导一致，否则构建失败 |
| `topics` | 在模块知识点之外补充文章特有标签 | 会与模块 `topics` 合并去重 |
| `accent` | 覆盖卡片与详情的强调色 | 十六进制颜色，默认继承模块 / 板块 |

---

## 7. 校验与当前结果

```bash
pnpm check:content   # 输出分类清单；有错误时退出码为 1
pnpm build           # 构建期同样会校验路径、slug 与 category
```

当前清单（`pnpm check:content` 实际输出）：

```text
slug                     板块    模块        知识点        文件
sorting-algorithms       计算机  算法与复杂度  算法、复杂度   computer/algorithms/sorting-algorithms.mdx
negative-times-negative  数学    代数        代数、数轴     math/algebra/negative-times-negative.mdx
triangle-angle-sum       数学    几何        几何、三角形   math/geometry/triangle-angle-sum.mdx
birthday-problem         数学    统计与概率    概率、随机     math/probability/birthday-problem.mdx
four-seasons             物理    天体与季节    天体、地球     physics/astronomy/four-seasons.mdx
why-sky-is-blue          物理    光学        光学、散射     physics/optics/why-sky-is-blue.mdx

共 6 篇，覆盖 3 个板块、6 个模块。
✓ 所有文章均已正确归类，无遗漏、无错配。
```

---

## 8. 知识框架：K12 与学科体系双模式

板块页在文章之上多了一层「分类板块」：同一批知识点可以用两种维度进入，互不冲突。

### 8.1 数据位置

```text
src/data/curriculum/
├── types.ts        # 数据结构与 grade / unit / sub 简写 helper
├── math.ts         # 数学：小学 1-6、初中 7-9、高中必修 / 选择性必修
├── physics.ts      # 物理：初中 8-9、高中必修 / 选择性必修
├── computer.ts     # 计算机：信息科技 3-8、高中信息技术
├── biology.ts      # 生物：初中 7-8、高中必修 / 选择性必修
└── index.ts        # 归一化、校验、查询与统计（页面只从这里取数）
```

### 8.2 两种分类维度

| 模式 | 第一层 | 第二层 | 第三层（叶子） | 路由 |
| --- | --- | --- | --- | --- |
| K12 分类 | 年级册次（如「七年级上册」） | 教材单元（如「第一章 有理数」） | 知识点 | `/learn/section/<板块>/k12/<gradeId>/<unitId>` |
| 学科体系 | 学科模块（`taxonomy.json` 的 modules） | 二级方向（如「代数 → 方程」） | 知识点 | `/learn/section/<板块>/system/<moduleKey>/<subId>` |

板块页：`/learn/section/<板块>?mode=k12` 或 `?mode=system`。

### 8.3 新增知识点

在对应 `grade(...)` 的 `unit(...)` 或 `sub(...)` 的知识点数组里追加：

```ts
// 仅占位：标题先写，内容后补
"一元二次方程",

// 已上线课程：slug 指向 src/content/courses 中的文章文件名
{
  name: "三角形的内角和",
  slug: "triangle-angle-sum",   // 自动生成「进入这一关」入口与该单元的课程卡
  note: "拖动三个角，验证内角和恒为 180°", // 显示在关卡旁与详情卡
}
```

- `slug` 是知识点与课程之间唯一的连接点；没有 `slug` 的知识点会显示为「内容筹备中」。
- 知识点 id 由 `单元 id + 序号` 自动生成，不需要手写。
- 同一篇文章可以同时挂在 K12 单元与学科体系二级方向下，进度共用（都读 `zqr:completed`）。

### 8.4 模式切换与状态

| 状态 | 存储位置 | 说明 |
| --- | --- | --- |
| 分类模式 | URL `?mode=` 优先，其次 `localStorage["zqr:knowledge-mode"]` | 切换后写入本地，刷新保持；URL 参数可直接分享某个模式 |
| K12 学段 | `localStorage["zqr:k12-stage"]` | 小学 / 初中 / 高中，默认优先「初中」 |
| 学习进度 | `localStorage["zqr:completed"]` | 字符串数组，元素为课程 slug；关卡状态据此计算 |

切换只改变面板可见性（`hidden`）与开关滑块，不复制数据、不重建 DOM，因此不会出现两套状态互相覆盖的问题。

### 8.5 学习路径组件

`src/components/LearningPath.astro`：

- 一条贯穿页面的黏土渐变路径（桌面为左右摆动的 S 形，移动端为轻微起伏的竖线）。
- 每个知识点一个圆形关卡：已完成、正在学习、待解锁、内容筹备中四种状态。
- 点击关卡会在右侧（移动端为上方）详情卡中显示名称、说明、状态与入口。
- 进度完全由 `zqr:completed` 计算，与课程阅读页写入的进度一致。

### 8.6 构建期校验

- 年级 / 单元 / 二级方向 id 重复会直接抛错。
- 学科体系的 key 必须已在 `taxonomy.json` 登记，否则抛错。
- 已登记的模块若缺少二级方向，会在构建时输出提示（不阻断）。
- 所有 K12 年级、单元与二级方向都会生成静态路由，`pnpm build` 的页面数会随框架增长。

---

## 9. 常见问题

**Q：能不能直接把 mdx 放在 `courses/` 根目录？**
A：不能。根目录文章会因「层级不是三层」而构建失败，这正是为了避免分类漂移。

**Q：新增板块后页面还是旧的？**
A：先在 `taxonomy.json` 登记板块，再到 `src/data/sections.ts` 补展示文案，最后在 `src/data/curriculum/` 新建该板块的 K12 与学科体系框架。

**Q：移动文章后 URL 会变吗？**
A：不会。路由由文件名决定，目录只影响归属；但文件名本身必须保持唯一。

**Q：哪里能看到某个单元已经上线了哪些课？**
A：进入该单元的关卡页，路径下方会列出已上线的课程；板块页只保留分类框架，不再平铺课程列表。

**Q：两种分类模式会不会互相影响？**
A：不会。两个面板各有独立的 DOM 与数据，切换只改 `hidden` 和开关滑块；共享的只有知识点定义与 `zqr:completed` 进度。
