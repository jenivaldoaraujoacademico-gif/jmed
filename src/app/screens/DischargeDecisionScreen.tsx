import { Navigate, useNavigate } from 'react-router-dom'

import { useClinicalStore } from '@/app/state/useClinicalStore'
import { useActivePatient } from '@/hooks/useActivePatient'

export default function DischargeDecisionScreen() {
  const navigate = useNavigate()
  const activePatient = useActivePatient()
  const setDischargeDecision = useClinicalStore((state) => state.setDischargeDecision)

  if (!activePatient?.scenarioId || !activePatient.phaseId) {
    return <Navigate to="/perguntas" replace />
  }

  return (
    <div className="screen">
      <div className="stack">
        <p className="context-line">LEITO {activePatient.bed} • {activePatient.name}</p>
        <h1 className="screen-title">Vai de alta?</h1>

        <button
          type="button"
          className="choice-button"
          onClick={() => {
            setDischargeDecision('alta')
            navigate('/documentos')
          }}
        >
          Sim, vai de alta
        </button>

        <button
          type="button"
          className="choice-button"
          onClick={() => {
            setDischargeDecision('manter')
            navigate('/documentos')
          }}
        >
          Não, manter internada
        </button>

        <div className="screen-actions">
          <div className="row-buttons">
            <button type="button" className="secondary-button" onClick={() => navigate('/perguntas')}>
              Voltar
            </button>
            <button type="button" className="secondary-button" onClick={() => navigate('/pacientes')}>
              Pacientes
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
