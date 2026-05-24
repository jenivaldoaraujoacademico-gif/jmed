import { useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'

import { useClinicalStore } from '@/app/state/useClinicalStore'
import QuestionStep from '@/components/QuestionStep'
import { useActivePatient } from '@/hooks/useActivePatient'
import { buildScenarioQuestionFlow } from '@/modules/obstetrics/additionalQuestions'
import { getPhaseById, isQuestionAnswered } from '@/modules/obstetrics/scenarios'
import type { DailyPatient, ScenarioId } from '@/types/clinical'

type QuestionsContentProps = {
  activePatient: DailyPatient
  scenarioId: ScenarioId
  phaseId: string
}

function QuestionsContent({ activePatient, scenarioId, phaseId }: QuestionsContentProps) {
  const navigate = useNavigate()
  const setAnswer = useClinicalStore((state) => state.setAnswer)
  const [index, setIndex] = useState(() => {
    const flowQuestions = buildScenarioQuestionFlow(scenarioId, phaseId, activePatient.answers)
    const firstUnanswered = flowQuestions.findIndex(
      (question) => !isQuestionAnswered(question, activePatient.answers[question.id]),
    )

    return firstUnanswered === -1 ? 0 : firstUnanswered
  })

  const flowQuestions = useMemo(
    () => buildScenarioQuestionFlow(scenarioId, phaseId, activePatient.answers),
    [activePatient.answers, phaseId, scenarioId],
  )

  const currentIndex = flowQuestions.length ? Math.min(index, flowQuestions.length - 1) : 0
  const question = flowQuestions[currentIndex]

  if (!question) {
    return <Navigate to="/alta" replace />
  }

  const answer = activePatient.answers[question.id]
  const selectedOption = answer?.optionId
    ? question.options.find((option) => option.id === answer.optionId)
    : undefined
  const isLast = currentIndex === flowQuestions.length - 1

  function goNext() {
    if (isLast) {
      navigate('/alta')
      return
    }

    setIndex(currentIndex + 1)
  }

  return (
    <div className="screen">
      <div className="stack">
        <p className="context-line">
          LEITO {activePatient.bed} â€¢ {activePatient.name}
        </p>
        <p className="small-line">
          {currentIndex + 1} / {flowQuestions.length}
        </p>

        <QuestionStep
          question={question}
          answer={answer}
          onChange={(value) => setAnswer(question.id, value)}
          onAutoAdvance={goNext}
        />

        <div className="screen-actions">
          <div className="row-buttons">
            <button
              type="button"
              className="secondary-button"
              onClick={() =>
                currentIndex === 0 ? navigate('/fase') : setIndex(currentIndex - 1)
              }
            >
              Voltar
            </button>

            <button type="button" className="secondary-button" onClick={() => navigate('/pacientes')}>
              Pacientes
            </button>
          </div>

          {selectedOption?.triggersManualInput || question.type === 'multi_choice' ? (
            <button type="button" className="main-button" onClick={goNext}>
              {isLast ? 'Decidir alta' : 'Proxima'}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export default function QuestionsScreen() {
  const activePatient = useActivePatient()
  const scenarioId = activePatient?.scenarioId
  const phaseId = activePatient?.phaseId

  if (!activePatient || !scenarioId || !phaseId) {
    return <Navigate to="/fase" replace />
  }

  const phase = getPhaseById(scenarioId, phaseId)

  if (!phase) {
    return <Navigate to="/fase" replace />
  }

  return (
    <QuestionsContent
      key={`${activePatient.id}:${scenarioId}:${phaseId}`}
      activePatient={activePatient}
      scenarioId={scenarioId}
      phaseId={phaseId}
    />
  )
}
