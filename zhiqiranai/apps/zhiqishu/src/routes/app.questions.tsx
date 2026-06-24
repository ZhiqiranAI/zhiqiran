import { createFileRoute } from '@tanstack/react-router'

import { QuestionInteroperabilityPanel } from '#/components/question-interoperability-panel'

export const Route = createFileRoute('/app/questions')({
  component: QuestionsIntegrationPage,
})

function QuestionsIntegrationPage() {
  return <QuestionInteroperabilityPanel />
}
