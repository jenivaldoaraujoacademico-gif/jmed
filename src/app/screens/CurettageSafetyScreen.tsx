import { Navigate, useNavigate } from 'react-router-dom'

import { useActivePatient } from '@/hooks/useActivePatient'
import { buildCurettageSafetyCards } from '@/modules/curettagePostOp/engine'

export default function CurettageSafetyScreen() {
  const navigate = useNavigate()
  const activePatient = useActivePatient()

  if (!activePatient || activePatient.scenarioId !== 'curetagem') {
    return <Navigate to="/pacientes" replace />
  }

  const cards = buildCurettageSafetyCards(activePatient.answers)

  return (
    <div className="screen">
      <div className="stack">
        <p className="context-line">
          LEITO {activePatient.bed} • {activePatient.name}
        </p>
        <h1 className="screen-title">Pendencias / Seguranca</h1>

        {cards.map((card) => (
          <section key={card.id} className={`section-block safety-card safety-card-${card.tone}`}>
            <h2 className="section-title">{card.title}</h2>
            <p className="document-text">{card.status}</p>
          </section>
        ))}

        <div className="screen-actions">
          <div className="row-buttons">
            <button type="button" className="secondary-button" onClick={() => navigate('/curetagem')}>
              Voltar
            </button>
            <button type="button" className="secondary-button" onClick={() => navigate('/pacientes')}>
              Pacientes
            </button>
          </div>

          <button type="button" className="main-button" onClick={() => navigate('/curetagem/resumo')}>
            Ver resumo final
          </button>
        </div>
      </div>
    </div>
  )
}
