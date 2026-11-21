/** 知识框架的原始数据格式：用简短 helper 描述「年级 → 单元 → 知识点」与「模块 → 二级分类 → 知识点」 */

export type Stage = "小学" | "初中" | "高中";

export interface KnowledgeSeedObject {
  name: string;
  /** 已在课程库上线的文章 slug，留空表示知识点内容尚未编写 */
  slug?: string;
  /** 一句话说明，显示在学习路径关卡旁 */
  note?: string;
}

export type KnowledgeSeed = string | KnowledgeSeedObject;

export interface UnitSeed {
  id: string;
  name: string;
  note?: string;
  knowledge: KnowledgeSeed[];
}

export interface GradeSeed {
  id: string;
  name: string;
  stage: Stage;
  /** 教材版本，如「人教版」 */
  book: string;
  units: UnitSeed[];
}

export interface SubmoduleSeed {
  id: string;
  name: string;
  en?: string;
  summary: string;
  knowledge: KnowledgeSeed[];
}

export interface CurriculumSeed {
  k12: GradeSeed[];
  /** key 必须对应 taxonomy.json 中同一板块的模块键 */
  system: Record<string, SubmoduleSeed[]>;
}

export const grade = (
  id: string,
  name: string,
  stage: Stage,
  book: string,
  units: UnitSeed[],
): GradeSeed => ({ id, name, stage, book, units });

export const unit = (id: string, name: string, knowledge: KnowledgeSeed[]): UnitSeed => ({
  id,
  name,
  knowledge,
});

export const sub = (
  id: string,
  name: string,
  summary: string,
  knowledge: KnowledgeSeed[],
  en?: string,
): SubmoduleSeed => ({ id, name, summary, knowledge, en });
