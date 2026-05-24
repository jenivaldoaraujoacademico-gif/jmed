import type { DailyPatient } from '@/types/clinical'

export function getPatientRoute(patient?: DailyPatient) {
  if (!patient) {
    return '/pacientes'
  }

  if (patient.scenarioId === 'curetagem') {
    return patient.isCompleted ? '/curetagem/resumo' : '/curetagem'
  }

  if (patient.isCompleted && patient.savedDocuments?.length && patient.dischargeDecision) {
    return '/documentos'
  }

  if (patient.scenarioId && patient.phaseId) {
    return '/perguntas'
  }

  if (patient.scenarioId) {
    return '/fase'
  }

  return '/cenario'
}
