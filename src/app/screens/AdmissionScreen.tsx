import { useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'

import { useClinicalStore } from '@/app/state/useClinicalStore'
import { useActivePatient } from '@/hooks/useActivePatient'
import {
  buildAdmissionQuestionFlow,
  buildAdmissionText,
  getAdmissionNumericValue,
  isAdmissionQuestionAnswered,
} from '@/modules/obstetrics/admissionBuilder'

function isManualOption(option?: string) {
  if (!option) {
    return false
  }

  const normalized = option
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  return normalized === 'outro' || normalized === 'outra'
}

export default function AdmissionScreen() {
  const navigate = useNavigate()
  const activePatient = useActivePatient()
  const setAdmissionAnswer = useClinicalStore((state) => state.setAdmissionAnswer)
  const setAdmissionMode = useClinicalStore((state) => state.setAdmissionMode)
  const setAdmissionReportText = useClinicalStore((state) => state.setAdmissionReportText)
  const scenarioId = activePatient?.scenarioId
  const answers = useMemo(() => activePatient?.admissionAnswers || {}, [activePatient?.admissionAnswers])
  const [index, setIndex] = useState(() => {
    if (!activePatient?.scenarioId) {
      return 0
    }

    const questions = buildAdmissionQuestionFlow(activePatient.scenarioId, answers)
    const firstUnanswered = questions.findIndex(
      (question) => !isAdmissionQuestionAnswered(question, answers),
    )

    return firstUnanswered === -1 ? 0 : firstUnanswered
  })

  const questions = useMemo(() => {
    if (!scenarioId) {
      return []
    }

    return buildAdmissionQuestionFlow(scenarioId, answers)
  }, [answers, scenarioId])

  if (!activePatient || !scenarioId) {
    return <Navigate to="/documentos" replace />
  }

  const patient = activePatient
  const safeScenarioId = scenarioId
  const currentIndex = questions.length ? Math.min(index, questions.length - 1) : 0
  const question = questions[currentIndex]

  if (!question) {
    return <Navigate to="/documentos" replace />
  }

  const answer = answers[question.id]
  const numericValue = getAdmissionNumericValue(question, answers)
  const isLast = currentIndex === questions.length - 1
  const showManual =
    question.type === 'multi_select'
      ? Boolean(answer?.optionIds?.some((option) => isManualOption(option)))
      : isManualOption(answer?.optionId)

  function finishFlow() {
    const latestPatient = useClinicalStore.getState().patientsToday.find((item) => item.id === patient.id)
    const text = buildAdmissionText(safeScenarioId, latestPatient?.admissionAnswers || answers)
    setAdmissionReportText(text)
    setAdmissionMode('guided')
    navigate('/documentos')
  }

  function goNext() {
    if (question.type === 'numeric_picker' && typeof answer?.numericValue !== 'number') {
      setAdmissionAnswer(question.id, { numericValue })
    }

    if (isLast) {
      finishFlow()
      return
    }

    setIndex(currentIndex + 1)
  }

  return (
    <div className="screen">
      <div className="stack">
        <p className="context-line">
          LEITO {patient.bed} • {patient.name}
        </p>
        <p className="small-line">
          Admissao {currentIndex + 1} / {questions.length}
        </p>
        <h1 className="question-title">{question.label}</h1>

        {question.type === 'numeric_picker' ? (
          <div className="numeric-picker">
            <button
              type="button"
              className="numeric-button"
              onClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                setAdmissionAnswer(question.id, {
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
                setAdmissionAnswer(question.id, {
                  numericValue: Math.min(question.max || numericValue + 1, numericValue + 1),
                })
              }}
            >
              +
            </button>
          </div>
        ) : (
          <div className="stack">
            {question.options?.map((option) => {
              const isSelected =
                question.type === 'multi_select'
                  ? Boolean(answer?.optionIds?.includes(option))
                  : answer?.optionId === option

              return (
                <button
                  key={option}
                  type="button"
                  className={`option-button ${isSelected ? 'option-button-active' : ''}`}
                  onClick={() => {
                    if (question.type === 'multi_select') {
                      const selected = new Set(answer?.optionIds || [])

                      if (selected.has(option)) {
                        selected.delete(option)
                      } else {
                        const normalized = option.toLowerCase()

                        if (normalized === 'nenhuma relevante' || normalized === 'nao informado') {
                          selected.clear()
                        } else {
                          ;['Nenhuma relevante', 'Nao informado'].forEach((item) =>
                            selected.delete(item),
                          )
                        }

                        selected.add(option)
                      }

                      setAdmissionAnswer(question.id, { optionIds: Array.from(selected) })
                      return
                    }

                    setAdmissionAnswer(question.id, { optionId: option })

                    if (isManualOption(option)) {
                      return
                    }

                    if (isLast) {
                      finishFlow()
                      return
                    }

                    setIndex(currentIndex + 1)
                  }}
                >
                  {option}
                </button>
              )
            })}
          </div>
        )}

        {showManual ? (
          <textarea
            className="simple-textarea"
            value={answer?.manualText || ''}
            onChange={(event) =>
              setAdmissionAnswer(question.id, {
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
              onClick={() => (currentIndex === 0 ? navigate('/documentos') : setIndex(currentIndex - 1))}
            >
              Voltar
            </button>

            <button type="button" className="secondary-button" onClick={() => navigate('/pacientes')}>
              Pacientes
            </button>
          </div>

          {question.type === 'numeric_picker' || question.type === 'multi_select' || showManual ? (
            <button type="button" className="main-button" onClick={goNext}>
              {isLast ? 'Usar admissao' : 'Proxima'}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
