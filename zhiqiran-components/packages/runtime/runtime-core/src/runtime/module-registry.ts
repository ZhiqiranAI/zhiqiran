import type { RuntimeCommandLike, RuntimeModule } from "../types/public-types";

import { basicCanvasRuntimeModule } from "../modules/basic-canvas-module";
import { functionAlgebraRuntimeModule } from "../modules/function-algebra-module";
import { geometryRuntimeModule } from "../modules/geometry-module";

export const runtimeModuleRegistry: Record<
  string,
  RuntimeModule<unknown, RuntimeCommandLike>
> = {
  [basicCanvasRuntimeModule.sceneType]: basicCanvasRuntimeModule as RuntimeModule<
    unknown,
    RuntimeCommandLike
  >,
  [functionAlgebraRuntimeModule.sceneType]:
    functionAlgebraRuntimeModule as RuntimeModule<unknown, RuntimeCommandLike>,
  [geometryRuntimeModule.sceneType]: geometryRuntimeModule as RuntimeModule<
    unknown,
    RuntimeCommandLike
  >,
};

export function resolveRuntimeModule(
  sceneType: string,
): RuntimeModule<unknown, RuntimeCommandLike> {
  const module = runtimeModuleRegistry[sceneType];
  if (!module) {
    throw new Error(`未找到场景模块：${sceneType}`);
  }

  return module;
}
