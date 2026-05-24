export type OptionSemantic = 'normal' | 'attention' | 'abnormal' | 'red_flag' | 'manual'

export type QuestionInputType =
  | 'single_choice'
  | 'multi_choice'
  | 'yes_no'
  | 'severity_scale'
  | 'dropdown'
  | 'manual_fallback'

export type ScenarioId = 'cesariana' | 'parto_normal' | 'curetagem'

export type CopyableDoc =
  | 'evolution'
  | 'inpatient_prescription'
  | 'discharge_evolution'
  | 'discharge_instructions'
  | 'discharge_prescription'
  | 'certificate'

export type ModuleDocumentKey =
  | 'curettage_evolution'
  | 'curettage_hospital_prescription'
  | 'curettage_pending'
  | 'curettage_discharge'
  | 'curettage_home_prescription'
  | 'curettage_certificate'

export type AdmissionAnswerMap = Record<
  string,
  {
    optionId?: string
    optionIds?: string[]
    numericValue?: number
    manualText?: string
  }
>

export type OptionItem = {
  id: string
  label: string
  value: string
  semantic: OptionSemantic
  generatedText?: string
  abnormalSummaryLabel?: string
  triggersManualInput?: boolean
  blocksDischarge?: boolean
}

export type ClinicalQuestion = {
  id: string
  label: string
  type: QuestionInputType
  required: boolean
  options: OptionItem[]
  manualLabel?: string
  manualPlaceholder?: string
  manualOnlyIfTriggered?: boolean
  includeInEvolution?: boolean
}

export type PhaseDocumentTemplate = {
  baseEvolution: string[]
  inpatientPrescription?: string[]
  dischargePrescription?: string[]
  instructions?: string[]
  dischargeReport?: string[]
  certificate?: {
    enabled: boolean
    defaultDays?: number
    text?: string
  }
}

export type PhaseDefinition = {
  id: string
  label: string
  allowDischargeWhenAllRequiredAreNormal: boolean
  questions: ClinicalQuestion[]
  documents: PhaseDocumentTemplate
}

export type ScenarioDefinition = {
  id: ScenarioId
  label: string
  category: 'obstetricia'
  phases: PhaseDefinition[]
}

export type AnswerMap = Record<
  string,
  {
    optionId?: string
    optionIds?: string[]
    manualText?: string
    numericValue?: number
  }
>

export type ExactTemplateSet = {
  evolutionExact: string
  evolutionUntilBeforeHD: string
  conductExact: string
  dischargeReportFooterExact?: string
  dischargePrescriptionExact?: string
  certificateExact?: string
  inpatientPrescriptionExact?: string
}

export type ExactGeneratedSection = {
  key: CopyableDoc
  title: string
  content: string
  displayContent?: string
}

export type DailyPatient = {
  id: string
  name: string
  bed: string
  scenarioId?: ScenarioId
  phaseId?: string
  answers: AnswerMap
  admissionAnswers?: AdmissionAnswerMap
  admissionReportText?: string
  admissionMode?: 'manual' | 'guided'
  dischargeDecision?: 'alta' | 'manter'
  savedDocuments?: ExactGeneratedSection[]
  documentEdits?: Partial<Record<ModuleDocumentKey, string>>
  documentCompletion?: Partial<Record<ModuleDocumentKey, boolean>>
  isCompleted?: boolean
  savedAt?: string
  updatedAt: string
}

export type ExpectedDischargeRule = {
  expectedDischarge: boolean
  expectedLengthLabel: string
}

export type ClinicalSyncSnapshot = {
  patientsToday: DailyPatient[]
  lastMutatedAt?: string
}

export type AdditionalInfoSection = {
  id: string
  title: string
  content: string
  displayContent?: string
}
