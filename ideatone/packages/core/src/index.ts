export const ideatoneConfig = {
  name: "IdeaTone",
  description:
    "一个参考 zhiqiranai 结构搭建，并已接入共享底层能力的 Monorepo 工程骨架。",
}

export const packageGroups = ["apps/*", "packages/*"]

export const ideatoneSharedCapabilities = [
  "@zhiqiran/utils",
  "@zhiqiran/types",
  "@zhiqiran/validation",
  "@zhiqiran/cloudbase",
  "@zhiqiran/db",
  "@zhiqiran/ai",
  "@zhiqiran/upload",
  "@zhiqiran/export",
]

export const ideatoneServerSharedEntrypoints = [
  "@ideatone/core/shared-utils",
  "@ideatone/core/shared-types",
  "@ideatone/core/shared-validation",
  "@ideatone/core/shared-cloudbase",
  "@ideatone/core/shared-db",
  "@ideatone/core/shared-ai",
  "@ideatone/core/shared-upload",
  "@ideatone/core/shared-export",
]

export function formatCapabilityCount() {
  return Math.trunc(ideatoneSharedCapabilities.length)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",")
}
