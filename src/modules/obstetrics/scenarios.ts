import type {
  AnswerMap,
  ClinicalQuestion,
  OptionItem,
  PhaseDefinition,
  ScenarioDefinition,
} from '@/types/clinical'

const manualOption = (id: string = 'manual'): OptionItem => ({
  id,
  label: 'Outro / descrever manualmente',
  value: 'manual',
  semantic: 'manual',
  triggersManualInput: true,
  abnormalSummaryLabel: 'Descrição manual fora do padrão',
})

const commonQuestions = {
  estadoGeral: {
    id: 'estado_geral',
    label: 'Estado geral',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever estado geral',
    manualPlaceholder: 'Descreva o estado geral',
    includeInEvolution: true,
    options: [
      { id: 'beg', label: 'Bom estado geral', value: 'beg', semantic: 'normal', generatedText: 'Bom estado geral.' },
      {
        id: 'regular',
        label: 'Estado geral regular',
        value: 'regular',
        semantic: 'attention',
        generatedText: 'Estado geral regular.',
        abnormalSummaryLabel: 'Estado geral regular',
      },
      {
        id: 'ruim',
        label: 'Mau estado geral',
        value: 'ruim',
        semantic: 'red_flag',
        generatedText: 'Mau estado geral.',
        abnormalSummaryLabel: 'Mau estado geral',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  } as ClinicalQuestion,
  temperatura: {
    id: 'temperatura',
    label: 'Temperatura',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever temperatura',
    manualPlaceholder: 'Ex: febre 38,4°C',
    includeInEvolution: true,
    options: [
      { id: 'afebril', label: 'Afebril', value: 'afebril', semantic: 'normal', generatedText: 'Afebril.' },
      {
        id: 'febricula',
        label: 'Febrícula',
        value: 'febricula',
        semantic: 'attention',
        generatedText: 'Febrícula.',
        abnormalSummaryLabel: 'Febrícula',
      },
      {
        id: 'febre',
        label: 'Febre',
        value: 'febre',
        semantic: 'red_flag',
        generatedText: 'Febre.',
        abnormalSummaryLabel: 'Febre',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  } as ClinicalQuestion,
  dor: {
    id: 'dor',
    label: 'Dor',
    type: 'severity_scale',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever dor',
    manualPlaceholder: 'Descreva a dor',
    includeInEvolution: true,
    options: [
      { id: 'ausente', label: 'Ausente', value: 'ausente', semantic: 'normal', generatedText: 'Sem dor no momento.' },
      {
        id: 'leve_controlada',
        label: 'Leve / controlada',
        value: 'leve_controlada',
        semantic: 'normal',
        generatedText: 'Dor leve, controlada.',
      },
      {
        id: 'moderada_controlada',
        label: 'Moderada / controlada',
        value: 'moderada_controlada',
        semantic: 'attention',
        generatedText: 'Dor moderada, controlada.',
        abnormalSummaryLabel: 'Dor moderada',
      },
      {
        id: 'intensa',
        label: 'Intensa / não controlada',
        value: 'intensa',
        semantic: 'red_flag',
        generatedText: 'Dor intensa, sem controle adequado.',
        abnormalSummaryLabel: 'Dor intensa',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  } as ClinicalQuestion,
  diurese: {
    id: 'diurese',
    label: 'Diurese',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever diurese',
    manualPlaceholder: 'Descreva a diurese',
    includeInEvolution: true,
    options: [
      {
        id: 'presente_sem_alteracoes',
        label: 'Presente sem alterações',
        value: 'presente_sem_alteracoes',
        semantic: 'normal',
        generatedText: 'Diurese presente sem alterações.',
      },
      {
        id: 'diminuida',
        label: 'Diminuída',
        value: 'diminuida',
        semantic: 'attention',
        generatedText: 'Diurese diminuída.',
        abnormalSummaryLabel: 'Diurese diminuída',
      },
      {
        id: 'ausente',
        label: 'Ausente',
        value: 'ausente',
        semantic: 'red_flag',
        generatedText: 'Ausência de diurese.',
        abnormalSummaryLabel: 'Ausência de diurese',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  } as ClinicalQuestion,
  flatos: {
    id: 'flatos',
    label: 'Flatos',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever eliminações',
    manualPlaceholder: 'Descreva flatos/dejeções',
    includeInEvolution: true,
    options: [
      { id: 'presentes', label: 'Presentes', value: 'presentes', semantic: 'normal', generatedText: 'Referindo flatos.' },
      {
        id: 'ausentes',
        label: 'Ausentes',
        value: 'ausentes',
        semantic: 'attention',
        generatedText: 'Sem eliminação de flatos.',
        abnormalSummaryLabel: 'Sem flatos',
      },
      manualOption(),
    ],
  } as ClinicalQuestion,
  apetite: {
    id: 'apetite',
    label: 'Apetite',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever apetite',
    manualPlaceholder: 'Descreva o apetite',
    includeInEvolution: true,
    options: [
      { id: 'preservado', label: 'Preservado', value: 'preservado', semantic: 'normal', generatedText: 'Apetite preservado.' },
      {
        id: 'reduzido',
        label: 'Reduzido',
        value: 'reduzido',
        semantic: 'attention',
        generatedText: 'Apetite reduzido.',
        abnormalSummaryLabel: 'Apetite reduzido',
      },
      {
        id: 'recusa_alimentar',
        label: 'Recusa alimentar',
        value: 'recusa_alimentar',
        semantic: 'abnormal',
        generatedText: 'Recusa alimentar.',
        abnormalSummaryLabel: 'Recusa alimentar',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  } as ClinicalQuestion,
  deambulacao: {
    id: 'deambulacao',
    label: 'Deambulação',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever deambulação',
    manualPlaceholder: 'Descreva a deambulação',
    includeInEvolution: true,
    options: [
      { id: 'adequada', label: 'Adequada', value: 'adequada', semantic: 'normal', generatedText: 'Deambulando adequadamente.' },
      {
        id: 'com_dificuldade',
        label: 'Com dificuldade',
        value: 'com_dificuldade',
        semantic: 'attention',
        generatedText: 'Deambulando com dificuldade.',
        abnormalSummaryLabel: 'Dificuldade para deambular',
      },
      {
        id: 'nao_deambula',
        label: 'Não deambula',
        value: 'nao_deambula',
        semantic: 'red_flag',
        generatedText: 'Sem deambulação.',
        abnormalSummaryLabel: 'Sem deambulação',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  } as ClinicalQuestion,
  sangramento: {
    id: 'sangramento',
    label: 'Sangramento / lóquios',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever sangramento',
    manualPlaceholder: 'Descreva o sangramento',
    includeInEvolution: true,
    options: [
      { id: 'fisiologico', label: 'Fisiológico', value: 'fisiologico', semantic: 'normal', generatedText: 'Lóquios fisiológicos.' },
      { id: 'discreto', label: 'Discreto', value: 'discreto', semantic: 'normal', generatedText: 'Sangramento discreto.' },
      {
        id: 'moderado',
        label: 'Moderado',
        value: 'moderado',
        semantic: 'attention',
        generatedText: 'Sangramento moderado.',
        abnormalSummaryLabel: 'Sangramento moderado',
      },
      {
        id: 'intenso',
        label: 'Intenso',
        value: 'intenso',
        semantic: 'red_flag',
        generatedText: 'Sangramento intenso.',
        abnormalSummaryLabel: 'Sangramento intenso',
        blocksDischarge: true,
      },
      {
        id: 'odor_fetido',
        label: 'Odor fétido',
        value: 'odor_fetido',
        semantic: 'red_flag',
        generatedText: 'Sangramento com odor fétido.',
        abnormalSummaryLabel: 'Sangramento com odor fétido',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  } as ClinicalQuestion,
  mamas: {
    id: 'mamas',
    label: 'Mamas',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever mamas',
    manualPlaceholder: 'Descreva as mamas',
    includeInEvolution: true,
    options: [
      {
        id: 'flacidas_simetricas',
        label: 'Flácidas e simétricas',
        value: 'flacidas_simetricas',
        semantic: 'normal',
        generatedText: 'Mamas flácidas, simétricas.',
      },
      {
        id: 'fissura_mamilar',
        label: 'Fissura mamilar',
        value: 'fissura_mamilar',
        semantic: 'attention',
        generatedText: 'Presença de fissura mamilar.',
        abnormalSummaryLabel: 'Fissura mamilar',
      },
      {
        id: 'mastalgia_importante',
        label: 'Dor mamária importante',
        value: 'mastalgia_importante',
        semantic: 'attention',
        generatedText: 'Dor mamária importante.',
        abnormalSummaryLabel: 'Dor mamária importante',
      },
      manualOption(),
    ],
  } as ClinicalQuestion,
}

const cesarean1dpoQuestions: ClinicalQuestion[] = [
  commonQuestions.estadoGeral,
  commonQuestions.temperatura,
  commonQuestions.dor,
  commonQuestions.diurese,
  commonQuestions.flatos,
  commonQuestions.apetite,
  commonQuestions.deambulacao,
  commonQuestions.mamas,
  {
    id: 'ferida_operatoria',
    label: 'Ferida operatória',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever ferida operatória',
    manualPlaceholder: 'Descreva a ferida operatória',
    includeInEvolution: true,
    options: [
      { id: 'limpa_seca', label: 'Limpa e seca', value: 'limpa_seca', semantic: 'normal', generatedText: 'Ferida operatória limpa e seca.' },
      {
        id: 'hiperemiada',
        label: 'Hiperemiada',
        value: 'hiperemiada',
        semantic: 'attention',
        generatedText: 'Ferida operatória hiperemiada.',
        abnormalSummaryLabel: 'Ferida hiperemiada',
      },
      {
        id: 'com_secrecao',
        label: 'Com secreção',
        value: 'com_secrecao',
        semantic: 'red_flag',
        generatedText: 'Ferida operatória com secreção.',
        abnormalSummaryLabel: 'Ferida com secreção',
        blocksDischarge: true,
      },
      {
        id: 'deiscente',
        label: 'Deiscente',
        value: 'deiscente',
        semantic: 'red_flag',
        generatedText: 'Ferida operatória deiscente.',
        abnormalSummaryLabel: 'Deiscência de ferida',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  },
  {
    id: 'utero',
    label: 'Útero',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever útero',
    manualPlaceholder: 'Descreva o útero',
    includeInEvolution: true,
    options: [
      { id: 'tonico', label: 'Tônico', value: 'tonico', semantic: 'normal', generatedText: 'Útero tônico.' },
      {
        id: 'hipotonico',
        label: 'Hipotônico',
        value: 'hipotonico',
        semantic: 'red_flag',
        generatedText: 'Útero hipotônico.',
        abnormalSummaryLabel: 'Útero hipotônico',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  },
  commonQuestions.sangramento,
]

const vaginalImmediateQuestions: ClinicalQuestion[] = [
  commonQuestions.estadoGeral,
  commonQuestions.temperatura,
  commonQuestions.dor,
  {
    id: 'hemostasia',
    label: 'Hemostasia',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever hemostasia',
    manualPlaceholder: 'Descreva a hemostasia',
    includeInEvolution: true,
    options: [
      { id: 'controlada', label: 'Controlada', value: 'controlada', semantic: 'normal', generatedText: 'Hemostasia controlada.' },
      {
        id: 'nao_controlada',
        label: 'Não controlada',
        value: 'nao_controlada',
        semantic: 'red_flag',
        generatedText: 'Hemostasia não controlada.',
        abnormalSummaryLabel: 'Hemostasia não controlada',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  },
  {
    id: 'canal_parto',
    label: 'Canal de parto',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever canal de parto',
    manualPlaceholder: 'Descreva o canal de parto',
    includeInEvolution: true,
    options: [
      {
        id: 'sem_laceracao_relevante',
        label: 'Sem laceração relevante',
        value: 'sem_laceracao_relevante',
        semantic: 'normal',
        generatedText: 'Revisão do canal de parto sem alterações relevantes.',
      },
      {
        id: 'laceracao_grau_ii_suturada',
        label: 'Laceração grau II suturada',
        value: 'laceracao_grau_ii_suturada',
        semantic: 'attention',
        generatedText: 'Revisão do canal de parto com laceração grau II, realizada sutura.',
        abnormalSummaryLabel: 'Laceração grau II suturada',
      },
      {
        id: 'laceracao_importante',
        label: 'Laceração importante',
        value: 'laceracao_importante',
        semantic: 'red_flag',
        generatedText: 'Laceração importante em canal de parto.',
        abnormalSummaryLabel: 'Laceração importante',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  },
  {
    id: 'utero_pos_imediato',
    label: 'Útero',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever útero',
    manualPlaceholder: 'Descreva o útero',
    includeInEvolution: true,
    options: [
      { id: 'tonico', label: 'Tônico', value: 'tonico', semantic: 'normal', generatedText: 'Útero tônico.' },
      {
        id: 'atonico',
        label: 'Atônico',
        value: 'atonico',
        semantic: 'red_flag',
        generatedText: 'Útero atônico.',
        abnormalSummaryLabel: 'Útero atônico',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  },
  commonQuestions.sangramento,
  commonQuestions.deambulacao,
  commonQuestions.mamas,
]

const vaginal1dpoQuestions: ClinicalQuestion[] = [
  commonQuestions.estadoGeral,
  commonQuestions.temperatura,
  commonQuestions.dor,
  commonQuestions.diurese,
  commonQuestions.flatos,
  commonQuestions.apetite,
  commonQuestions.deambulacao,
  commonQuestions.mamas,
  {
    id: 'abdome_puerperio',
    label: 'Abdome',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever abdome',
    manualPlaceholder: 'Descreva o abdome',
    includeInEvolution: true,
    options: [
      {
        id: 'flacido_pouco_doloroso',
        label: 'Flácido, timpânico, pouco doloroso',
        value: 'flacido_pouco_doloroso',
        semantic: 'normal',
        generatedText: 'Abdome flácido, timpânico, pouco doloroso à palpação, sem sinais de irritação peritoneal.',
      },
      {
        id: 'doloroso',
        label: 'Doloroso',
        value: 'doloroso',
        semantic: 'attention',
        generatedText: 'Abdome doloroso à palpação.',
        abnormalSummaryLabel: 'Dor abdominal',
      },
      {
        id: 'sinais_ip',
        label: 'Com sinais de irritação peritoneal',
        value: 'sinais_ip',
        semantic: 'red_flag',
        generatedText: 'Abdome com sinais de irritação peritoneal.',
        abnormalSummaryLabel: 'Sinais de irritação peritoneal',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  },
  {
    id: 'utero_1dpo_psnv',
    label: 'Útero',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever útero',
    manualPlaceholder: 'Descreva o útero',
    includeInEvolution: true,
    options: [
      { id: 'tonico', label: 'Tônico', value: 'tonico', semantic: 'normal', generatedText: 'Útero tônico.' },
      {
        id: 'hipotonico',
        label: 'Hipotônico',
        value: 'hipotonico',
        semantic: 'red_flag',
        generatedText: 'Útero hipotônico.',
        abnormalSummaryLabel: 'Útero hipotônico',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  },
  commonQuestions.sangramento,
]

const curettage1dpoQuestions: ClinicalQuestion[] = [
  commonQuestions.estadoGeral,
  commonQuestions.temperatura,
  commonQuestions.dor,
  commonQuestions.diurese,
  commonQuestions.flatos,
  commonQuestions.apetite,
  commonQuestions.deambulacao,
  {
    id: 'abdome_curetagem',
    label: 'Abdome',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever abdome',
    manualPlaceholder: 'Descreva o abdome',
    includeInEvolution: true,
    options: [
      {
        id: 'flacido_pouco_doloroso',
        label: 'Flácido, timpânico, pouco doloroso',
        value: 'flacido_pouco_doloroso',
        semantic: 'normal',
        generatedText: 'Abdome flácido, timpânico, pouco doloroso à palpação, sem sinais de irritação peritoneal.',
      },
      {
        id: 'doloroso',
        label: 'Doloroso',
        value: 'doloroso',
        semantic: 'attention',
        generatedText: 'Abdome doloroso à palpação.',
        abnormalSummaryLabel: 'Dor abdominal',
      },
      {
        id: 'sinais_ip',
        label: 'Com sinais de irritação peritoneal',
        value: 'sinais_ip',
        semantic: 'red_flag',
        generatedText: 'Abdome com sinais de irritação peritoneal.',
        abnormalSummaryLabel: 'Sinais de irritação peritoneal',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  },
  {
    id: 'sangramento_curetagem',
    label: 'Sangramento vaginal',
    type: 'single_choice',
    required: true,
    manualOnlyIfTriggered: true,
    manualLabel: 'Descrever sangramento',
    manualPlaceholder: 'Descreva o sangramento vaginal',
    includeInEvolution: true,
    options: [
      { id: 'discreto', label: 'Discreto', value: 'discreto', semantic: 'normal', generatedText: 'Sangramento discreto.' },
      {
        id: 'moderado',
        label: 'Moderado',
        value: 'moderado',
        semantic: 'attention',
        generatedText: 'Sangramento moderado.',
        abnormalSummaryLabel: 'Sangramento moderado',
      },
      {
        id: 'intenso',
        label: 'Intenso',
        value: 'intenso',
        semantic: 'red_flag',
        generatedText: 'Sangramento intenso.',
        abnormalSummaryLabel: 'Sangramento intenso',
        blocksDischarge: true,
      },
      {
        id: 'odor_fetido',
        label: 'Com odor fétido',
        value: 'odor_fetido',
        semantic: 'red_flag',
        generatedText: 'Sangramento com odor fétido.',
        abnormalSummaryLabel: 'Odor fétido vaginal',
        blocksDischarge: true,
      },
      manualOption(),
    ],
  },
]

export const obstetricsScenarios: ScenarioDefinition[] = [
  {
    id: 'cesariana',
    label: 'Cesárea',
    category: 'obstetricia',
    phases: [
      {
        id: '1dpo',
        label: '1º DPO',
        allowDischargeWhenAllRequiredAreNormal: false,
        questions: cesarean1dpoQuestions,
        documents: {
          baseEvolution: [''],
          inpatientPrescription: [''],
        },
      },
      {
        id: '2dpo',
        label: '2º DPO',
        allowDischargeWhenAllRequiredAreNormal: true,
        questions: cesarean1dpoQuestions,
        documents: {
          baseEvolution: [''],
          inpatientPrescription: [''],
          dischargePrescription: [''],
          dischargeReport: [''],
          certificate: { enabled: true, defaultDays: 120, text: '' },
        },
      },
    ],
  },
  {
    id: 'parto_normal',
    label: 'Parto normal',
    category: 'obstetricia',
    phases: [
      {
        id: 'pos_imediato',
        label: 'Pós-imediato',
        allowDischargeWhenAllRequiredAreNormal: false,
        questions: vaginalImmediateQuestions,
        documents: {
          baseEvolution: [''],
          inpatientPrescription: [''],
        },
      },
      {
        id: '1dpo',
        label: '1º dia',
        allowDischargeWhenAllRequiredAreNormal: true,
        questions: vaginal1dpoQuestions,
        documents: {
          baseEvolution: [''],
          inpatientPrescription: [''],
          dischargePrescription: [''],
          dischargeReport: [''],
          certificate: { enabled: true, defaultDays: 120, text: '' },
        },
      },
    ],
  },
  {
    id: 'curetagem',
    label: 'Pos-operatorio de Curetagem',
    category: 'obstetricia',
    phases: [
      {
        id: '1dpo',
        label: '1º dia pós-curetagem',
        allowDischargeWhenAllRequiredAreNormal: true,
        questions: curettage1dpoQuestions,
        documents: {
          baseEvolution: [''],
          inpatientPrescription: [''],
          dischargePrescription: [''],
          dischargeReport: [''],
          certificate: { enabled: false },
        },
      },
    ],
  },
]

export function getScenarioById(scenarioId: string) {
  return obstetricsScenarios.find((scenario) => scenario.id === scenarioId)
}

export function getPhaseById(scenarioId: string, phaseId: string) {
  return getScenarioById(scenarioId)?.phases.find((phase) => phase.id === phaseId)
}

export function getSelectedOption(
  question: ClinicalQuestion,
  answer?: { optionId?: string; optionIds?: string[]; manualText?: string },
) {
  if (!answer?.optionId) return undefined
  return question.options.find((option) => option.id === answer.optionId)
}

export function getSelectedOptions(
  question: ClinicalQuestion,
  answer?: { optionId?: string; optionIds?: string[]; manualText?: string },
) {
  if (question.type === 'multi_choice') {
    const selectedIds = new Set(answer?.optionIds || [])
    return question.options.filter((option) => selectedIds.has(option.id))
  }

  const selected = getSelectedOption(question, answer)
  return selected ? [selected] : []
}

export function isQuestionAnswered(
  question: ClinicalQuestion,
  answer?: { optionId?: string; optionIds?: string[]; manualText?: string },
) {
  if (question.type === 'multi_choice') {
    return Boolean(answer?.optionIds?.length)
  }

  return Boolean(answer?.optionId)
}

export function hasRedFlag(phase: PhaseDefinition, answers: AnswerMap) {
  for (const question of phase.questions) {
    const selected = getSelectedOption(question, answers[question.id])
    if (!selected) continue
    if (selected.semantic === 'red_flag' || selected.blocksDischarge) return true
    if (selected.triggersManualInput && answers[question.id]?.manualText?.trim()) return true
  }
  return false
}

export function canDischarge(phase: PhaseDefinition, answers: AnswerMap) {
  if (!phase.allowDischargeWhenAllRequiredAreNormal) return false
  if (hasRedFlag(phase, answers)) return false

  for (const question of phase.questions) {
    const selected = getSelectedOption(question, answers[question.id])
    if (!selected) return false
    if (selected.semantic !== 'normal') return false
  }

  return true
}

export function getExpectedDischargeRule(scenarioId: string, phaseId: string) {
  if (scenarioId === 'cesariana' && phaseId === '2dpo') {
    return {
      expectedDischarge: true,
      expectedLengthLabel: 'Alta esperada em 48 horas, se evolução favorável.',
    }
  }

  if (scenarioId === 'parto_normal' && phaseId === '1dpo') {
    return {
      expectedDischarge: true,
      expectedLengthLabel: 'Alta esperada em 24 horas, se evolução favorável.',
    }
  }

  return {
    expectedDischarge: false,
    expectedLengthLabel: 'Sem previsão de alta neste momento.',
  }
}
