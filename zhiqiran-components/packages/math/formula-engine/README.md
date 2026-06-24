# @zhiqiran/formula-engine

公式 AST 解析与最小编辑内核，提供 parser、token model、selection model 和 replace API。

## 安装

```bash
pnpm add @zhiqiran/formula-engine
```

## 导出项

- `ExpressionNode`
- `FormulaToken`
- `FormulaSelection`
- `FormulaParserResult`
- `createFormulaEngine()`
- `flattenNodes()`
- `findNodeById()`
- `FormulaEngineInternalState`
- `FormulaEngineFixtureRecord`
- `createFormulaEngineDescriptor()`

## 开发命令

```bash
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```
