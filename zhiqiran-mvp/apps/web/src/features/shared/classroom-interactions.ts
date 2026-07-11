export type ClassroomInteractionEvent = {
  id: string
  itemId: string
  itemTitle: string
  kind: 'single_choice_question' | 'formula_input_question' | 'function_plotter' | 'teaching_assist'
  outcome: 'correct' | 'incorrect' | 'progress'
  feedback?: string
  detail?: string
  remainingAttempts?: number
}
