import { taxonomySections } from "../../lib/taxonomy";
import { biologyCurriculum } from "./biology";
import { computerCurriculum } from "./computer";
import { mathCurriculum } from "./math";
import { physicsCurriculum } from "./physics";
import type { CurriculumSeed, KnowledgeSeed, Stage } from "./types";

export type { Stage } from "./types";

export interface KnowledgePoint {
  id: string;
  name: string;
  note?: string;
  /** 已上线课程的 slug */
  slug?: string;
}

export interface CurriculumUnit {
  id: string;
  name: string;
  gradeId: string;
  gradeName: string;
  stage: Stage;
  book: string;
  knowledge: KnowledgePoint[];
}

export interface CurriculumGrade {
  id: string;
  name: string;
  stage: Stage;
  book: string;
  units: CurriculumUnit[];
  knowledgeCount: number;
}

export interface CurriculumSubmodule {
  id: string;
  name: string;
  en?: string;
  summary: string;
  moduleKey: string;
  moduleName: string;
  knowledge: KnowledgePoint[];
}

export interface SectionCurriculum {
  key: string;
  k12: CurriculumGrade[];
  system: Record<string, CurriculumSubmodule[]>;
}

export interface SystemModuleGroup {
  key: string;
  name: string;
  en: string;
  summary: string;
  accent: string;
  order: number;
  submodules: CurriculumSubmodule[];
  knowledgeCount: number;
}

/** 学习路径的一个关卡（由知识点生成，与组件解耦） */
export interface LearningPathNode {
  id: string;
  name: string;
  note?: string;
  slug?: string;
}

const normalizeKnowledge = (prefix: string, seeds: KnowledgeSeed[]): KnowledgePoint[] =>
  seeds.map((seed, index) => {
    const item = typeof seed === "string" ? { name: seed } : seed;
    return { id: `${prefix}-k${index + 1}`, ...item };
  });

function assertUnique(kind: string, key: string, id: string, seen: Set<string>) {
  const composite = `${kind}:${id}`;
  if (seen.has(composite)) {
    throw new Error(`[curriculum] ${key} 中存在重复的${kind} id「${id}」，请检查 src/data/curriculum。`);
  }
  seen.add(composite);
}

function buildSection(key: string, seed: CurriculumSeed): SectionCurriculum {
  const taxonomy = taxonomySections[key];
  if (!taxonomy) {
    throw new Error(`[curriculum] taxonomy.json 中缺少板块「${key}」`);
  }

  const seen = new Set<string>();

  const k12: CurriculumGrade[] = seed.k12.map((gradeSeed) => {
    assertUnique("年级", key, gradeSeed.id, seen);

    const units: CurriculumUnit[] = gradeSeed.units.map((unitSeed) => {
      assertUnique("单元", key, unitSeed.id, seen);
      return {
        id: unitSeed.id,
        name: unitSeed.name,
        gradeId: gradeSeed.id,
        gradeName: gradeSeed.name,
        stage: gradeSeed.stage,
        book: gradeSeed.book,
        knowledge: normalizeKnowledge(unitSeed.id, unitSeed.knowledge),
      };
    });

    return {
      id: gradeSeed.id,
      name: gradeSeed.name,
      stage: gradeSeed.stage,
      book: gradeSeed.book,
      units,
      knowledgeCount: units.reduce((sum, unit) => sum + unit.knowledge.length, 0),
    };
  });

  const system: Record<string, CurriculumSubmodule[]> = {};
  for (const [moduleKey, subSeeds] of Object.entries(seed.system)) {
    const module = taxonomy.modules[moduleKey];
    if (!module) {
      throw new Error(
        `[curriculum] ${key} 的知识体系引用了未登记的模块「${moduleKey}」，请先在 taxonomy.json 中登记。`,
      );
    }

    system[moduleKey] = subSeeds.map((subSeed) => {
      assertUnique("二级分类", key, subSeed.id, seen);
      return {
        id: subSeed.id,
        name: subSeed.name,
        en: subSeed.en,
        summary: subSeed.summary,
        moduleKey,
        moduleName: module.name,
        knowledge: normalizeKnowledge(subSeed.id, subSeed.knowledge),
      };
    });
  }

  for (const moduleKey of Object.keys(taxonomy.modules)) {
    if (!system[moduleKey]) {
      console.warn(`[curriculum] ${key} 的模块「${moduleKey}」暂无学科体系二级分类，已跳过。`);
    }
  }

  return { key, k12, system };
}

export const curriculumBySection: Record<string, SectionCurriculum> = {
  physics: buildSection("physics", physicsCurriculum),
  math: buildSection("math", mathCurriculum),
  computer: buildSection("computer", computerCurriculum),
  biology: buildSection("biology", biologyCurriculum),
};

export const getSectionCurriculum = (sectionKey: string): SectionCurriculum | undefined =>
  curriculumBySection[sectionKey];

/** 按 taxonomy.json 的模块 order 排序，供板块页与知识体系路由使用 */
export function getSystemGroups(sectionKey: string): SystemModuleGroup[] {
  const section = taxonomySections[sectionKey];
  const curriculum = curriculumBySection[sectionKey];
  if (!section || !curriculum) return [];

  return Object.entries(section.modules)
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([moduleKey, module]) => {
      const submodules = curriculum.system[moduleKey] ?? [];
      return {
        key: moduleKey,
        name: module.name,
        en: module.en,
        summary: module.summary,
        accent: module.accent ?? section.accent,
        order: module.order,
        submodules,
        knowledgeCount: submodules.reduce((sum, sub) => sum + sub.knowledge.length, 0),
      };
    })
    .filter((group) => group.submodules.length > 0);
}

export function getCurriculumStats(sectionKey: string) {
  const curriculum = curriculumBySection[sectionKey];
  if (!curriculum) {
    return { grades: 0, units: 0, knowledge: 0, submodules: 0, systemKnowledge: 0 };
  }

  const units = curriculum.k12.flatMap((grade) => grade.units);
  const submodules = Object.values(curriculum.system).flat();
  return {
    grades: curriculum.k12.length,
    units: units.length,
    knowledge: units.reduce((sum, unit) => sum + unit.knowledge.length, 0),
    submodules: submodules.length,
    systemKnowledge: submodules.reduce((sum, submodule) => sum + submodule.knowledge.length, 0),
  };
}

export const findGrade = (sectionKey: string, gradeId: string) =>
  curriculumBySection[sectionKey]?.k12.find((grade) => grade.id === gradeId);

export const findUnit = (sectionKey: string, gradeId: string, unitId: string) =>
  findGrade(sectionKey, gradeId)?.units.find((unit) => unit.id === unitId);

export const findSubmodule = (sectionKey: string, moduleKey: string, subId: string) =>
  curriculumBySection[sectionKey]?.system[moduleKey]?.find((sub) => sub.id === subId);
