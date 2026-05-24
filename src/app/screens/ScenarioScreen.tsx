import { Navigate, useNavigate } from 'react-router-dom'

import { useClinicalStore } from '@/app/state/useClinicalStore'
import { useActivePatient } from '@/hooks/useActivePatient'
import { obstetricsScenarios } from '@/modules/obstetrics/scenarios'

export default function ScenarioScreen() {
  const navigate = useNavigate()
  const activePatient = useActivePatient()
  const setScenario = useClinicalStore((state) => state.setScenario)

  if (!activePatient) {
    return <Navigate to="/pacientes" replace />
  }

  return (
    <div className="screen">
      <div className="stack">
        <p className="context-line">LEITO {activePatient.bed} • {activePatient.name}</p>
        <h1 className="screen-title">Cenário clínico</h1>

        {obstetricsScenarios.map((scenario) => (
          <button
            key={scenario.id}
            type="button"
            className="choice-button"
            onClick={() => {
              setScenario(scenario.id)
              navigate(scenario.id === 'curetagem' ? '/curetagem' : '/fase')
            }}
          >
            {scenario.label}
          </button>
        ))}

        <button type="button" className="ghost-button" onClick={() => navigate('/pacientes')}>
          Voltar
        </button>
      </div>
    </div>
  )
}
