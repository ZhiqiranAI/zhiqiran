import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { nitro } from 'nitro/vite'

const projectRoot = dirname(fileURLToPath(import.meta.url))
const workspaceRoot = resolve(projectRoot, '../../..')
const componentSrc = (path: string) => resolve(workspaceRoot, 'zhiqiran-components', path, 'src/index.ts')

const config = defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      '@zhiqiran/shared-types': componentSrc('packages/core/shared-types'),
      '@zhiqiran/protocol': componentSrc('packages/core/protocol'),
      '@zhiqiran/question-engine': componentSrc('packages/questions/question-engine'),
      '@zhiqiran/scoring-engine': componentSrc('packages/questions/scoring-engine'),
      '@zhiqiran/formula-engine': componentSrc('packages/math/formula-engine'),
      '@zhiqiran/formula-editor-lite': componentSrc('packages/rendering/formula-editor-lite'),
      '@zhiqiran/formula-rendering': componentSrc('packages/rendering/formula-rendering'),
      '@zhiqiran/formula-input-question': componentSrc('packages/questions/formula-input-question'),
      '@zhiqiran/multiple-choice-question': componentSrc('packages/questions/multiple-choice-question'),
      '@zhiqiran/numeric-input-question': componentSrc('packages/questions/numeric-input-question'),
      '@zhiqiran/drag-order-question': componentSrc('packages/questions/drag-order-question'),
      '@zhiqiran/equation-building-question': componentSrc('packages/questions/equation-building-question'),
      '@zhiqiran/fraction-building-question': componentSrc('packages/questions/fraction-building-question'),
      '@zhiqiran/number-line-question': componentSrc('packages/questions/number-line-question'),
      '@zhiqiran/graph-plotting-question': componentSrc('packages/questions/graph-plotting-question'),
      '@zhiqiran/geometry-construction-question': componentSrc('packages/questions/geometry-construction-question'),
      '@zhiqiran/free-response-question': componentSrc('packages/questions/free-response-question'),
      '@zhiqiran/stepwise-solution-question': componentSrc('packages/questions/stepwise-solution-question'),
      '@zhiqiran/single-choice-question': componentSrc('packages/questions/single-choice-question'),
      '@zhiqiran/canvas-core': componentSrc('packages/rendering/canvas-core'),
      '@zhiqiran/function-algebra': componentSrc('packages/math/function-algebra'),
      '@zhiqiran/geometry-lab': componentSrc('packages/math/geometry-lab'),
      '@zhiqiran/annotation-engine': componentSrc('packages/teaching/annotation-engine'),
      '@zhiqiran/teaching-assist': componentSrc('packages/teaching/teaching-assist'),
    },
  },
  plugins: [
    devtools(),
    nitro({ rollupConfig: { external: [/^@sentry\//] } }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ],
})

export default config
