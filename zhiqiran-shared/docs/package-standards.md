# Package Standards

## Naming

- All shared packages must use the `@zhiqiran/*` scope.
- Package names should describe a reusable foundational capability.

## Entry Points

- Each package must expose a root entry via `exports["."]`.
- Subpath exports are allowed only for stable low-level modules.

## Scripts

- Every package must provide `build`, `check`, `test`, and `clean`.
- `build` uses `tsc -p tsconfig.json`.
- `check` uses `tsc --noEmit -p tsconfig.json`.

## Versioning

- The shared repository uses semver.
- Initial development stays on `0.x`.
- Breaking changes require migration notes before release.

## Boundaries

- UI code must not be added to this repository.
- Business-specific routes, pages, and product wording must stay in consumer repos.
