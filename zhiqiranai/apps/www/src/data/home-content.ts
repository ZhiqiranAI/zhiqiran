import type { LucideIcon } from "lucide-react";
import {
  Atom,
  BookOpenText,
  CheckCheck,
  CirclePlay,
  FileOutput,
  FlaskConical,
  FunctionSquare,
  GraduationCap,
  Landmark,
  Lightbulb,
  MessageSquareQuote,
  NotebookPen,
  Orbit,
  Parentheses,
  School,
  ScrollText,
  Shapes,
  Sigma,
  Sparkles,
  Video,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
};

export type FooterGroup = {
  title: string;
  links: {
    label: string;
    href: string;
  }[];
};

export type Capability = {
  title: string;
  description: string;
  eyebrow: string;
  icon: LucideIcon;
};

export type StepItem = {
  title: string;
  detail: string;
};

export type SubjectItem = {
  name: string;
  english: string;
  tagline: string;
  keywords: string[];
  icon: LucideIcon;
  state: string;
};

export type AudienceItem = {
  role: string;
  payoff: string;
  summary: string;
  icon: LucideIcon;
};

export type TrustPoint = {
  title: string;
  detail: string;
};

export type DemoCase = {
  subject: string;
  prompt: string;
  outcome: string;
  highlight: string;
};

export const navItems: NavItem[] = [
  { label: "首页", href: "/#hero" },
  { label: "核心能力", href: "/#capabilities" },
  { label: "学科产品", href: "/#subjects" },
  { label: "使用场景", href: "/#audiences" },
  { label: "演示案例", href: "/#demos" },
  { label: "联系合作", href: "/#contact" },
];

export const heroHighlights = [
  "不止会答题，更会教学",
  "把抽象知识讲成看得见的过程",
  "可验证、可导出、可分享、可复用",
];

export const heroStats = [
  { value: "6", label: "教学步骤链路" },
  { value: "5", label: "首批学科矩阵" },
  { value: "4", label: "核心表达模态" },
];

export const comparisonPoints = [
  {
    title: "普通 AI",
    detail: "擅长快速回答，但经常停在结果层，缺少教学组织和过程呈现。",
  },
  {
    title: "知其然",
    detail: "围绕教学交付设计，把题目理解、步骤拆解、可视演示、结果验证和方法总结串成完整内容。",
  },
  {
    title: "用户收益",
    detail: "学生更容易学会，家长更容易判断可信度，教师和机构更容易沉淀可复用内容。",
  },
];

export const capabilities: Capability[] = [
  {
    eyebrow: "Text",
    title: "文本讲解",
    description: "从审题到结论，按学生能跟上的节奏层层展开，不让理解跳步。",
    icon: BookOpenText,
  },
  {
    eyebrow: "Formula",
    title: "手写公式",
    description: "用板书感更强的公式与推导布局，让数学和理科步骤像课堂演示一样自然。",
    icon: Sigma,
  },
  {
    eyebrow: "Visual",
    title: "交互图形",
    description: "把函数、几何、结构关系转化为可以观察和讲解的图形表达。",
    icon: Shapes,
  },
  {
    eyebrow: "Motion",
    title: "动画视频",
    description: "适合动态变化、实验机理和过程可视化，让抽象概念真正动起来。",
    icon: Video,
  },
  {
    eyebrow: "Proof",
    title: "结果验证",
    description: "通过代入、边界检查与逻辑核验，让每一个结论都更可信。",
    icon: CheckCheck,
  },
  {
    eyebrow: "Reuse",
    title: "导出分享",
    description: "将高质量讲解保存为学习资料、课堂素材和可继续复用的知识单元。",
    icon: FileOutput,
  },
];

export const flowSteps: StepItem[] = [
  { title: "理解题目", detail: "先识别题型、条件、知识点和真正的问题所在。" },
  { title: "拆解过程", detail: "把复杂问题拆成学生能跟上的小步，让每一步都有依据。" },
  { title: "可视演示", detail: "根据学科语境调用公式、图形、结构图或动画来辅助理解。" },
  { title: "结果验证", detail: "通过代入、逻辑检查、因果校验等方式确认答案成立。" },
  { title: "方法总结", detail: "抽出题型规律、迁移方法和常见误区，避免只会做这一题。" },
  { title: "导出分享", detail: "形成讲义、分享链接和复习卡片，让讲解可以沉淀下来。" },
];

export const subjects: SubjectItem[] = [
  {
    name: "知其文",
    english: "Zhiqiwen",
    tagline: "把阅读、写作与文本理解讲清楚",
    keywords: ["文本细读", "结构分析", "表达训练"],
    icon: NotebookPen,
    state: "体验演示",
  },
  {
    name: "知其数",
    english: "Zhiqishu",
    tagline: "让推导过程和图形关系看得见",
    keywords: ["分步求解", "公式演示", "图像辅助"],
    icon: FunctionSquare,
    state: "立即体验",
  },
  {
    name: "知其理",
    english: "Zhiqili",
    tagline: "把模型、路径与规律关系讲清楚",
    keywords: ["受力分析", "过程动画", "模型建构"],
    icon: Orbit,
    state: "体验演示",
  },
  {
    name: "知其化",
    english: "Zhiqihua",
    tagline: "让反应机理与实验过程更直观",
    keywords: ["结构表示", "条件分析", "实验逻辑"],
    icon: FlaskConical,
    state: "即将上线",
  },
  {
    name: "知其史",
    english: "Zhiqishi",
    tagline: "把时间、因果与历史脉络讲清楚",
    keywords: ["时间线", "事件比较", "因果链"],
    icon: Landmark,
    state: "即将上线",
  },
];

export const audiences: AudienceItem[] = [
  {
    role: "学生",
    payoff: "看见过程，真正学会",
    summary: "不只是得到答案，而是能知道为什么这样做、方法还能怎么迁移。",
    icon: GraduationCap,
  },
  {
    role: "家长",
    payoff: "更容易辅导，也更容易判断可信度",
    summary: "过程与验证更清晰，方便一起看懂和复盘，而不是被一段结论糊住。",
    icon: Parentheses,
  },
  {
    role: "教师",
    payoff: "快速形成可讲、可演示、可复用的教学材料",
    summary: "帮助老师把解释逻辑、板书感和可视表达整合成课堂内容单元。",
    icon: School,
  },
  {
    role: "机构 / 学校",
    payoff: "提升内容生产效率与教学展示效果",
    summary: "让学科场景下的讲解内容更标准、更可分享、更适合规模化使用。",
    icon: ScrollText,
  },
];

export const trustPoints: TrustPoint[] = [
  {
    title: "更像老师，而不是搜索框",
    detail: "表达遵循教学组织逻辑，而不是只给出一句看似正确的结果。",
  },
  {
    title: "更重过程，而不是只给结果",
    detail: "每一步都可解释、可追溯，帮助学生建立方法感和迁移能力。",
  },
  {
    title: "更会表达，而不是只会生成",
    detail: "文本、公式、图形和动画按学科场景组合，形成真正可教学的输出。",
  },
  {
    title: "更可验证，也更适合沉淀与分享",
    detail: "从验证机制到导出复用，首页首版先用机制证据建立可信感，而不虚构数据。",
  },
];

export const demoCases: DemoCase[] = [
  {
    subject: "数学案例",
    prompt: "已知抛物线与坐标轴关系，如何求最值并说明几何意义？",
    outcome: "输出分步推导、图像标注、最值验证和题型迁移提示。",
    highlight: "看见函数图像与推导同步展开",
  },
  {
    subject: "物理案例",
    prompt: "斜面受力与加速度方向如何判断？",
    outcome: "输出受力拆解、示意图、方向判断逻辑与常见误区。",
    highlight: "把抽象模型讲成动态路径",
  },
  {
    subject: "化学案例",
    prompt: "氧化还原反应中电子转移与条件判断怎么讲清楚？",
    outcome: "输出结构表示、步骤判断、条件分析和实验关联说明。",
    highlight: "让反应机理从结论变成过程",
  },
  {
    subject: "历史案例",
    prompt: "如何梳理某历史阶段的时间线、背景与因果链？",
    outcome: "输出时间轴、关键节点比较和事件前后逻辑框架。",
    highlight: "让知识从记忆走向脉络理解",
  },
];

export const footerLinks: FooterGroup[] = [
  {
    title: "品牌",
    links: [
      { label: "首页", href: "/" },
      { label: "关于我们", href: "/about" },
      { label: "联系合作", href: "/contact" },
    ],
  },
  {
    title: "学科产品",
    links: [
      { label: "知其文", href: "/products" },
      { label: "知其数", href: "/products" },
      { label: "知其理", href: "/products" },
      { label: "知其化", href: "/products" },
      { label: "知其史", href: "/products" },
    ],
  },
  {
    title: "核心价值",
    links: [
      { label: "多模态表达", href: "/#capabilities" },
      { label: "教学式交付", href: "/#hero" },
      { label: "可验证", href: "/scenarios" },
      { label: "可复用", href: "/contact" },
    ],
  },
];

export const badgeItems = [
  { label: "多模态表达", icon: Sparkles },
  { label: "教学式输出", icon: Lightbulb },
  { label: "真实案例驱动", icon: CirclePlay },
  { label: "可信与复用", icon: MessageSquareQuote },
];

export const orbitIcons = [BookOpenText, Sigma, Atom, Shapes];

export const subjectProfiles = [
  {
    name: "知其文",
    summary: "面向阅读、写作与文本理解，把语文学习从答案记忆带向表达能力。",
    details: ["现代文阅读", "古诗文理解", "结构分析", "答题表达训练"],
  },
  {
    name: "知其数",
    summary: "面向数学解题、图形表达与方法归纳，让推导过程和图形关系都看得见。",
    details: ["分步求解", "图像辅助", "题型归纳", "公式演示"],
  },
  {
    name: "知其理",
    summary: "面向物理模型理解、过程分析与实验演示，把抽象规律讲成可视路径。",
    details: ["受力分析", "运动过程", "电学图示", "实验机理"],
  },
  {
    name: "知其化",
    summary: "面向反应机理、结构表示与实验分析，让条件判断和知识关联更直观。",
    details: ["结构表示", "方程式分析", "条件判断", "实验设计"],
  },
  {
    name: "知其史",
    summary: "面向时间线梳理、因果分析与脉络理解，让历史学习从背诵走向理解。",
    details: ["时间线", "背景原因", "事件比较", "知识脉络"],
  },
];

export const scenarioJourney = [
  "提出问题并定位知识点",
  "获得分步讲解与可视演示",
  "检查验证路径与易错点",
  "导出分享为可复用学习材料",
];

export const aboutPrinciples = [
  {
    title: "以理解为先",
    detail: "不只追求答案正确，更追求过程可理解、可讲述、可迁移。",
  },
  {
    title: "以教学为本",
    detail: "所有输出都服务于真实教学场景，像老师组织内容，而不是像搜索框堆结果。",
  },
  {
    title: "以可视化为桥",
    detail: "把抽象知识通过图形、公式、结构图和动画转化为可感知内容。",
  },
  {
    title: "以验证建立信任",
    detail: "强调依据、步骤、核验与复用，让每一次讲解都更可信。",
  },
];

export const aboutTimeline = [
  { phase: "第一阶段", title: "建立认知", detail: "先让用户理解知其然不是普通 AI，而是会教学表达的多模态教育助手。" },
  { phase: "第二阶段", title: "建立信任", detail: "通过真实案例、可视化讲解与验证机制，证明品牌承诺可以被看见。" },
  { phase: "第三阶段", title: "建立体系", detail: "形成母品牌与学科子产品矩阵，沉淀统一视觉、内容与能力中台。" },
];

export const contactMethods = [
  {
    title: "产品体验",
    detail: "适合学生、家长和教师了解产品能力与演示内容。",
    value: "hello@zhiqiran.ai",
    href: "mailto:hello@zhiqiran.ai",
  },
  {
    title: "合作咨询",
    detail: "适合学校、机构、合作伙伴发起商务合作与联合试点。",
    value: "bd@zhiqiran.ai",
    href: "mailto:bd@zhiqiran.ai",
  },
  {
    title: "品牌与媒体",
    detail: "适合媒体采访、品牌介绍与对外传播素材获取。",
    value: "brand@zhiqiran.ai",
    href: "mailto:brand@zhiqiran.ai",
  },
];

export const faqItems = [
  {
    question: "知其然和普通 AI 问答工具有什么区别？",
    answer:
      "知其然不是只给结果，而是围绕题目理解、过程拆解、可视演示、结果验证和方法总结来组织教学型输出。",
  },
  {
    question: "官网主站当前支持哪些学科方向？",
    answer:
      "首批聚焦语文、数学、物理、化学、历史五个方向，后续会持续扩展更多学科子产品。",
  },
  {
    question: "是否可以用于学校或机构合作？",
    answer:
      "可以，主站提供合作咨询入口，适合学校、机构与内容团队进一步了解共建或试点方式。",
  },
  {
    question: "当前案例是否为真实效果展示？",
    answer:
      "首页案例以能力型演示为主，不虚构用户数据和合作背书，重点展示教学表达链路与视觉呈现方式。",
  },
];
