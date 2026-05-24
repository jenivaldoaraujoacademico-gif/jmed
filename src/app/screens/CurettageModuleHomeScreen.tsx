import { Navigate, useNavigate } from 'react-router-dom'

import { useClinicalStore } from '@/app/state/useClinicalStore'
import { useActivePatient } from '@/hooks/useActivePatient'

export default function CurettageModuleHomeScreen() {
  const navigate = useNavigate()
  const activePatient = useActivePatient()
  const resetCurrentPatientWorkflow = useClinicalStore((state) => state.resetCurrentPatientWorkflow)

  if (!activePatient || activePatient.scenarioId !== 'curetagem') {
    return <Navigate to="/pacientes" replace />
  }

  return (
    <div className="screen">
      <div className="stack">
        <p className="context-line">
          LEITO {activePatient.bed} • {activePatient.name}
        </p>
        <h1 className="screen-title">Pos-operatorio de Curetagem</h1>

        <button type="button" className="choice-button" onClick={() => navigate('/curetagem/leito')}>
          Evolucao no leito
        </button>

        <button type="button" className="choice-button" onClick={() => navigate('/curetagem/alta')}>
          Alta
        </button>

        <button type="button" className="choice-button" onClick={() => navigate('/curetagem/prescricao')}>
          Prescricao hospitalar
        </button>

        <button type="button" className="choice-button" onClick={() => navigate('/curetagem/seguranca')}>
          Pendencias / Seguranca
        </button>

        <div className="row-buttons">
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              resetCurrentPatientWorkflow()
              navigate('/cenario')
            }}
          >
            Reiniciar
          </button>

          <button type="button" className="secondary-button" onClick={() => navigate('/pacientes')}>
            Pacientes
          </button>
        </div>
      </div>
    </div>
  )
}
