import type { DailyPatient } from '@/types/clinical'

type Props = {
  patient: DailyPatient
  onClick: () => void
  onRemove?: () => void
}

export default function PatientRow({ patient, onClick, onRemove }: Props) {
  return (
    <div className="patient-row-wrap">
      <button type="button" className="patient-row" onClick={onClick}>
        <span className="bed-tag">LEITO {patient.bed}</span>
        <span className="patient-name">
          {patient.name}
          {patient.isCompleted ? <span className="patient-check">✓</span> : null}
        </span>
      </button>

      {onRemove ? (
        <button type="button" className="remove-button" onClick={onRemove} aria-label={`Remover ${patient.name}`}>
          Remover
        </button>
      ) : null}
    </div>
  )
}
