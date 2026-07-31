---
name: skill-template
description: Execute a third-party skill bundle through the shared runtime compatibility layer. Use when the user wants to validate how Claude Code or Codex style skills are discovered, loaded, and run inside zhiqiranxyz.
category: planning
accessLevel: authenticated
status: preview
highlights:
  - Claude Code 兼容
  - Codex 兼容
  - 运行时适配
metadata:
  id: skill-template
  tags:
    - template
    - third-party
    - compatibility
  inputExample:
    prompt: 请生成第三方 Skill 的接入清单
    target: 新接入的 Notion 知识库同步 Skill
    audience: 平台运营同学
---

Use this skill when the user needs to verify a third-party skill packaging flow.

1. Read the request goal and identify the target skill.
2. Produce a compact onboarding checklist.
3. Highlight what must be wired in the main site catalog, runtime access control, and server endpoint.
4. Keep the answer structured and directly actionable.
