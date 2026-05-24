import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'

import { useClinicalStore } from '@/app/state/useClinicalStore'
import { useActivePatient } from '@/hooks/useActivePatient'
import {
  buildCurettageQuestionFlow,
  isCurettageQuestionAnswered,
  type CurettageFlowId,
} from '@/modules/curettagePostOp/engine'
import type { DailyPatient } from '@/types/clinical'

const flowTitles: Record<CurettageFlowId, string> = {
  leito: 'Evolucao no leito',
  alta: 'Alta',
  prescricao: 'Prescricao hospitalar',
}

function isFlowId(value?: string): value is CurettageFlowId {
  return value === 'leito' || value === 'alta' || value === 'prescricao'
}

function isManualOption(option?: string) {
  if (!option) {
    return false
  }

  const normalized = option
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  return normalized === 'outro / descrever manualmente'
}

type FlowContentProps = {
  activePatient: DailyPatient
  flowId: CurettageFlowId
}

function CurettageFlowContent({ activePatient, flowId }: FlowContentProps) {
  const navigate = useNavigate()
  const setAnswer = useClinicalStore((state) => state.setAnswer)
  const answers = activePatient.answers
  const [index, setIndex] = useState(() => {
    const questions = buildCurettageQuestionFlow(flowId, answers)
    const firstUnanswered = questions.findIndex(
      (question) => !isCurettageQuestionAnswered(question, answers),
    )

    return firstUnanswered === -1 ? Math.max(questions.length - 1, 0) : firstUnanswered
  })

  const flowQuestions = useMemo(
    () => buildCurettageQuestionFlow(flowId, answers),
    [answers, flowId],
  )

  const currentIndex = flowQuestions.length ? Math.min(index, flowQuestions.length - 1) : 0
  const question = flowQuestions[currentIndex]

  if (!question) {
    return <Navigate to="/curetagem/resumo" replace />
  }

  const answer = answers[question.id]
  const numericValue =
    typeof answer?.numericValue === 'number'
      ? answer.numericValue
      : question.defaultValue || question.min || 0
  const isLast = currentIndex === flowQuestions.length - 1
  const showManual = isManualOption(answer?.optionId)

  function goNext() {
    if (question.type === 'numeric_picker' && typeof answer?.numericValue !== 'number' && !answer?.optionId) {
      setAnswer(question.id, { numericValue })
    }

    if (isLast) {
      navigate('/curetagem/resumo')
      return
    }

    setIndex(currentIndex + 1)
  }

  return (
    <div className="screen">
      <div className="stack">
        <p className="context-line">
          LEITO {activePatient.bed} • {activePatient.name}
        </p>
        <p className="small-line">
          {flowTitles[flowId]} {currentIndex + 1} / {flowQuestions.length}
        </p>
        <h1 className="question-title">{question.label}</h1>

        {question.type === 'numeric_picker' ? (
          <>
            <div className="numeric-picker">
              <button
                type="button"
                className="numeric-button"
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  setAnswer(question.id, {
                    numericValue: Math.max(question.min || 0, numericValue - 1),
                  })
                }}
              >
                -
              </button>
              <div className="numeric-value">{numericValue}</div>
              <button
                type="button"
                className="numeric-button"
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  setAnswer(question.id, {
                    numericValue: Math.min(question.max || numericValue + 1, numericValue + 1),
                  })
                }}
              >
                +
              </button>
            </div>

            {question.unknownLabel ? (
              <button
                type="button"
                className={`option-button ${answer?.optionId === question.unknownLabel ? 'option-button-active' : ''}`}
                onClick={() => setAnswer(question.id, { optionId: question.unknownLabel })}
              >
                {question.unknownLabel}
              </button>
            ) : null}
          </>
        ) : (
          <div className="stack">
            {question.options?.map((option) => (
              <button
                key={option}
                type="button"
                className={`option-button ${answer?.optionId === option ? 'option-button-active' : ''}`}
                onClick={() => {
                  setAnswer(question.id, { optionId: option })

                  if (isManualOption(option)) {
                    return
                  }

                  if (isLast) {
                    navigate('/curetagem/resumo')
                    return
                  }

                  setIndex(currentIndex + 1)
                }}
              >
                {option}
              </button>
            ))}
          </div>
        )}

        {showManual ? (
          <textarea
            className="simple-textarea"
            value={answer?.manualText || ''}
            onChange={(event) =>
              setAnswer(question.id, {
                ...answer,
                manualText: event.target.value,
              })
            }
            placeholder="Descrever manualmente"
          />
        ) : null}

        <div className="screen-actions">
          <div className="row-buttons">
            <button
              type="button"
              className="secondary-button"
              onClick={() => (currentIndex === 0 ? navigate('/curetagem') : setIndex(currentIndex - 1))}
            >
              Voltar
            </button>

            <button type="button" className="secondary-button" onClick={() => navigate('/pacientes')}>
              Pacientes
            </button>
          </div>

          {question.type === 'numeric_picker' || showManual ? (
            <button type="button" className="main-button" onClick={goNext}>
              {isLast ? 'Ver resumo' : 'Proxima'}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export default function CurettageFlowScreen() {
  const params = useParams()
  const activePatient = useActivePatient()

  if (!isFlowId(params.flowId)) {
    return <Navigate to="/curetagem" replace />
  }

  if (!activePatient || activePatient.scenarioId !== 'curetagem') {
    return <Navigate to="/pacientes" replace />
  }

  return (
    <CurettageFlowContent
      key={`${activePatient.id}:${params.flowId}`}
      activePatient={activePatient}
      flowId={params.flowId}
    />
  )
}
