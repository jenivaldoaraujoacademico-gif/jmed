import { Navigate, useNavigate } from 'react-router-dom'

import { useClinicalStore } from '@/app/state/useClinicalStore'
import { useActivePatient } from '@/hooks/useActivePatient'
import { getScenarioById } from '@/modules/obstetrics/scenarios'

export default function PhaseScreen() {
  const navigate = useNavigate()
  const activePatient = useActivePatient()
  const setPhase = useClinicalStore((state) => state.setPhase)

  if (!activePatient?.scenarioId) {
    return <Navigate to="/cenario" replace />
  }

  if (activePatient.scenarioId === 'curetagem') {
    return <Navigate to="/curetagem" replace />
  }

  const scenario = getScenarioById(activePatient.scenarioId)

  if (!scenario) {
    return <Navigate to="/cenario" replace />
  }

  return (
    <div className="screen">
      <div className="stack">
        <p className="context-line">LEITO {activePatient.bed} • {activePatient.name}</p>
        <h1 className="screen-title">Fase</h1>

        {scenario.phases.map((phase) => (
          <button
            key={phase.id}
            type="button"
            className="choice-button"
            onClick={() => {
              setPhase(phase.id)
              navigate('/perguntas')
            }}
          >
            {phase.label}
          </button>
        ))}

        <button type="button" className="ghost-button" onClick={() => navigate('/cenario')}>
          Voltar
        </button>
      </div>
    </div>
  )
}
