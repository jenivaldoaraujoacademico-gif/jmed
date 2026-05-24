import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import type {
  AdmissionAnswerMap,
  AnswerMap,
  DailyPatient,
  ExactGeneratedSection,
  ModuleDocumentKey,
  ScenarioId,
} from '@/types/clinical'

type ClinicalStore = {
  patientsToday: DailyPatient[]
  activePatientId?: string
  lastMutatedAt: string
  addPatient: (name: string, bed: string) => void
  removePatient: (patientId: string) => void
  setActivePatient: (patientId: string) => void
  setScenario: (scenarioId: ScenarioId) => void
  setPhase: (phaseId: string) => void
  setAnswer: (questionId: string, value: AnswerMap[string]) => void
  setAdmissionAnswer: (questionId: string, value: AdmissionAnswerMap[string]) => void
  setAdmissionReportText: (value: string) => void
  setAdmissionMode: (value: 'manual' | 'guided') => void
  setDischargeDecision: (value: 'alta' | 'manter') => void
  setDocumentEdit: (key: ModuleDocumentKey, value: string) => void
  toggleDocumentCompletion: (key: ModuleDocumentKey) => void
  saveCurrentDocuments: (documents: ExactGeneratedSection[]) => void
  resetCurrentPatientWorkflow: () => void
  resetPatientsOfDay: () => void
}

function now() {
  return new Date().toISOString()
}

function generatePatientId() {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }

  return `patient-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function createPatient(name: string, bed: string): DailyPatient {
  return {
    id: generatePatientId(),
    name: name.trim(),
    bed: bed.trim().toUpperCase(),
    answers: {},
    updatedAt: now(),
  }
}

function updatePatient(
  patientsToday: DailyPatient[],
  activePatientId: string | undefined,
  updater: (patient: DailyPatient) => DailyPatient,
) {
  if (!activePatientId) {
    return patientsToday
  }

  return patientsToday.map((patient) =>
    patient.id === activePatientId ? updater({ ...patient }) : patient,
  )
}

export const useClinicalStore = create<ClinicalStore>()(
  persist(
    (set) => ({
      patientsToday: [],
      activePatientId: undefined,
      lastMutatedAt: '',
      addPatient: (name, bed) =>
        set((state) => {
          const mutatedAt = now()

          return {
            patientsToday: [...state.patientsToday, createPatient(name, bed)],
            lastMutatedAt: mutatedAt,
          }
        }),
      removePatient: (patientId) =>
        set((state) => {
          const mutatedAt = now()

          return {
            patientsToday: state.patientsToday.filter((patient) => patient.id !== patientId),
            activePatientId: state.activePatientId === patientId ? undefined : state.activePatientId,
            lastMutatedAt: mutatedAt,
          }
        }),
      setActivePatient: (activePatientId) => set({ activePatientId }),
      setScenario: (scenarioId) =>
        set((state) => {
          const mutatedAt = now()

          return {
            patientsToday: updatePatient(state.patientsToday, state.activePatientId, (patient) => ({
              ...patient,
              scenarioId,
              phaseId: undefined,
              answers: {},
              admissionAnswers: {},
              admissionReportText: '',
              admissionMode: undefined,
              dischargeDecision: undefined,
              savedDocuments: undefined,
              documentEdits: {},
              documentCompletion: {},
              isCompleted: false,
              savedAt: undefined,
              updatedAt: mutatedAt,
            })),
            lastMutatedAt: mutatedAt,
          }
        }),
      setPhase: (phaseId) =>
        set((state) => {
          const mutatedAt = now()

          return {
            patientsToday: updatePatient(state.patientsToday, state.activePatientId, (patient) => ({
              ...patient,
              phaseId,
              answers: {},
              admissionAnswers: {},
              admissionReportText: '',
              admissionMode: undefined,
              dischargeDecision: undefined,
              savedDocuments: undefined,
              documentEdits: {},
              documentCompletion: {},
              isCompleted: false,
              savedAt: undefined,
              updatedAt: mutatedAt,
            })),
            lastMutatedAt: mutatedAt,
          }
        }),
      setAnswer: (questionId, value) =>
        set((state) => {
          const mutatedAt = now()

          return {
            patientsToday: updatePatient(state.patientsToday, state.activePatientId, (patient) => ({
              ...patient,
              answers: {
                ...patient.answers,
                [questionId]: value,
              },
              savedDocuments: undefined,
              documentCompletion: {},
              documentEdits: {},
              isCompleted: false,
              savedAt: undefined,
              updatedAt: mutatedAt,
            })),
            lastMutatedAt: mutatedAt,
          }
        }),
      setAdmissionAnswer: (questionId, value) =>
        set((state) => {
          const mutatedAt = now()

          return {
            patientsToday: updatePatient(state.patientsToday, state.activePatientId, (patient) => ({
              ...patient,
              admissionAnswers: {
                ...(patient.admissionAnswers || {}),
                [questionId]: value,
              },
              admissionMode: 'guided',
              admissionReportText: patient.admissionReportText,
              savedDocuments: undefined,
              documentCompletion: {},
              documentEdits: {},
              isCompleted: false,
              savedAt: undefined,
              updatedAt: mutatedAt,
            })),
            lastMutatedAt: mutatedAt,
          }
        }),
      setAdmissionReportText: (value) =>
        set((state) => {
          const mutatedAt = now()

          return {
            patientsToday: updatePatient(state.patientsToday, state.activePatientId, (patient) => ({
              ...patient,
              admissionReportText: value,
              admissionMode: 'manual',
              savedDocuments: undefined,
              documentCompletion: {},
              documentEdits: {},
              isCompleted: false,
              savedAt: undefined,
              updatedAt: mutatedAt,
            })),
            lastMutatedAt: mutatedAt,
          }
        }),
      setAdmissionMode: (value) =>
        set((state) => {
          const mutatedAt = now()

          return {
            patientsToday: updatePatient(state.patientsToday, state.activePatientId, (patient) => ({
              ...patient,
              admissionMode: value,
              savedDocuments: undefined,
              documentCompletion: {},
              documentEdits: {},
              isCompleted: false,
              savedAt: undefined,
              updatedAt: mutatedAt,
            })),
            lastMutatedAt: mutatedAt,
          }
        }),
      setDischargeDecision: (value) =>
        set((state) => {
          const mutatedAt = now()

          return {
            patientsToday: updatePatient(state.patientsToday, state.activePatientId, (patient) => ({
              ...patient,
              dischargeDecision: value,
              savedDocuments: undefined,
              documentCompletion: {},
              documentEdits: {},
              isCompleted: false,
              savedAt: undefined,
              updatedAt: mutatedAt,
            })),
            lastMutatedAt: mutatedAt,
          }
        }),
      setDocumentEdit: (key, value) =>
        set((state) => {
          const mutatedAt = now()

          return {
            patientsToday: updatePatient(state.patientsToday, state.activePatientId, (patient) => ({
              ...patient,
              documentEdits: {
                ...(patient.documentEdits || {}),
                [key]: value,
              },
              updatedAt: mutatedAt,
            })),
            lastMutatedAt: mutatedAt,
          }
        }),
      toggleDocumentCompletion: (key) =>
        set((state) => {
          const mutatedAt = now()

          return {
            patientsToday: updatePatient(state.patientsToday, state.activePatientId, (patient) => {
              const nextCompletion = {
                ...(patient.documentCompletion || {}),
                [key]: !patient.documentCompletion?.[key],
              }

              return {
                ...patient,
                documentCompletion: nextCompletion,
                isCompleted: Object.values(nextCompletion).some(Boolean),
                updatedAt: mutatedAt,
              }
            }),
            lastMutatedAt: mutatedAt,
          }
        }),
      saveCurrentDocuments: (documents) =>
        set((state) => {
          const mutatedAt = now()

          return {
            patientsToday: updatePatient(state.patientsToday, state.activePatientId, (patient) => ({
              ...patient,
              savedDocuments: documents,
              isCompleted: true,
              savedAt: mutatedAt,
              updatedAt: mutatedAt,
            })),
            lastMutatedAt: mutatedAt,
          }
        }),
      resetCurrentPatientWorkflow: () =>
        set((state) => {
          const mutatedAt = now()

          return {
            patientsToday: updatePatient(state.patientsToday, state.activePatientId, (patient) => ({
              ...patient,
              scenarioId: undefined,
              phaseId: undefined,
              answers: {},
              admissionAnswers: {},
              admissionReportText: '',
              admissionMode: undefined,
              dischargeDecision: undefined,
              savedDocuments: undefined,
              documentEdits: {},
              documentCompletion: {},
              isCompleted: false,
              savedAt: undefined,
              updatedAt: mutatedAt,
            })),
            lastMutatedAt: mutatedAt,
          }
        }),
      resetPatientsOfDay: () =>
        set({
          patientsToday: [],
          activePatientId: undefined,
          lastMutatedAt: now(),
        }),
    }),
    {
      name: 'obstetrix-simple-store',
      storage: createJSONStorage(() => localStorage),
    },
  ),
)
