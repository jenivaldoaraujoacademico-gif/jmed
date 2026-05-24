import { Navigate, useNavigate } from 'react-router-dom'

import { useClinicalStore } from '@/app/state/useClinicalStore'
import EditableModuleDocumentCard from '@/components/EditableModuleDocumentCard'
import { useActivePatient } from '@/hooks/useActivePatient'
import { buildCurettageModuleDocuments } from '@/modules/curettagePostOp/engine'

export default function CurettageSummaryScreen() {
  const navigate = useNavigate()
  const activePatient = useActivePatient()
  const setDocumentEdit = useClinicalStore((state) => state.setDocumentEdit)
  const toggleDocumentCompletion = useClinicalStore((state) => state.toggleDocumentCompletion)
  const resetCurrentPatientWorkflow = useClinicalStore((state) => state.resetCurrentPatientWorkflow)

  if (!activePatient || activePatient.scenarioId !== 'curetagem') {
    return <Navigate to="/pacientes" replace />
  }

  const documents = buildCurettageModuleDocuments(activePatient).filter((document) => {
    const editedContent =
      activePatient.documentEdits?.[document.key] !== undefined
        ? activePatient.documentEdits?.[document.key] || ''
        : document.content

    return Boolean(editedContent.trim())
  })

  return (
    <div className="screen documents-screen">
      <div className="stack">
        <p className="context-line">
          LEITO {activePatient.bed} • {activePatient.name}
        </p>
        <h1 className="screen-title">Resumo final</h1>

        {documents.map((document) => {
          const editedContent =
            activePatient.documentEdits?.[document.key] !== undefined
              ? activePatient.documentEdits?.[document.key] || ''
              : document.content

          return (
            <EditableModuleDocumentCard
              key={document.key}
              title={document.title}
              content={editedContent}
              completed={Boolean(activePatient.documentCompletion?.[document.key])}
              onChange={(value) => setDocumentEdit(document.key, value)}
              onToggleCompleted={() => toggleDocumentCompletion(document.key)}
            />
          )
        })}

        <div className="screen-actions">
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
            <button type="button" className="main-button" onClick={() => navigate('/pacientes')}>
              Pacientes
            </button>
          </div>

          <button type="button" className="secondary-button" onClick={() => navigate('/curetagem')}>
            Voltar ao modulo
          </button>
        </div>
      </div>
    </div>
  )
}
