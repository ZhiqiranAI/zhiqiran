export interface ZhiqiranxyzBlueprint {
  readonly name: string;
  readonly appDirs: readonly string[];
  readonly packageDirs: readonly string[];
}

export function createZhiqiranxyzBlueprint(
  name: string,
): ZhiqiranxyzBlueprint {
  const normalizedName = name.trim();

  return {
    name: normalizedName,
    appDirs: ["apps/sandbox"],
    packageDirs: ["packages/core"],
  };
}
