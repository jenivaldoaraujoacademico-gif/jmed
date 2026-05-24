import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'

import { useClinicalStore } from '@/app/state/useClinicalStore'
import AdmissionSectionCard from '@/components/AdmissionSectionCard'
import DocumentPreview from '@/components/DocumentPreview'
import DocumentSectionCard from '@/components/DocumentSectionCard'
import { useActivePatient } from '@/hooks/useActivePatient'
import {
  buildAdditionalInfoSections,
  buildExactDocuments,
} from '@/modules/obstetrics/exactDocumentEngine'
import { getPhaseById } from '@/modules/obstetrics/scenarios'
import { getPatientRoute } from '@/utils/patientFlow'

export default function DocumentsScreen() {
  const navigate = useNavigate()
  const activePatient = useActivePatient()
  const patientsToday = useClinicalStore((state) => state.patientsToday)
  const setAdmissionReportText = useClinicalStore((state) => state.setAdmissionReportText)
  const saveCurrentDocuments = useClinicalStore((state) => state.saveCurrentDocuments)
  const setActivePatient = useClinicalStore((state) => state.setActivePatient)
  const resetCurrentPatientWorkflow = useClinicalStore((state) => state.resetCurrentPatientWorkflow)
  const [activeTab, setActiveTab] = useState<'documents' | 'additional'>('documents')

  if (!activePatient?.scenarioId || !activePatient.phaseId) {
    return <Navigate to="/pacientes" replace />
  }

  const scenarioId = activePatient.scenarioId
  const phaseId = activePatient.phaseId
  const phase = getPhaseById(scenarioId, phaseId)

  if (!phase) {
    return <Navigate to="/pacientes" replace />
  }

  if (!activePatient.dischargeDecision) {
    return <Navigate to="/alta" replace />
  }

  const patient = activePatient
  const isDischarge = patient.dischargeDecision === 'alta'
  const documents = buildExactDocuments({
    scenarioId,
    phaseId,
    isDischarge,
    admissionReportText: patient.admissionReportText,
    answers: patient.answers,
  })
  const additionalSections = buildAdditionalInfoSections(scenarioId, phaseId, patient.answers)

  function goToNextPatient() {
    const currentIndex = patientsToday.findIndex((item) => item.id === patient.id)
    const nextPatient =
      patientsToday.slice(currentIndex + 1).find((item) => !item.isCompleted) ||
      patientsToday.find((item) => item.id !== patient.id && !item.isCompleted)

    if (!nextPatient) {
      navigate('/pacientes')
      return
    }

    setActivePatient(nextPatient.id)
    navigate(getPatientRoute(nextPatient))
  }

  return (
    <div className="screen documents-screen">
      <div className="stack">
        <p className="context-line">
          LEITO {patient.bed} • {patient.name}
        </p>
        <h1 className="screen-title">Resultados</h1>

        {additionalSections.length ? (
          <div className="tab-row">
            <button
              type="button"
              className={`tab-button ${activeTab === 'documents' ? 'tab-button-active' : ''}`}
              onClick={() => setActiveTab('documents')}
            >
              Documentos
            </button>
            <button
              type="button"
              className={`tab-button ${activeTab === 'additional' ? 'tab-button-active' : ''}`}
              onClick={() => setActiveTab('additional')}
            >
              Demais informacoes
            </button>
          </div>
        ) : null}

        {activeTab === 'documents' ? (
          <>
            {isDischarge ? (
              <AdmissionSectionCard
                content={patient.admissionReportText || ''}
                onChange={setAdmissionReportText}
                onOpenGuided={() => navigate('/admissao')}
              />
            ) : null}

            <DocumentPreview
              scenarioId={scenarioId}
              phaseId={phaseId}
              isDischarge={isDischarge}
              admissionReportText={patient.admissionReportText}
              answers={patient.answers}
            />
          </>
        ) : (
          <div className="stack">
            {additionalSections.map((section) => (
              <DocumentSectionCard
                key={section.id}
                title={section.title}
                content={section.content}
                displayContent={section.displayContent}
              />
            ))}
          </div>
        )}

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

            <button
              type="button"
              className="main-button"
              onClick={() => {
                saveCurrentDocuments(documents)
                goToNextPatient()
              }}
            >
              Salvar documentos
            </button>
          </div>

          <div className="row-buttons">
            <button type="button" className="secondary-button" onClick={() => navigate('/perguntas')}>
              Editar respostas
            </button>

            <button type="button" className="ghost-button" onClick={() => navigate('/pacientes')}>
              Voltar para pacientes
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
