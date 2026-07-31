export interface ZhiqiranxyzBlueprint {
  readonly name: string;
  readonly appDirs: readonly string[];
  readonly packageDirs: readonly string[];
}

export * from "./auth/constants";
export * from "./auth/contracts";
export * from "./auth/schemas";
export * from "./auth/session";

export function createZhiqiranxyzBlueprint(
  name: string,
): ZhiqiranxyzBlueprint {
  const normalizedName = name.trim();

  return {
    name: normalizedName,
    appDirs: ["apps/api", "apps/www"],
    packageDirs: ["packages/core", "packages/skill-template"],
  };
}
