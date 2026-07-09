import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { QuestionInteroperabilityPanel } from './question-interoperability-panel'

describe('QuestionInteroperabilityPanel', () => {
  it('renders the zhiqishu integration summary and embedded playground', () => {
    render(<QuestionInteroperabilityPanel />)

    expect(screen.getByText('Question Playground 联调页')).toBeTruthy()
    expect(screen.getByText(/numeric_input_question 联调链路/)).toBeTruthy()
    expect(screen.getByText(/formula_input_question 联调链路/)).toBeTruthy()
    expect(screen.getByText('Zhiqishu Question Playground')).toBeTruthy()
  })

  it('runs the formula-input-equivalence flow through the embedded playground', async () => {
    render(<QuestionInteroperabilityPanel />)

    fireEvent.click(screen.getAllByRole('button', { name: /公式题/i })[0])

    const formulaQuestionCard = screen
      .getAllByLabelText('question-preview-panel')
      .find((panel) => panel.textContent.includes('公式输入题'))
    if (!formulaQuestionCard) {
      throw new Error('未找到公式题预览面板')
    }

    fireEvent.click(
      within(formulaQuestionCard).getByText('y', { selector: 'button' }),
    )
    fireEvent.click(
      within(formulaQuestionCard).getByText('+', { selector: 'button' }),
    )
    fireEvent.click(
      within(formulaQuestionCard).getByText('x', { selector: 'button' }),
    )
    fireEvent.click(
      within(formulaQuestionCard).getByText('提交答案', { selector: 'button' }),
    )

    expect(await screen.findByText('公式等价')).toBeTruthy()
    expect((await screen.findAllByText(/"score": 1/)).length).toBeGreaterThan(0)
    expect(
      screen.getAllByText('formula-input-equivalence').length,
    ).toBeGreaterThan(0)
  })
})
