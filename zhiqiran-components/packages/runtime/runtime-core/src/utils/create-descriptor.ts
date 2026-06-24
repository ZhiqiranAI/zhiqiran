import type {
  RuntimeCommandLike,
  RuntimeModule,
} from "../types/public-types";

/**
 * 为 runtime 模块生成可序列化描述，便于测试和联调校验导出链路。
 */
export function createRuntimeModuleDescriptor<
  TState,
  TCommand extends RuntimeCommandLike,
>(module: RuntimeModule<TState, TCommand>): {
  readonly sceneType: string;
  readonly adapterCount: number;
  readonly componentTypes: string[];
} {
  return {
    sceneType: module.sceneType,
    adapterCount: module.adapters.length,
    componentTypes: module.adapters.map((adapter) => adapter.componentType),
  };
}
