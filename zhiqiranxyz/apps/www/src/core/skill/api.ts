import { fallbackSkillCatalog, mergeSkillCatalogs } from "./catalog";
import type { SkillCatalogResponse, SkillManifest } from "./types";

export async function fetchSkillCatalog() {
  const response = await fetch("/api/skills", {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("读取 Skill 目录失败。");
  }

  const payload = (await response.json()) as SkillCatalogResponse;

  return mergeSkillCatalogs(
    fallbackSkillCatalog,
    payload.skills as SkillManifest[],
  );
}
