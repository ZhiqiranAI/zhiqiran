/// <reference types="node" />

async function main() {
  throw new Error(
    "当前 `apps/api` 已移除历史业务域补偿迁移，`db:migrations:compensate` 暂无可执行目标。",
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
