import { getSelectedOption } from '@/modules/obstetrics/scenarios'
import type { AnswerMap, ClinicalQuestion, OptionItem } from '@/types/clinical'

type Props = {
  question: ClinicalQuestion
  answer?: AnswerMap[string]
  onChange: (value: AnswerMap[string]) => void
  onAutoAdvance: () => void
}

function isSelected(question: ClinicalQuestion, answer: AnswerMap[string] | undefined, option: OptionItem) {
  if (question.type === 'multi_choice') {
    return Boolean(answer?.optionIds?.includes(option.id))
  }

  return answer?.optionId === option.id
}

function normalizeLabel(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function isExclusiveMultiOption(option: OptionItem) {
  const normalized = normalizeLabel(option.label)

  return new Set([
    'nao',
    'nenhuma',
    'nao se aplica',
    'sem alteracoes',
    'sem alteracoes relevantes',
    'sem edema/dor',
    'sem restos',
    'nao necessario',
    'sem criterios completos',
  ]).has(normalized)
}

export default function QuestionStep({ question, answer, onChange, onAutoAdvance }: Props) {
  const selectedOption = getSelectedOption(question, answer)
  const showManual =
    question.type === 'multi_choice'
      ? Boolean(
          question.options.some(
            (option) => option.triggersManualInput && answer?.optionIds?.includes(option.id),
          ),
        )
      : Boolean(selectedOption?.triggersManualInput)

  return (
    <div className="question-wrap">
      <h1 className="question-title">{question.label}</h1>

      <div className="stack">
        {question.options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`option-button ${isSelected(question, answer, option) ? 'option-button-active' : ''}`}
            onClick={() => {
              if (question.type === 'multi_choice') {
                const currentIds = new Set(answer?.optionIds || [])
                const wasSelected = currentIds.has(option.id)

                if (wasSelected) {
                  currentIds.delete(option.id)
                } else {
                  if (isExclusiveMultiOption(option)) {
                    currentIds.clear()
                  } else {
                    question.options
                      .filter((item) => isExclusiveMultiOption(item))
                      .forEach((item) => currentIds.delete(item.id))
                  }

                  currentIds.add(option.id)
                }

                onChange({
                  optionIds: Array.from(currentIds),
                  manualText: option.triggersManualInput ? answer?.manualText || '' : answer?.manualText,
                })

                return
              }

              onChange({
                optionId: option.id,
                manualText: option.triggersManualInput ? answer?.manualText || '' : undefined,
              })

              if (!option.triggersManualInput) {
                onAutoAdvance()
              }
            }}
          >
            {option.label}
          </button>
        ))}
      </div>

      {showManual ? (
        <textarea
          value={answer?.manualText || ''}
          onChange={(event) =>
            onChange({
              ...answer,
              manualText: event.target.value,
            })
          }
          placeholder={question.manualPlaceholder || 'Descrever manualmente'}
          className="simple-textarea"
        />
      ) : null}
    </div>
  )
}
